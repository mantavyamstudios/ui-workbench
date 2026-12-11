// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Opens a visible browser window with its own saved profile under .cache/,
 * so Mobbin loads like normal browsing and a login is remembered between runs.
 *
 * The add-on has to read the pages it shows, which needs a browser it can
 * control. That rules out the default browser in general: Playwright drives
 * installed Chromium-based browsers (Chrome, Edge, Brave), and Firefox only
 * as Playwright's own build. The design you pick still opens in your default
 * browser.
 *
 * Order: Chrome (stable, beta, dev), Edge, Brave, Playwright's Chromium,
 * Playwright's Firefox. Set MOBBIN_BROWSER to one of chrome, edge, brave,
 * chromium or firefox to choose.
 */
import { existsSync } from "node:fs";
import path from "node:path";

import { chromium, firefox } from "playwright";
import type { BrowserContext } from "playwright";

import { ROOT } from "../../../lib/paths.mts";

const PROFILE = path.join(ROOT, ".cache/mobbin-browser");
const FIREFOX_PROFILE = path.join(ROOT, ".cache/mobbin-browser-firefox");

const BRAVE_PATHS: Record<string, string[]> = {
  darwin: ["/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"],
  linux: ["/usr/bin/brave-browser", "/usr/bin/brave", "/snap/bin/brave"],
  win32: [
    `${process.env.PROGRAMFILES}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe`,
    `${process.env.LOCALAPPDATA}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe`,
  ],
};

interface Attempt {
  name: string;
  launch: () => Promise<BrowserContext>;
}

const chromiumLaunch = (extra: { channel?: string; executablePath?: string }) =>
  chromium.launchPersistentContext(PROFILE, {
    headless: false,
    viewport: null,
    args: ["--start-maximized"],
    // Without this flag Chrome shows no "controlled by automation software"
    // bar; the window works the same either way.
    ignoreDefaultArgs: ["--enable-automation"],
    ...extra,
  });

const ATTEMPTS: Record<string, Attempt[]> = {
  chrome: ["chrome", "chrome-beta", "chrome-dev"].map((channel) => ({
    name: `Chrome (${channel})`,
    launch: () => chromiumLaunch({ channel }),
  })),
  edge: [{ name: "Edge", launch: () => chromiumLaunch({ channel: "msedge" }) }],
  brave: (BRAVE_PATHS[process.platform] ?? [])
    .filter((file) => existsSync(file))
    .map((executablePath) => ({
      name: "Brave",
      launch: () => chromiumLaunch({ executablePath }),
    })),
  chromium: [{ name: "Playwright Chromium", launch: () => chromiumLaunch({}) }],
  firefox: [
    {
      name: "Playwright Firefox",
      launch: () =>
        firefox.launchPersistentContext(FIREFOX_PROFILE, {
          headless: false,
          viewport: null,
        }),
    },
  ],
};
const ORDER = ["chrome", "edge", "brave", "chromium", "firefox"];

export async function openBrowser(): Promise<BrowserContext> {
  const wanted = process.env.MOBBIN_BROWSER?.toLowerCase();
  if (wanted && !ATTEMPTS[wanted]) {
    throw new Error(
      `MOBBIN_BROWSER="${wanted}" isn't one of: ${ORDER.join(", ")}.`
    );
  }
  for (const attempt of (wanted ? [wanted] : ORDER).flatMap(
    (key) => ATTEMPTS[key] ?? []
  )) {
    try {
      return await attempt.launch();
    } catch (error) {
      if (
        /ProcessSingleton|already in use|profile.*lock/i.test(String(error))
      ) {
        throw new Error(
          "The Mobbin browser window from another run is still open. Close it, then try again.",
          { cause: error }
        );
      }
      // Not installed: try the next one.
    }
  }
  throw new Error(
    wanted === "firefox"
      ? "Playwright's Firefox isn't installed: run `bunx playwright install firefox`."
      : "No browser found. Install Chrome, Edge or Brave, or run `bunx playwright install chromium` (or `firefox`)."
  );
}
