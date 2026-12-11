// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * A visible browser window, opened straight on a Mobbin page, with its own
 * saved profile under .cache/ so a login is remembered between runs.
 *
 * Chromium-based browsers (Chrome, Edge, Brave, Playwright's Chromium) are
 * started like a normal launch, with no testing flags, then connected to
 * over the DevTools port. That avoids Chrome's "controlled by automated test
 * software" and "unsupported command-line flag" bars. Firefox works only as
 * Playwright's own build. The design you pick opens in your default browser.
 *
 * Order: Chrome (stable, beta, dev, canary), Edge, Brave, Playwright's
 * Chromium, Playwright's Firefox. MOBBIN_BROWSER (chrome, edge, brave,
 * chromium, firefox) chooses one.
 */
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { chromium, firefox } from "playwright";
import type { Browser, BrowserContext, Page } from "playwright";

import { ROOT } from "../../../lib/paths.mts";

const PROFILE = path.join(ROOT, ".cache/mobbin-browser");
const FIREFOX_PROFILE = path.join(ROOT, ".cache/mobbin-browser-firefox");
const PORT_FILE = path.join(PROFILE, "DevToolsActivePort");

export interface MobbinWindow {
  readonly page: Page;
  /** Shows `url` in the window, bringing it to the front. */
  show: (url: string) => Promise<void>;
  /** Closes the window (and the browser, if this run started it). */
  close: () => Promise<void>;
}

const env = (name: string) => process.env[name] ?? "";
const mac = (app: string) => [
  `/Applications/${app}.app/Contents/MacOS/${app}`,
  path.join(os.homedir(), `Applications/${app}.app/Contents/MacOS/${app}`),
];
const win = (...parts: string[]) =>
  ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"].map((root) =>
    path.win32.join(env(root), ...parts)
  );

const EXECUTABLES: Record<string, Record<string, string[]>> = {
  chrome: {
    darwin: [
      ...mac("Google Chrome"),
      ...mac("Google Chrome Beta"),
      ...mac("Google Chrome Dev"),
      ...mac("Google Chrome Canary"),
    ],
    linux: [
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/google-chrome-beta",
      "/usr/bin/google-chrome-unstable",
    ],
    win32: [
      ...win("Google", "Chrome", "Application", "chrome.exe"),
      ...win("Google", "Chrome Beta", "Application", "chrome.exe"),
      ...win("Google", "Chrome Dev", "Application", "chrome.exe"),
    ],
  },
  edge: {
    darwin: mac("Microsoft Edge"),
    linux: ["/usr/bin/microsoft-edge", "/usr/bin/microsoft-edge-stable"],
    win32: win("Microsoft", "Edge", "Application", "msedge.exe"),
  },
  brave: {
    darwin: mac("Brave Browser"),
    linux: ["/usr/bin/brave-browser", "/usr/bin/brave", "/snap/bin/brave"],
    win32: win("BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
  },
};
const ORDER = ["chrome", "edge", "brave", "chromium", "firefox"];

function executableFor(kind: string): string | undefined {
  if (kind === "chromium") {
    const bundled = chromium.executablePath();
    return existsSync(bundled) ? bundled : undefined;
  }
  return (EXECUTABLES[kind]?.[process.platform] ?? []).find((file) =>
    existsSync(file)
  );
}

const readPort = () =>
  existsSync(PORT_FILE)
    ? readFileSync(PORT_FILE, "utf-8").split("\n")[0]?.trim()
    : undefined;

/** Connects to a browser this tool started earlier on the same profile, if it's still open. */
async function connectExisting(): Promise<Browser | undefined> {
  const port = readPort();
  if (!port) {
    return undefined;
  }
  try {
    return await chromium.connectOverCDP(`http://127.0.0.1:${port}`, {
      timeout: 3000,
    });
  } catch {
    rmSync(PORT_FILE, { force: true });
    return undefined;
  }
}

async function waitForPort(child: ChildProcess): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const port = readPort();
    if (port) {
      return port;
    }
    if (child.exitCode !== null) {
      throw new Error(
        "a Mobbin browser window from an earlier run is still open: close it and try again"
      );
    }
    await Bun.sleep(150);
  }
  throw new Error("the browser didn't start within 20 s");
}

/** The tab the browser opened for `url` (it was passed on the command line). */
async function tabFor(context: BrowserContext, url: string): Promise<Page> {
  const origin = new URL(url).origin;
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const page = context.pages().find((p) => p.url().startsWith(origin));
    if (page) {
      return page;
    }
    await Bun.sleep(150);
  }
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  return page;
}

async function openChromium(
  executable: string,
  url: string
): Promise<MobbinWindow> {
  mkdirSync(PROFILE, { recursive: true });
  let child: ChildProcess | undefined;
  let browser = await connectExisting();
  if (!browser) {
    rmSync(PORT_FILE, { force: true });
    // A normal launch: only a profile folder and a local DevTools port.
    child = spawn(
      executable,
      [
        `--user-data-dir=${PROFILE}`,
        "--remote-debugging-port=0",
        "--no-first-run",
        "--no-default-browser-check",
        url,
      ],
      { stdio: "ignore" }
    );
    const port = await waitForPort(child);
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  }
  const connected = browser;
  const context = connected.contexts()[0] ?? (await connected.newContext());
  let page = child ? await tabFor(context, url) : await context.newPage();
  const show = async (target: string) => {
    if (page.isClosed()) {
      page = await context.newPage();
    }
    await page.bringToFront().catch(() => {});
    if (page.url() !== target) {
      await page.goto(target, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
    }
  };
  if (!child) {
    await show(url);
  }
  return {
    get page() {
      return page;
    },
    show,
    close: async () => {
      if (child) {
        child.kill();
      } else {
        await page.close().catch(() => {});
      }
      await connected.close().catch(() => {});
    },
  };
}

async function openFirefox(url: string): Promise<MobbinWindow> {
  const context = await firefox.launchPersistentContext(FIREFOX_PROFILE, {
    headless: false,
    viewport: null,
  });
  const page = context.pages()[0] ?? (await context.newPage());
  const show = async (target: string) => {
    await page.bringToFront().catch(() => {});
    if (page.url() !== target) {
      await page.goto(target, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
    }
  };
  await show(url);
  return {
    page,
    show,
    close: async () => {
      await context.close().catch(() => {});
    },
  };
}

/** Opens a browser window showing `url`. */
export async function openBrowser(url: string): Promise<MobbinWindow> {
  const wanted = process.env.MOBBIN_BROWSER?.toLowerCase();
  if (wanted && !ORDER.includes(wanted)) {
    throw new Error(
      `MOBBIN_BROWSER="${wanted}" isn't one of: ${ORDER.join(", ")}.`
    );
  }
  const problems: string[] = [];
  for (const kind of wanted ? [wanted] : ORDER) {
    if (kind === "firefox") {
      try {
        return await openFirefox(url);
      } catch {
        problems.push("Firefox: run `bunx playwright install firefox`");
        continue;
      }
    }
    const executable = executableFor(kind);
    if (!executable) {
      continue;
    }
    try {
      return await openChromium(executable, url);
    } catch (error) {
      problems.push(`${kind}: ${(error as Error).message.split("\n")[0]}`);
    }
  }
  throw new Error(
    problems.length > 0
      ? `Couldn't open a browser (${problems.join("; ")}).`
      : "No browser found. Install Chrome, Edge or Brave, or run `bunx playwright install chromium`."
  );
}
