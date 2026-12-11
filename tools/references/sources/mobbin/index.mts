// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Mobbin (https://mobbin.com): browse its mobile flow catalogue from
 * `bun run flow:new` — category, then flow, then an app's version of it.
 *
 * Optional add-on. Delete this folder to remove it. If Mobbin changes its
 * pages, `bun run ref:check mobbin` shows the broken step; fix selectors.mts.
 *
 * It opens a real browser window you can see and use (log in there if Mobbin
 * asks). It only reads the pages you browse, and only the app name and link
 * are saved, in your flow.yaml. Use Mobbin within its terms of service.
 */
import { confirm, log, select, spinner } from "@clack/prompts";
import type { Page } from "playwright";

import { answer, hasFlag } from "../../../lib/cli.mts";
import { ROOT } from "../../../lib/paths.mts";
import type { ReferencePick, ReferenceSource } from "../../types.mts";
import { openBrowser } from "./browser.mts";
import type { MobbinWindow } from "./browser.mts";
import {
  cleanDescription,
  EXPLORE_URL,
  flowUrl,
  readCategories,
  readDescription,
  readExamples,
  SEE_MORE,
} from "./selectors.mts";
import type { MobbinCategory, MobbinExample } from "./selectors.mts";

const CACHE = path.join(ROOT, ".cache/mobbin/categories.json");
const CACHE_HOURS = 24;

function cached(): MobbinCategory[] | null {
  if (hasFlag("refresh") || !existsSync(CACHE)) {
    return null;
  }
  const data = JSON.parse(readFileSync(CACHE, "utf-8")) as {
    at: number;
    categories: MobbinCategory[];
  };
  return Date.now() - data.at < CACHE_HOURS * 3_600_000
    ? data.categories
    : null;
}

async function expandAll(page: Page) {
  for (let i = 0; i < 40; i++) {
    const more = page.getByRole("button", { name: SEE_MORE });
    if ((await more.count()) === 0) {
      return;
    }
    await more.first().click();
    await page.waitForTimeout(400);
  }
}

async function loadCategories(win: MobbinWindow): Promise<MobbinCategory[]> {
  await win.show(EXPLORE_URL);
  const { page } = win;
  await page.waitForSelector("h2", { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await expandAll(page);
  return await page.evaluate(readCategories);
}

/** The chosen app's flow description, or undefined if the page has none. */
async function readExampleDescription(
  win: MobbinWindow,
  url: string
): Promise<string | undefined> {
  try {
    await win.show(url);
    return (
      cleanDescription(await win.page.evaluate(readDescription)) || undefined
    );
  } catch {
    return undefined;
  }
}

async function loadExamples(
  win: MobbinWindow,
  slug: string
): Promise<MobbinExample[]> {
  await win.show(flowUrl(slug));
  const { page } = win;
  await page
    .waitForSelector('h2 a[href^="/explore/flows/"]', { timeout: 20_000 })
    .catch(() => {});
  // Lists load more as you scroll.
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(700);
  }
  return await page.evaluate(readExamples);
}

const OPENERS: Record<string, string> = { darwin: "open", win32: "explorer" };

const openInDefaultBrowser = (url: string) =>
  Bun.spawn([OPENERS[process.platform] ?? "xdg-open", url], {
    stdout: "ignore",
    stderr: "ignore",
  });

const LAYOUT_CHANGED =
  "Mobbin's page layout seems to have changed (or it needs a login). Run `bun run ref:check mobbin` for details.";

const mobbin: ReferenceSource = {
  id: "mobbin",
  label: "Browse Mobbin",
  hint: "pick a category, flow and app from mobbin.com",

  async pick(): Promise<ReferencePick | null> {
    const spin = spinner();
    // The window opens only when a page has to be read, directly on that
    // page (categories come from a cache for a day).
    let window: MobbinWindow | undefined;
    const browse = async (url: string) => {
      window ??= await openBrowser(url);
      return window;
    };
    try {
      let categories = cached();
      if (!categories) {
        spin.start("Opening Mobbin in a browser window");
        categories = await loadCategories(await browse(EXPLORE_URL));
        if (categories.length === 0) {
          spin.stop("No categories found yet");
          const retry = answer(
            await confirm({
              message:
                "If Mobbin is asking you to log in, do it in the browser window. Try again?",
              initialValue: true,
            })
          );
          if (retry) {
            spin.start("Reading Mobbin's categories");
            categories = await loadCategories(await browse(EXPLORE_URL));
          }
        }
        if (categories.length === 0) {
          spin.stop(LAYOUT_CHANGED);
          return null;
        }
        mkdirSync(path.dirname(CACHE), { recursive: true });
        writeFileSync(CACHE, JSON.stringify({ at: Date.now(), categories }));
        spin.stop(
          `${categories.length} categories, ${categories.reduce((n, c) => n + c.flows.length, 0)} flows`
        );
      }

      const category =
        categories[
          answer(
            await select({
              message: "Mobbin category",
              maxItems: 12,
              options: categories.map((c, i) => ({
                value: i,
                label: c.title,
                hint: `${c.flows.length} flows`,
              })),
            })
          )
        ];
      const flow =
        category.flows[
          answer(
            await select({
              message: `${category.title}: which flow?`,
              maxItems: 15,
              options: category.flows.map((f, i) => ({
                value: i,
                label: f.title,
              })),
            })
          )
        ];

      spin.start(`Opening "${flow.title}" on Mobbin`);
      const examples = await loadExamples(
        await browse(flowUrl(flow.slug)),
        flow.slug
      );
      if (examples.length === 0) {
        spin.stop("No apps found on that page");
        log.warn(`${LAYOUT_CHANGED} Using the flow's page as the reference.`);
        return {
          url: flowUrl(flow.slug),
          source: "Mobbin",
          category: category.title,
          title: flow.title,
        };
      }
      spin.stop(`${examples.length} apps`);
      const example =
        examples[
          answer(
            await select({
              message: "Which app's version will you build?",
              maxItems: 15,
              options: examples.map((e, i) => ({
                value: i,
                label: e.app,
                hint: e.title,
              })),
            })
          )
        ];
      const description = await readExampleDescription(
        await browse(example.url),
        example.url
      );
      openInDefaultBrowser(example.url);
      log.info(`Opened ${example.app}'s "${example.title}" in your browser.`);
      return {
        url: example.url,
        description,
        source: "Mobbin",
        app: example.app,
        category: category.title,
        title: flow.title,
      };
    } catch (error) {
      spin.stop(
        `Mobbin couldn't be read: ${(error as Error).message.split("\n")[0]}`
      );
      return null;
    } finally {
      await window?.close();
    }
  },

  async selfCheck(): Promise<string> {
    const win = await openBrowser(EXPLORE_URL);
    try {
      const categories = await loadCategories(win);
      if (categories.length === 0) {
        throw new Error(
          `Step 1 (categories on ${EXPLORE_URL}): nothing found. Check readCategories in selectors.mts.`
        );
      }
      const flow = categories[0].flows[0];
      const examples = await loadExamples(win, flow.slug);
      if (examples.length === 0) {
        throw new Error(
          `Step 2 (apps on ${flowUrl(flow.slug)}): nothing found. Check readExamples in selectors.mts, or log in.`
        );
      }
      return `${categories.length} categories (${categories.map((c) => `${c.title} ${c.flows.length}`).join(", ")}); "${flow.title}" lists ${examples.length} apps, e.g. ${examples
        .slice(0, 3)
        .map((e) => e.app)
        .join(", ")}.`;
    } finally {
      await win.close();
    }
  },
};

export default mobbin;
