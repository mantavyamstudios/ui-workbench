// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Writes site.config.yaml into every file that carries the site's identity.
 *
 *   bun run identity:apply           # resolve the config (see config.mts), then write
 *   bun run identity:apply --check   # exit 1 if any file differs from the config
 *
 * Generated (gitignored): apps/www/lib/identity.json, read by the site at build time.
 * Committed files: rewritten between `identity:<key>` markers or by exact patterns.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ROOT, WWW, rel } from "../lib/paths.mts";
import { configProblems, resolveIdentity, writeConfig } from "./config.mts";
import type { ResolvedIdentity, SiteConfig } from "./config.mts";
import { TEMPLATE_COPYRIGHT } from "./studio.mts";

export const IDENTITY_JSON = path.join(WWW, "lib/identity.json");

const githubProfile = (c: SiteConfig) =>
  c.owner.github ? `https://github.com/${c.owner.github}` : c.repo.url;
const xHandle = (c: SiteConfig) =>
  /x\.com\/([^/?#]+)/.exec(c.owner.x_url)?.[1] ?? "";
const mail = (email: string) => `[${email}](mailto:${email})`;

/** What the site reads at build time (apps/www/lib/site.ts). */
export function siteIdentity(c: SiteConfig) {
  return {
    siteName: c.site.name,
    tagline: c.site.tagline,
    siteUrl: c.site.url,
    ownerName: c.owner.name,
    githubUsername: c.owner.github,
    githubProfileUrl: githubProfile(c),
    websiteUrl: c.owner.website,
    xUrl: c.owner.x_url,
    xHandle: xHandle(c),
    linkedinUrl: c.owner.linkedin_url,
    contactEmail: c.owner.contact_email,
    supportEmail: c.owner.support_email || c.owner.contact_email,
    repoUrl: c.repo.url,
    licenseHolder: c.license.holder,
    licenseYear: c.license.year,
  };
}

/** Content for each `identity:<key>` marker, in Markdown. */
const BLOCKS: Record<string, (c: SiteConfig, own: boolean) => string> = {
  "readme-links": (c) =>
    [
      c.site.url
        ? `[${c.site.url.replace("https://", "")}](${c.site.url})`
        : "",
      c.repo.url ? `[Source on GitHub](${c.repo.url})` : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Run `bun run setup` to fill in the site's details.",
  "readme-credits": (c) =>
    [
      `Built by [${c.owner.name}](${c.owner.website || githubProfile(c)})`,
      c.owner.x_url ? `[@${xHandle(c)}](${c.owner.x_url})` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  "issues-link": (c) => `[issue](${c.repo.url}/issues/new)`,
  "security-report": (c) =>
    `Report it privately through [GitHub Security Advisories](${c.repo.url}/security/advisories/new)${c.owner.contact_email ? `, or email ${mail(c.owner.contact_email)}` : ""}`,
  "conduct-contact": (c) =>
    c.owner.contact_email
      ? `please contact the maintainers at ${mail(c.owner.contact_email)}`
      : `please contact the maintainers privately through [GitHub](${githubProfile(c)})`,
  "repo-link": (c) => `[GitHub repository](${c.repo.url})`,
  "docs-contact": (c) => {
    const support = c.owner.support_email || c.owner.contact_email;
    const follow = [
      c.owner.x_url ? `- X: [@${xHandle(c)}](${c.owner.x_url})` : "",
      c.owner.github
        ? `- GitHub: [${c.owner.github}](${githubProfile(c)})`
        : "",
      c.owner.linkedin_url
        ? `- LinkedIn: [${c.owner.name}](${c.owner.linkedin_url})`
        : "",
      c.owner.website
        ? `- Website: [${c.owner.website.replace("https://", "")}](${c.owner.website})`
        : "",
    ].filter(Boolean);
    return [
      "## Report a bug or request a flow",
      "",
      `[Open an issue on GitHub](${c.repo.url}/issues/new) with the flow's name, the device you previewed it on and what you expected to happen. Requests for new flows are welcome there too.`,
      ...(support
        ? ["", "## Email", "", `For anything else, email ${mail(support)}.`]
        : []),
      ...(follow.length ? ["", "## Follow", "", ...follow] : []),
    ].join("\n");
  },
};

/** Files with identity markers. `.mdx` files use `{/* identity:key *\/}` markers. */
const MARKED_FILES = [
  "README.md",
  "SECURITY.md",
  "CONTRIBUTING.md",
  "CODE_OF_CONDUCT.md",
  "apps/www/content/docs/contact.mdx",
  "apps/www/content/docs/installation.mdx",
];

function replaceMarkers(
  file: string,
  text: string,
  c: SiteConfig,
  own: boolean
): string {
  const mdx = file.endsWith(".mdx");
  const re = mdx
    ? /(\{\/\* identity:([\w-]+) \*\/\})([\s\S]*?)(\{\/\* \/identity:\2 \*\/\})/g
    : /(<!-- identity:([\w-]+) -->)([\s\S]*?)(<!-- \/identity:\2 -->)/g;
  return text.replaceAll(
    re,
    (_all, open: string, key: string, body: string, close: string) => {
      const render = BLOCKS[key];
      if (!render) {
        throw new Error(`${file}: unknown identity marker "${key}"`);
      }
      const content = render(c, own);
      // Block markers sit on their own lines; inline ones stay inline.
      // Blank lines around block content keep Markdown/MDX formatters from
      // merging the markers into the content.
      return body.startsWith("\n")
        ? `${open}\n\n${content}\n\n${close}`
        : `${open}${content}${close}`;
    }
  );
}

function license(c: SiteConfig, own: boolean): string {
  const holders = own
    ? `> ${TEMPLATE_COPYRIGHT} (Enterprise UI Playground template)\n> Copyright (c) ${c.license.year} ${c.license.holder}`
    : `> ${TEMPLATE_COPYRIGHT}`;
  // No HTML comments here: apps/www/content/docs/license.mdx includes this file.
  return `# License

${c.site.name} is released under the MIT License.${
    own
      ? ` It is built on the Enterprise UI Playground template; that copyright line stays in every copy, as the MIT License requires. Your own flows and changes are yours (the second line).`
      : ""
  }

## Third-party code

- Elliot Sutton (Animated Primitives): https://github.com/imskyleen
- Sean Brydon (Sound): https://github.com/sean-brydon
- Truong Giang (Shell): https://github.com/Axyl1410

For the exact terms of those portions, see the corresponding upstream licenses.

---

## MIT License

> MIT License
>
${holders}
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
`;
}

/** Exact-pattern edits in files that can't hold markers. */
const PATTERNS: {
  file: string;
  edits: (c: SiteConfig) => [RegExp, string][];
}[] = [
  {
    file: "apps/runtime/android/app/build.gradle.kts",
    edits: (c) => [
      [/applicationId = "[^"]*"/, `applicationId = "${c.app.id}"`],
    ],
  },
  {
    file: "apps/runtime/android/app/src/main/AndroidManifest.xml",
    edits: (c) => [
      [
        /android:label="[^"]*"/,
        `android:label="${escapeXml(c.app.display_name)}"`,
      ],
    ],
  },
  {
    file: "apps/runtime/ios/Runner.xcodeproj/project.pbxproj",
    edits: (c) => [
      [
        /PRODUCT_BUNDLE_IDENTIFIER = [^;]*\.RunnerTests;/g,
        `PRODUCT_BUNDLE_IDENTIFIER = ${c.app.id}.RunnerTests;`,
      ],
      [
        /PRODUCT_BUNDLE_IDENTIFIER = (?![^;]*\.RunnerTests;)[^;]*;/g,
        `PRODUCT_BUNDLE_IDENTIFIER = ${c.app.id};`,
      ],
    ],
  },
  {
    file: "apps/runtime/ios/Runner/Info.plist",
    edits: (c) => [
      [
        /(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/,
        `$1${escapeXml(c.app.display_name)}$2`,
      ],
    ],
  },
  {
    file: "apps/runtime/web/index.html",
    edits: (c) => [
      [/<title>[^<]*<\/title>/, `<title>${escapeXml(c.site.name)}</title>`],
      [
        /(<meta property="og:title" content=")[^"]*(")/,
        `$1${escapeXml(c.site.name)}$2`,
      ],
      [
        /(name="apple-mobile-web-app-title"\s*content=")[^"]*(")/,
        `$1${escapeXml(c.site.name)}$2`,
      ],
    ],
  },
  {
    file: "apps/runtime/web/manifest.json",
    edits: (c) => [[/("name": )"[^"]*"/, `$1${JSON.stringify(c.site.name)}`]],
  },
  {
    file: "wrangler.jsonc",
    edits: (c) => [
      [/("name": )"[^"]*"/, `$1${JSON.stringify(c.deploy.worker_name)}`],
    ],
  },
  {
    file: "package.json",
    edits: (c) => [
      [
        /("homepage": )"[^"]*"/,
        `$1${JSON.stringify(c.site.url || c.repo.url)}`,
      ],
      [/("url": )"[^"]*"/, `$1${JSON.stringify(`${c.repo.url}.git`)}`],
    ],
  },
];

const escapeXml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Every committed file `apply` would change, with its new content. */
export function plannedWrites(resolved: ResolvedIdentity): Map<string, string> {
  const c = resolved.config;
  const own = resolved.mode === "own";
  const writes = new Map<string, string>();
  const plan = (file: string, next: string) => {
    const full = path.join(ROOT, file);
    const current = existsSync(full) ? readFileSync(full, "utf-8") : "";
    if (current !== next) {
      writes.set(file, next);
    }
  };
  plan("LICENSE.md", license(c, own));
  for (const file of MARKED_FILES) {
    const full = path.join(ROOT, file);
    if (existsSync(full)) {
      plan(file, replaceMarkers(file, readFileSync(full, "utf-8"), c, own));
    }
  }
  for (const { file, edits } of PATTERNS) {
    const full = path.join(ROOT, file);
    if (!existsSync(full)) {
      continue;
    }
    let text = readFileSync(full, "utf-8");
    for (const [re, to] of edits(c)) {
      text = text.replace(re, to);
    }
    plan(file, text);
  }
  return writes;
}

/** Files that carry identity; the commit hook stages them after `apply`. */
export const IDENTITY_FILES = [
  "site.config.yaml",
  "LICENSE.md",
  ...MARKED_FILES,
  ...PATTERNS.map((p) => p.file),
];

export function applyIdentity(options: { quiet?: boolean } = {}) {
  const resolved = resolveIdentity();
  const problems = configProblems(resolved.config);
  if (problems.length) {
    console.error(
      `site.config.yaml has ${problems.length} problem(s):\n  - ${problems.join("\n  - ")}\nFix them with \`bun run setup\` or by editing site.config.yaml.`
    );
    process.exit(1);
  }
  const configChanged = writeConfig(resolved.config);
  const writes = plannedWrites(resolved);
  for (const [file, content] of writes) {
    writeFileSync(path.join(ROOT, file), content);
  }
  const json = `${JSON.stringify(siteIdentity(resolved.config), null, 2)}\n`;
  if (
    !existsSync(IDENTITY_JSON) ||
    readFileSync(IDENTITY_JSON, "utf-8") !== json
  ) {
    writeFileSync(IDENTITY_JSON, json);
  }

  if (resolved.wiped.length) {
    console.log(
      `\nThis copy belongs to ${resolved.config.owner.github || "you"}, so the template owner's details were removed from site.config.yaml (${resolved.wiped.join(", ")}).\nRun \`bun run setup\` to fill in your own.\n`
    );
  }
  if (!options.quiet && (configChanged || writes.size)) {
    console.log(
      `Identity applied (${resolved.mode}): ${[...writes.keys()].map((f) => rel(path.join(ROOT, f))).join(", ") || "site.config.yaml"}.`
    );
  }
  if (resolved.mode === "studio-unverified" && !options.quiet) {
    console.warn(
      "Warning: no GitHub remote yet, so this copy can't be confirmed as the original template. Add your remote (`git remote add origin …`) and run `bun run setup`."
    );
  }
  return resolved;
}

if (import.meta.main) {
  if (process.argv.includes("--check")) {
    const writes = plannedWrites(resolveIdentity());
    if (writes.size) {
      console.error(
        `Identity is out of date in: ${[...writes.keys()].join(", ")}. Run \`bun run identity:apply\`.`
      );
      process.exit(1);
    }
    console.log("Identity files match site.config.yaml.");
  } else {
    applyIdentity();
  }
}
