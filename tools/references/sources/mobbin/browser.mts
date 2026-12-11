// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Opens a visible browser window with its own saved profile (.cache/mobbin-browser),
 * so Mobbin loads like normal browsing and a login is remembered between runs.
 * Uses the first installed of Chrome, Chrome Beta, Chrome Dev, Edge, then
 * Playwright's own Chromium.
 */
import path from "node:path";

import { chromium } from "playwright";
import type { BrowserContext } from "playwright";

import { ROOT } from "../../../lib/paths.mts";

const PROFILE = path.join(ROOT, ".cache/mobbin-browser");
const CHANNELS = ["chrome", "chrome-beta", "chrome-dev", "msedge"] as const;

export async function openBrowser(): Promise<BrowserContext> {
  const options = {
    headless: false,
    viewport: null,
    args: ["--start-maximized"],
  };
  for (const channel of CHANNELS) {
    try {
      return await chromium.launchPersistentContext(PROFILE, {
        ...options,
        channel,
      });
    } catch {
      // Not installed: try the next one.
    }
  }
  try {
    return await chromium.launchPersistentContext(PROFILE, options);
  } catch {
    throw new Error(
      "No Chromium-based browser found. Install Google Chrome, or run `bunx playwright install chromium`."
    );
  }
}
