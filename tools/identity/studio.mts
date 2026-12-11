// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * The template's own identity. A repository either uses all of these values
 * (the original template, owned by TEMPLATE_OWNER) or none of them.
 *
 * Template maintainers: when a studio detail changes, change it here and in
 * site.config.yaml together, then run `bun run identity:apply`.
 */
import type { SiteConfig } from "./config.mts";

export const TEMPLATE_OWNER = "mantavyamstudios";

/** The studio's own details: its names, handles, domain and emails. */
const STUDIO_DETAILS = String.raw`mantavyam\s*studios?\b|mantavyamstudios?\b|mantavyam\.com\b`;
/** App IDs in the studio's namespace. */
const STUDIO_APP_IDS = String.raw`\bcom\.mantavyam\.`;

/** GitHub accounts that own the com.mantavyam.* app ID namespace. */
export const APP_ID_OWNERS = new Set([TEMPLATE_OWNER, "mantavyam"]);

/**
 * Matches the studio's details in text; `bun run identity:check` searches
 * tracked files with it. App IDs count too, unless `owner` (the repository's
 * GitHub owner) owns that namespace.
 */
export function studioMark(owner = ""): RegExp {
  return new RegExp(
    APP_ID_OWNERS.has(owner.toLowerCase())
      ? STUDIO_DETAILS
      : `${STUDIO_DETAILS}|${STUDIO_APP_IDS}`,
    "i"
  );
}

/** The template's copyright line, kept in every copy as MIT requires. */
export const TEMPLATE_COPYRIGHT = "Copyright (c) 2026 Mantavyam Studios";

export const STUDIO: SiteConfig = {
  site: {
    name: "Enterprise UI Playground",
    tagline: "Real Flutter flows, live in your browser.",
    url: "",
  },
  owner: {
    name: "Mantavyam Studios",
    github: "mantavyamstudios",
    website: "https://www.mantavyam.com",
    x_url: "https://x.com/mantavyamstudio",
    linkedin_url: "",
    contact_email: "studio@mantavyam.com",
    support_email: "studio@mantavyam.com",
  },
  repo: { url: "https://github.com/mantavyamstudios/ui-workbench" },
  license: { holder: "Mantavyam Studios", year: 2026 },
  app: {
    display_name: "Enterprise UI Playground",
    id: "com.mantavyam.uiworkbench",
  },
  deploy: { worker_name: "ui-workbench" },
};
