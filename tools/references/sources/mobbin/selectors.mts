// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Every assumption about Mobbin's pages lives here. When Mobbin changes its
 * layout, `bun run ref:check mobbin` names the step that broke; fix it here.
 *
 * Checked against mobbin.com in December 2026:
 *   /explore/mobile/flows          <h2> per category, then links to
 *                                  /explore/mobile/flows/<flow> (titles in <h3>);
 *                                  "See more" buttons reveal hidden flows.
 *   /explore/mobile/flows/<flow>   one <h2> per app's version of the flow:
 *                                  <a href="/explore/flows/<id>">Title</a> on <a>App</a>
 */
export const ORIGIN = "https://mobbin.com";
export const EXPLORE_URL = `${ORIGIN}/explore/mobile/flows`;
export const flowUrl = (slug: string) => `${EXPLORE_URL}/${slug}`;

/** Buttons that reveal more flows in a category. */
export const SEE_MORE = /^see more$/i;

export interface MobbinCategory {
  flows: { slug: string; title: string }[];
  title: string;
}

export interface MobbinExample {
  app: string;
  title: string;
  url: string;
}

/** Runs in the page: categories (h2) and the flow links that follow each. */
export function readCategories(): MobbinCategory[] {
  const categories: MobbinCategory[] = [];
  let current: MobbinCategory | undefined;
  for (const node of document.querySelectorAll(
    'h2, a[href^="/explore/mobile/flows/"]'
  )) {
    if (node.tagName === "H2") {
      current = { title: (node.textContent ?? "").trim(), flows: [] };
      categories.push(current);
      continue;
    }
    const slug = (node.getAttribute("href") ?? "").split("/").pop() ?? "";
    const title = (
      node.querySelector("h3")?.textContent ??
      node.textContent ??
      ""
    ).trim();
    if (
      current &&
      slug &&
      title &&
      !current.flows.some((f) => f.slug === slug)
    ) {
      current.flows.push({ slug, title });
    }
  }
  return categories.filter((c) => c.title && c.flows.length > 0);
}

/**
 * Runs in the page of one app's flow (/explore/flows/<id>): its description,
 * e.g. "The user edits their profile, … Discover this On iOS flow and other
 * Editing Profile user flows on Mobbin." The marketing sentence is removed
 * by cleanDescription.
 */
export function readDescription(): string {
  return (
    document
      .querySelector('meta[property="og:description"]')
      ?.getAttribute("content") ??
    document
      .querySelector('meta[name="description"]')
      ?.getAttribute("content") ??
    ""
  );
}

/** Drops Mobbin's own "Discover this … on Mobbin." sentence. */
export const cleanDescription = (text: string) =>
  text.replace(/\s*Discover this[\s\S]*$/i, "").trim();

/** Runs in the page: each app's version of the flow. */
export function readExamples(): MobbinExample[] {
  const examples: MobbinExample[] = [];
  for (const heading of document.querySelectorAll("h2")) {
    const flowLink = heading.querySelector('a[href^="/explore/flows/"]');
    if (!flowLink) {
      continue;
    }
    const links = [...heading.querySelectorAll("a")];
    const appLink = links.find((a) => a !== flowLink);
    const title = (flowLink.textContent ?? "").trim();
    const app =
      (appLink?.textContent ?? "").trim() ||
      ((heading.textContent ?? "").split(/\bon\b/).pop() ?? "").trim();
    const url = new URL(flowLink.getAttribute("href") ?? "", location.origin)
      .href;
    if (app && !examples.some((e) => e.url === url)) {
      examples.push({ app, title, url });
    }
  }
  return examples;
}
