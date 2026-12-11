// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import {
  CONTACT_EMAIL,
  GITHUB_PROFILE_URL,
  GITHUB_REPO_URL,
  IDENTITY,
  OWNER_NAME,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  X_PROFILE_URL,
} from "@/lib/site";

/** Profile links that are set in site.config.yaml. */
const OWNER_PROFILES = [
  GITHUB_PROFILE_URL,
  X_PROFILE_URL,
  IDENTITY.linkedinUrl,
  IDENTITY.websiteUrl,
].filter(Boolean);

export const PUBLISHER_JSON_LD = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  // Left out when no contact email is set in site.config.yaml.
  email: CONTACT_EMAIL || undefined,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/brand/avatar-192.jpg`,
    caption: `${SITE_NAME} logo`,
    width: 192,
    height: 192,
  },
  sameAs: [GITHUB_REPO_URL],
  slogan: IDENTITY.tagline,
  knowsAbout: ["Flutter", "Dart", "Mobile UI", "User flows", "UI design"],
  founder: {
    "@type": "Person",
    name: OWNER_NAME,
    sameAs: OWNER_PROFILES,
  },
} as const;

export const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    PUBLISHER_JSON_LD,
  ],
};
