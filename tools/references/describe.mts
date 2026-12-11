// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Best-effort description for a pasted reference link: the page's
 * og:description or meta description. Many design sites (Dribbble, Behance,
 * Pinterest) block plain downloads, so this often returns nothing and
 * `flow:new` asks for the description instead.
 */
const META_RE =
  /<meta\s+[^>]*(?:property|name)=["'](?:og:description|description|twitter:description)["'][^>]*>/gi;
const CONTENT_RE = /content=["']([^"']*)["']/i;
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
  nbsp: " ",
};

const decode = (text: string) =>
  text.replaceAll(/&(#?\w+);/g, (all, name: string) => ENTITIES[name] ?? all);

/** First sentence-like description of reasonable length, or undefined. */
export function tidyDescription(
  text: string | undefined | null
): string | undefined {
  const clean = decode(text ?? "")
    .replaceAll(/\s+/g, " ")
    .trim();
  if (clean.length < 12) {
    return undefined;
  }
  return clean.length > 220
    ? `${clean.slice(0, 217).replace(/\s+\S*$/, "")}…`
    : clean;
}

export async function fetchDescription(
  url: string
): Promise<string | undefined> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36",
        Accept: "text/html",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return undefined;
    }
    const body = await response.text();
    const html = body.slice(0, 200_000);
    for (const tag of html.match(META_RE) ?? []) {
      const description = tidyDescription(CONTENT_RE.exec(tag)?.[1]);
      if (description) {
        return description;
      }
    }
  } catch {
    // Offline, blocked or not HTML: the user types it.
  }
  return undefined;
}
