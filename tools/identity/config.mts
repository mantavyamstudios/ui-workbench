// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * site.config.yaml: who owns this copy of the site. Read, written and
 * resolved here; applied to files by apply.mts.
 *
 * The rule: a repository uses either every studio value (the original
 * template, see studio.mts) or none of them. Any edited value, or a git remote
 * owned by someone else, turns every remaining studio value into a neutral
 * one derived from the owner's GitHub username.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { ROOT, SITE_CONFIG } from "../lib/paths.mts";
import {
  APP_ID_OWNERS,
  STUDIO,
  studioMark,
  TEMPLATE_OWNER,
} from "./studio.mts";

export interface SiteConfig {
  app: { display_name: string; id: string };
  deploy: { worker_name: string };
  license: { holder: string; year: number };
  owner: {
    contact_email: string;
    github: string;
    linkedin_url: string;
    name: string;
    support_email: string;
    website: string;
    x_url: string;
  };
  repo: { url: string };
  site: { name: string; tagline: string; url: string };
}

export type IdentityMode =
  /** The original template: every studio value, studio remote. */
  | "studio"
  /** Every studio value, but no git remote to confirm the owner yet. */
  | "studio-unverified"
  /** Someone's own copy: no studio values. */
  | "own";

export interface ResolvedIdentity {
  config: SiteConfig;
  /** Fields that were studio values and were replaced. */
  wiped: string[];
  mode: IdentityMode;
  remote: { owner: string; repo: string } | null;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parses raw YAML values at the I/O boundary
function asString(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number") {
    return String(value);
  }
  return "";
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parses raw YAML values at the I/O boundary
function pick<T extends Record<string, unknown>>(raw: unknown, shape: T): T {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const out: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(shape)) {
    if (typeof fallback === "number") {
      const n = Number(source[key]);
      out[key] = Number.isFinite(n) && source[key] !== "" ? n : fallback;
    } else {
      out[key] = key in source ? asString(source[key]) : fallback;
    }
  }
  return out as T;
}

export function readConfig(): SiteConfig {
  if (!existsSync(SITE_CONFIG)) {
    return structuredClone(STUDIO);
  }
  const raw = (Bun.YAML.parse(readFileSync(SITE_CONFIG, "utf-8")) ??
    {}) as Record<string, unknown>;
  return {
    site: pick(raw.site, STUDIO.site),
    owner: pick(raw.owner, STUDIO.owner),
    repo: pick(raw.repo, STUDIO.repo),
    license: pick(raw.license, STUDIO.license),
    app: pick(raw.app, STUDIO.app),
    deploy: pick(raw.deploy, STUDIO.deploy),
  };
}

const q = (value: string) => (value === "" ? '""' : JSON.stringify(value));

export function renderConfig(c: SiteConfig): string {
  return `# Site identity: who this copy of Enterprise UI Playground belongs to.
#
# Change it with \`bun run setup\` (asks for each value), or edit this file and
# run \`bun run identity:apply\`. Every value is copied into the site, README,
# LICENSE, docs and the Android/iOS apps. Empty optional values hide their links.
#
# Copies of the template never keep the template owner's details: editing any
# value, or pushing to your own GitHub repository, replaces all of them.

# The original template's GitHub owner. Don't change it.
template_owner: ${TEMPLATE_OWNER}

site:
  name: ${q(c.site.name)}
  tagline: ${q(c.site.tagline)}
  # Production address, e.g. https://ui-workbench.<account>.workers.dev.
  # Written by \`bun run setup --deploy\` after the first deploy.
  url: ${q(c.site.url)}

owner:
  name: ${q(c.owner.name)}
  github: ${q(c.owner.github)}           # avatar = site icon; profile links
  website: ${q(c.owner.website)}          # optional
  x_url: ${q(c.owner.x_url)}            # optional
  linkedin_url: ${q(c.owner.linkedin_url)}     # optional
  contact_email: ${q(c.owner.contact_email)}    # optional: contact page, security and conduct reports
  support_email: ${q(c.owner.support_email)}    # optional: defaults to contact_email

repo:
  url: ${q(c.repo.url)}

license:
  holder: ${q(c.license.holder)}
  year: ${c.license.year}

app:
  display_name: ${q(c.app.display_name)}
  # Android application ID and iOS bundle ID: com.<github-username>.uiworkbench
  id: ${q(c.app.id)}

deploy:
  # Cloudflare Worker name; also the start of the workers.dev address.
  worker_name: ${q(c.deploy.worker_name)}
`;
}

export function writeConfig(config: SiteConfig): boolean {
  const next = renderConfig(config);
  if (existsSync(SITE_CONFIG) && readFileSync(SITE_CONFIG, "utf-8") === next) {
    return false;
  }
  writeFileSync(SITE_CONFIG, next);
  return true;
}

/** Owner and repo of the `origin` remote, when it is on GitHub. */
export function gitRemote(): { owner: string; repo: string } | null {
  const result = Bun.spawnSync(["git", "remote", "get-url", "origin"], {
    cwd: ROOT,
    stderr: "ignore",
  });
  const url = result.exitCode === 0 ? result.stdout.toString().trim() : "";
  const match = /github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(url);
  return match ? { owner: match[1], repo: match[2] } : null;
}

/** `Dev-Mishra` → `devmishra`; a leading digit gets a `u` (Android and iOS both accept the result). */
export function appIdSegment(username: string): string {
  const clean = username.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
  if (!clean) {
    return "yourname";
  }
  return /^\d/.test(clean) ? `u${clean}` : clean;
}

