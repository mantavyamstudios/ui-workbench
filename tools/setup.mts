// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * `bun run setup`: makes this copy yours, then (optionally) connects deploys.
 *
 *   bun run setup             # toolchain check, identity, then Cloudflare (asks first)
 *   bun run setup --deploy    # Cloudflare only: secrets, first deploy, site address
 *
 * Identity starts from your GitHub username: the app ID becomes
 * com.<username>.uiworkbench and every other value defaults from your profile.
 * Values go into site.config.yaml and from there into the site, README,
 * LICENSE, docs and the Android/iOS apps (`bun run identity:apply`).
 *
 * The Cloudflare API token is never written to disk: it goes straight into
 * the GitHub repository secret through `gh secret set`.
 */
import {
  confirm,
  intro,
  log,
  note,
  outro,
  password,
  spinner,
  text,
} from "@clack/prompts";

import { applyIdentity } from "./identity/apply.mts";
import {
  appIdFor,
  APP_ID_RE,
  configProblems,
  gitRemote,
  readConfig,
  resolveIdentity,
  writeConfig,
} from "./identity/config.mts";
import type { SiteConfig } from "./identity/config.mts";
import { TEMPLATE_OWNER } from "./identity/studio.mts";
import { answer, hasFlag } from "./lib/cli.mts";
import { ROOT } from "./lib/paths.mts";

const sh = (cmd: string[], input?: string) => {
  const result = Bun.spawnSync(cmd, {
    cwd: ROOT,
    stdin: input === undefined ? "ignore" : new TextEncoder().encode(input),
    stderr: "pipe",
  });
  return {
    ok: result.exitCode === 0,
    out: result.stdout.toString().trim(),
    err: result.stderr.toString().trim(),
  };
};
const has = (bin: string) => Bun.which(bin) !== null;

function checkToolchain() {
  const rows: string[] = [];
  let ok = true;
  const line = (good: boolean, label: string, detail: string) => {
    ok &&= good || label.endsWith("(optional)");
    rows.push(`${good ? "✓" : "✗"} ${label.padEnd(20)} ${detail}`);
  };
  line(true, "Bun", Bun.version);
  const flutter = has("flutter")
    ? sh(["flutter", "--version"]).out.split("\n")[0]
    : "";
  const flutterVersion = /Flutter (\d+\.\d+\.\d+)/.exec(flutter)?.[1] ?? "";
  const [maj, min] = flutterVersion.split(".").map(Number);
  line(
    Boolean(flutterVersion) && (maj > 3 || (maj === 3 && min >= 50)),
    "Flutter",
    flutterVersion
      ? `${flutterVersion}${maj === 3 && min < 50 ? " (needs 3.50.1 or newer: flutter upgrade)" : ""}`
      : "not found: https://docs.flutter.dev/get-started/install"
  );
  line(
    has("git"),
    "git",
    has("git") ? sh(["git", "--version"]).out : "not found"
  );
  const playwright = sh([
    "bunx",
    "playwright",
    "install",
    "--dry-run",
    "chromium",
  ]).out;
  const browserPath = /Install location:\s+(\S+)/.exec(playwright)?.[1] ?? "";
  const browserReady =
    Boolean(browserPath) &&
    Bun.spawnSync(["test", "-d", browserPath]).exitCode === 0;
  line(
    browserReady,
    "Playwright (optional)",
    browserReady
      ? "browser installed"
      : "gallery images use Chrome or Edge; without them: bunx playwright install chromium"
  );
  const gh = has("gh") && sh(["gh", "auth", "status"]).ok;
  line(
    gh,
    "GitHub CLI (optional)",
    gh
      ? "signed in"
      : "needed for deploy secrets: https://cli.github.com, then `gh auth login`"
  );
  note(rows.join("\n"), "Toolchain");
  return ok;
}

