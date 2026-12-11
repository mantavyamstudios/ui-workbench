// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import type { Metadata } from "next";

import manifest from "@/lib/flows/manifest";
import identity from "@/lib/identity.json";

/**
 * Site identity comes from site.config.yaml at the repository root, written to
 * lib/identity.json by `bun run identity:apply` (runs before dev and build).
 */
export const IDENTITY = identity;

/**
 * Production site origin — used for sitemap, robots, metadata, and JSON-LD.
 * From `site.url` in site.config.yaml; `bun run setup --deploy` fills it in
 * after the first deploy. `NEXT_PUBLIC_SITE_URL` overrides it.
 */
export const SITE_URL: string =
  process.env.NEXT_PUBLIC_SITE_URL ||
  identity.siteUrl ||
  "http://localhost:3000";

function toAbsoluteSiteUrl(pathname: string): string {
  if (pathname === "/" || pathname === "") {
    return SITE_URL;
  }

  return `${SITE_URL}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

/**
 * Self-referencing canonical + hreflang (en + x-default).
 * Always absolute on `SITE_URL` so Google never treats a preview host
 * as the canonical, even when the request hits that host.
 */
export function getPageAlternates(
  pathname: string
): NonNullable<Metadata["alternates"]> {
  let canonical = pathname;
  if (pathname === "") {
    canonical = "/";
  } else if (!pathname.startsWith("/")) {
    canonical = `/${pathname}`;
  }

  const href = toAbsoluteSiteUrl(canonical);

  return {
    canonical: href,
    languages: {
      en: href,
      "x-default": href,
    },
  };
}

/** Empty when not set in site.config.yaml; links that need it are hidden. */
export const CONTACT_EMAIL: string = identity.contactEmail;
export const SUPPORT_EMAIL: string = identity.supportEmail;
export const OWNER_NAME: string = identity.ownerName;
/** Author profile (footer credit): website, else GitHub profile. */
export const STUDIO_URL: string =
  identity.websiteUrl || identity.githubProfileUrl;

export const GITHUB_REPO_URL: string = identity.repoUrl;
export const GITHUB_PROFILE_URL: string = identity.githubProfileUrl;
export const X_PROFILE_URL: string = identity.xUrl;
/** `@handle` for X cards, or undefined without an X profile. */
export const X_HANDLE: string | undefined = identity.xHandle
  ? `@${identity.xHandle}`
  : undefined;

/** Public community hub — bug reports, discussions, and feature requests. */
export const COMMUNITY_REPO_URL = GITHUB_REPO_URL;
export const COMMUNITY_ISSUES_URL = `${GITHUB_REPO_URL}/issues/new` as const;
export const COMMUNITY_DISCUSSIONS_URL = `${GITHUB_REPO_URL}/issues` as const;

export const SITE_NAME: string = identity.siteName;

/** Counts come from the flows manifest, which is synced from Flutter on every build. */
export const SITE_DESCRIPTION = `${manifest.totals.subflows} real Flutter user flows you can click through live in the browser — sign-in to checkout, across ${manifest.totals.categories} categories, with the full Dart source of every screen.`;

/** Default OG image headline. */
export const SITE_OG_HERO_TITLE = "Real Flutter flows";

/** OG image subline. */
export const SITE_OG_HERO_SUBLINE = "Live in your browser";

/**
 * Origin for resolving metadata and OG image URLs.
 * - Vercel: deployment host (preview or production)
 * - Dev: `NEXT_PUBLIC_SITE_URL` or localhost
 * - Fallback: `SITE_URL`
 */
export function getMetadataBaseUrl(): string {
  if (process.env.VERCEL_ENV === "production") {
    return SITE_URL;
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  if (process.env.NODE_ENV === "development") {
    return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  }

  return SITE_URL;
}
