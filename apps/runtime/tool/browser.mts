// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Headless browser for the tools in this folder. Uses, in order:
 * PLAYWRIGHT_CHROMIUM_PATH, an installed Chrome (stable, beta, dev) or Edge,
 * then Playwright's own Chromium (`bunx playwright install chromium`).
 */
import { chromium } from "playwright";
import type { Browser } from "playwright";

const CHANNELS = ["chrome", "chrome-beta", "chrome-dev", "msedge"] as const;

export async function launchBrowser(): Promise<Browser> {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
  if (executablePath) {
    return await chromium.launch({ executablePath });
  }
  for (const channel of CHANNELS) {
    try {
      return await chromium.launch({ channel });
    } catch {
      // Not installed: try the next one.
    }
  }
  try {
    return await chromium.launch();
  } catch {
    throw new Error(
      "No Chromium-based browser found. Install Google Chrome, or run `bunx playwright install chromium`."
    );
  }
}