export const appIdFor = (username: string) =>
  `com.${appIdSegment(username)}.uiworkbench`;

/** Android application ID rules (also valid as an iOS bundle ID). */
export const APP_ID_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

type FieldValue = string | number;

const flatten = (c: SiteConfig): (readonly [string, FieldValue])[] =>
  Object.entries(c).flatMap(([group, values]) =>
    Object.entries(values as Record<string, FieldValue>).map(
      ([key, value]) => [`${group}.${key}`, value] as const
    )
  );

/** True when `value` is one of the studio's details. `owner` is the repository's GitHub owner. */
const isStudioValue = (path: string, value: FieldValue, owner: string) => {
  if (typeof value === "string" && studioMark(owner).test(value)) {
    return true;
  }
  if (path === "app.id" && APP_ID_OWNERS.has(owner.toLowerCase())) {
    return false;
  }
  const studio = new Map(flatten(STUDIO)).get(path);
  return (
    value !== "" && studio !== "" && value === studio && isOwnerSpecific(path)
  );
};

/** Values that identify the studio (the product name, tagline and year do not). */
const isOwnerSpecific = (path: string) =>
  ![
    "site.name",
    "site.tagline",
    "app.display_name",
    "license.year",
    "deploy.worker_name",
  ].includes(path);

/** Neutral values for someone's own copy, derived from their GitHub username. */
function neutralRepoUrl(
  username: string,
  remote: { owner: string; repo: string } | null
): string {
  if (remote) {
    return `https://github.com/${remote.owner}/${remote.repo}`;
  }
  return username ? `https://github.com/${username}/ui-workbench` : "";
}

export function neutralFor(
  username: string,
  remote: { owner: string; repo: string } | null
): SiteConfig {
  const user = username || "your-github-username";
  const repoUrl = neutralRepoUrl(username, remote);
  return {
    site: { name: STUDIO.site.name, tagline: STUDIO.site.tagline, url: "" },
    owner: {
      name: user,
      github: username,
      website: "",
      x_url: "",
      linkedin_url: "",
      contact_email: "",
      support_email: "",
    },
    repo: { url: repoUrl },
    license: { holder: user, year: new Date().getFullYear() },
    app: { display_name: STUDIO.site.name, id: appIdFor(user) },
    deploy: {
      worker_name: remote?.repo
        ? remote.repo.toLowerCase().replaceAll(/[^a-z0-9-]/g, "-")
        : STUDIO.deploy.worker_name,
    },
  };
}

/**
 * Applies the all-or-nothing rule to `config`.
 * Studio: every value equals the studio's and the remote (if any) is the template owner's.
 * Otherwise every studio value is replaced with its neutral counterpart.
 */
export function resolveIdentity(
  config: SiteConfig = readConfig()
): ResolvedIdentity {
  const remote = gitRemote();
  const allStudio = isDeepStrictEqual(config, STUDIO);
  const remoteIsStudio = remote?.owner.toLowerCase() === TEMPLATE_OWNER;
  const owner = remote?.owner ?? "";

  if (allStudio && (remoteIsStudio || remote === null)) {
    return {
      config,
      wiped: [],
      mode: remoteIsStudio ? "studio" : "studio-unverified",
      remote,
    };
  }

  const username =
    (!isStudioValue("owner.github", config.owner.github, owner) &&
      config.owner.github) ||
    (remote && !remoteIsStudio ? remote.owner : "");
  const neutral = new Map(flatten(neutralFor(username, remote)));
  const wiped: string[] = [];
  const resolved = structuredClone(config);
  for (const [path, value] of flatten(config)) {
    if (isStudioValue(path, value, owner)) {
      const [group, key] = path.split(".");
      const fields = resolved[group as keyof SiteConfig] as Record<
        string,
        FieldValue
      >;
      fields[key] = neutral.get(path) ?? "";
      wiped.push(path);
    }
  }
  if (!resolved.owner.support_email) {
    resolved.owner.support_email = resolved.owner.contact_email;
  }
  return { config: resolved, wiped, mode: "own", remote };
}

/** Problems that make a config unusable, in any mode. */
export function configProblems(c: SiteConfig): string[] {
  const problems: string[] = [];
  if (!c.site.name) {
    problems.push("site.name is empty");
  }
  if (!c.owner.name) {
    problems.push("owner.name is empty");
  }
  if (!APP_ID_RE.test(c.app.id)) {
    problems.push(
      `app.id "${c.app.id}" must look like com.yourname.uiworkbench (lowercase letters, digits, dots)`
    );
  }
  for (const key of ["website", "x_url", "linkedin_url"] as const) {
    const value = c.owner[key];
    if (value && !/^https:\/\/\S+$/.test(value)) {
      problems.push(`owner.${key} must start with https://`);
    }
  }
  for (const key of ["contact_email", "support_email"] as const) {
    const value = c.owner[key];
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      problems.push(`owner.${key} is not an email address`);
    }
  }
  if (c.site.url && !/^https:\/\/[^\s/]+$/.test(c.site.url)) {
    problems.push(
      "site.url must look like https://example.com (no trailing slash)"
    );
  }
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(c.deploy.worker_name)) {
    problems.push("deploy.worker_name: lowercase letters, digits and hyphens");
  }
  return problems;
}