async function githubProfile(username: string): Promise<{
  name: string;
  blog: string;
  twitter: string;
  email: string;
} | null> {
  try {
    const response = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}`,
      {
        headers: {
          "User-Agent": "ui-workbench-setup",
          Accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as Record<string, string | null>;
    return {
      name: data.name ?? "",
      blog: data.blog ?? "",
      twitter: data.twitter_username ?? "",
      email: data.email ?? "",
    };
  } catch {
    return null;
  }
}

/** `example.com` or `http://example.com` → `https://example.com`; empty stays empty. */
function httpsUrl(value: string): string {
  if (!value) {
    return "";
  }
  return value.startsWith("http")
    ? value.replace("http://", "https://")
    : `https://${value}`;
}

/** Asks for one value; `check` returns an error message or undefined. */
async function ask(
  message: string,
  initial: string,
  check?: (value: string) => string | undefined,
  placeholder?: string
) {
  return answer(
    await text({
      message,
      initialValue: initial,
      placeholder,
      validate: (v) => check?.((v ?? "").trim()),
    })
  ).trim();
}

const optionalUrl = (v: string) =>
  v && !/^https:\/\/\S+$/.test(v)
    ? "Use a full link starting with https:// (or leave it empty)."
    : undefined;
const optionalEmail = (v: string) =>
  v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
    ? "That doesn't look like an email address (or leave it empty)."
    : undefined;
const requiredText = (v: string) => (v ? undefined : "This one is required.");

async function setupIdentity() {
  const remote = gitRemote();
  const resolved = resolveIdentity();
  const studio = resolved.mode !== "own";
  if (studio && remote?.owner.toLowerCase() === TEMPLATE_OWNER) {
    log.info(
      "This is the original template: its studio details stay as they are. Edit tools/identity/studio.mts and site.config.yaml together to change them."
    );
    return;
  }
  const current = resolved.config;
  log.step(
    "Site identity. Press Enter to keep a suggestion; leave optional values empty to hide them."
  );

  const detected =
    sh(["gh", "api", "user", "--jq", ".login"]).out || remote?.owner || "";
  const username = await ask(
    "Your GitHub username",
    current.owner.github || detected,
    (v) =>
      /^[A-Za-z0-9-]{1,39}$/.test(v)
        ? undefined
        : "Letters, digits and hyphens only."
  );
  const spin = spinner();
  spin.start("Reading your GitHub profile");
  const profile = await githubProfile(username);
  spin.stop(
    profile
      ? "GitHub profile found"
      : "Couldn't read the GitHub profile (continuing with what you type)"
  );

  const changedUser = username !== current.owner.github;
  const pick = (value: string, fallback: string) =>
    changedUser || !value ? fallback : value;
  const name = await ask(
    "Your name (credits, license, footer)",
    pick(
      current.owner.name === current.owner.github ? "" : current.owner.name,
      profile?.name || username
    ),
    requiredText
  );

  const next: SiteConfig = {
    site: {
      name: await ask("Site name", current.site.name, requiredText),
      tagline: await ask(
        "Tagline (one line under the name)",
        current.site.tagline,
        requiredText
      ),
      url: current.site.url,
    },
    owner: {
      name,
      github: username,
      website: await ask(
        "Website (optional)",
        pick(current.owner.website, httpsUrl(profile?.blog ?? "")),
        optionalUrl,
        "https://…"
      ),
      x_url: await ask(
        "X profile (optional)",
        pick(
          current.owner.x_url,
          profile?.twitter ? `https://x.com/${profile.twitter}` : ""
        ),
        optionalUrl,
        "https://x.com/…"
      ),
      linkedin_url: await ask(
        "LinkedIn profile (optional)",
        pick(current.owner.linkedin_url, ""),
        optionalUrl,
        "https://www.linkedin.com/in/…"
      ),
      contact_email: await ask(
        "Contact email (optional: contact page, security reports)",
        pick(current.owner.contact_email, profile?.email ?? ""),
        optionalEmail
      ),
      support_email: "",
    },
    repo: {
      url: remote
        ? `https://github.com/${remote.owner}/${remote.repo}`
        : current.repo.url || `https://github.com/${username}/ui-workbench`,
    },
    license: {
      holder: name,
      year: current.license.year || new Date().getFullYear(),
    },
    app: {
      display_name: current.app.display_name,
      id: await ask(
        "App ID (Android and iOS)",
        changedUser || !current.app.id ? appIdFor(username) : current.app.id,
        (v) =>
          APP_ID_RE.test(v)
            ? undefined
            : "Lowercase words separated by dots, e.g. com.yourname.uiworkbench"
      ),
    },
    deploy: current.deploy,
  };
  next.owner.support_email = await ask(
    "Support email (optional, defaults to contact)",
    pick(current.owner.support_email, next.owner.contact_email),
    optionalEmail
  );
  next.app.display_name = next.site.name;

  const problems = configProblems(next);
  if (problems.length) {
    log.error(problems.join("\n"));
    process.exit(1);
  }
  writeConfig(next);
  applyIdentity({ quiet: true });
  log.success(
    "Saved site.config.yaml and applied it to the site, README, LICENSE, docs and apps."
  );
}

async function cloudflareSubdomain(
  accountId: string,
  token: string
): Promise<string | null> {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/subdomain`,
    {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    }
  ).catch(() => null);
  if (!response?.ok) {
    return null;
  }
  const data = (await response.json()) as { result?: { subdomain?: string } };
  return data.result?.subdomain ?? null;
}

async function setupDeploy() {
  if (!(has("gh") && sh(["gh", "auth", "status"]).ok)) {
    log.error(
      "Deploy setup needs the GitHub CLI, signed in: install it from https://cli.github.com and run `gh auth login`, then `bun run setup --deploy`."
    );
    return;
  }
  if (!gitRemote()) {
    log.error(
      "This repository has no GitHub remote yet. Push it to GitHub first, then run `bun run setup --deploy`."
    );
    return;
  }
  log.step(
    "Cloudflare deploys (free plan works). You need a Cloudflare account: https://dash.cloudflare.com/sign-up"
  );

  log.info("Signing in to Cloudflare in your browser…");
  if (
    Bun.spawnSync(["bunx", "wrangler", "login"], {
      cwd: ROOT,
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
    }).exitCode !== 0
  ) {
    log.error(
      "Cloudflare sign-in didn't complete. Run `bun run setup --deploy` to try again."
    );
    return;
  }
  const whoami = sh(["bunx", "wrangler", "whoami", "--json"]);
  let accountId = "";
  try {
    const data = JSON.parse(whoami.out) as {
      accounts?: { id: string; name: string }[];
    };
    accountId = data.accounts?.length === 1 ? data.accounts[0].id : "";
    if (!accountId && data.accounts?.length) {
      log.info(
        `Accounts:\n${data.accounts.map((a) => `  ${a.name}: ${a.id}`).join("\n")}`
      );
    }
  } catch {
    // Older wrangler output: ask below.
  }
  accountId = await ask("Cloudflare account ID", accountId, (v) =>
    /^[0-9a-f]{32}$/.test(v)
      ? undefined
      : "32 characters, 0-9 and a-f (Workers & Pages → Overview → Account ID)."
  );

  note(
    [
      "1. Open https://dash.cloudflare.com/profile/api-tokens",
      '2. Create Token → template "Edit Cloudflare Workers" → Use template',
      "3. Account Resources: your account. Zone Resources: All zones (or none)",
      "4. Continue to summary → Create Token, then copy it",
    ].join("\n"),
    "Create a deploy token"
  );
  Bun.spawn(
    [
      process.platform === "darwin" ? "open" : "xdg-open",
      "https://dash.cloudflare.com/profile/api-tokens",
    ],
    { stdout: "ignore", stderr: "ignore" }
  );
  const token = answer(
    await password({
      message: "Paste the token (hidden; stored only as a GitHub secret)",
      validate: (v) =>
        v && v.trim().length > 20 ? undefined : "Paste the whole token.",
    })
  ).trim();

  const subdomain = await cloudflareSubdomain(accountId, token);
  if (subdomain === null) {
    log.warn(
      'Couldn\'t confirm the token with Cloudflare. Check it has the "Edit Cloudflare Workers" permissions for this account; saving it anyway.'
    );
  }
  for (const [name, value] of [
    ["CLOUDFLARE_API_TOKEN", token],
    ["CLOUDFLARE_ACCOUNT_ID", accountId],
  ] as const) {
    const result = sh(["gh", "secret", "set", name], value);
    if (!result.ok) {
      log.error(`Couldn't save the ${name} secret: ${result.err}`);
      return;
    }
  }
  log.success(
    "Saved the CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID secrets in your GitHub repository."
  );

  const config = readConfig();
  if (subdomain) {
    const url = `https://${config.deploy.worker_name}.${subdomain}.workers.dev`;
    if (
      config.site.url !== url &&
      (!config.site.url || config.site.url.endsWith(".workers.dev"))
    ) {
      config.site.url = url;
      writeConfig(config);
      applyIdentity({ quiet: true });
      log.success(
        `Site address set to ${url} (site.url in site.config.yaml). Using a custom domain later? Change site.url.`
      );
    }
  }
  note(
    "Commit and push to main: the GitHub Actions run checks, builds and deploys.\nThe live address is printed in the run summary.",
    "Next"
  );
}

intro("Set up Enterprise UI Playground");
if (hasFlag("deploy")) {
  await setupDeploy();
} else {
  if (!checkToolchain()) {
    log.warn(
      "Fix the ✗ items above, then run `bun run setup` again. Continuing with the identity for now."
    );
  }
  await setupIdentity();
  if (
    answer(
      await confirm({
        message:
          "Set up Cloudflare deploys now? (you can run `bun run setup --deploy` later)",
        initialValue: true,
      })
    )
  ) {
    await setupDeploy();
  }
}
outro(
  "Done. Next: `bun run flow:new` to add a flow, `bun run dev` to see the site."
);
