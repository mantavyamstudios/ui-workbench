// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Layout sweep for the /flows preview: loads a flow at many viewport sizes and
 * checks that the device frame and its switcher never collide with the shell's
 * floating controls (stacked header: sidebar button + theme/preview toolbar;
 * "Documentation" pill; floating "Ask AI") and stay on screen.
 *
 *   cd apps/www && bun run build && bun run preview    # site on :3000
 *   cd apps/runtime && bun run check:layout             # all viewports
 *   bun run check:layout -- http://localhost:3001 /flows/<category>/<flow>
 *
 * Exits 1 if any viewport fails. Uses an installed Chrome or Edge, else
 * Playwright's Chromium (tool/browser.mts).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { launchBrowser } from "./browser.mts";

interface Rect {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

declare global {
  interface Window {
    __flow?: { depth?: number; sub?: string; type: string }[];
  }
}

const args = process.argv.slice(2).filter((arg) => arg !== "--");
const BASE =
  args.find((arg) => arg.startsWith("http")) ?? "http://localhost:3000";
/** The flow page to check: the argument, else the first flow in the manifest. */
const FLOW = args.find((arg) => arg.startsWith("/")) ?? firstFlowPath();

function firstFlowPath(): string {
  const manifest = JSON.parse(
    readFileSync(
      path.resolve(
        import.meta.dirname,
        "../../www/lib/flows/flows.manifest.json"
      ),
      "utf-8"
    )
  ) as { categories: { slug: string; subflows: { slug: string }[] }[] };
  const category = manifest.categories.find((c) => c.subflows.length > 0);
  if (!category) {
    console.error("No flows yet: create one with `bun run flow:new`.");
    process.exit(1);
  }
  return `/flows/${category.slug}/${category.subflows[0].slug}`;
}
/** Smallest acceptable device width on screen, in CSS px. */
const MIN_DEVICE_WIDTH = 110;

const VIEWPORTS: [string, number, number][] = [
  ["phone", 320, 568],
  ["phone", 360, 640],
  ["phone", 360, 740],
  ["phone", 375, 667],
  ["phone", 390, 844],
  ["phone", 412, 915],
  ["phone", 430, 932],
  ["phone landscape", 568, 320],
  ["phone landscape", 667, 375],
  ["phone landscape", 844, 390],
  ["phone landscape", 932, 430],
  ["tablet", 600, 960],
  ["tablet", 768, 1024],
  ["tablet", 820, 1180],
  ["tablet landscape", 1024, 768],
  ["tablet", 1024, 1366],
  ["split", 700, 900],
  ["split", 900, 900],
  ["split", 1023, 800],
  ["desktop", 1280, 720],
  ["desktop", 1440, 900],
  ["desktop", 1920, 1080],
  ["desktop", 2560, 1440],
];

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right - 1 &&
  b.left < a.right - 1 &&
  a.top < b.bottom - 1 &&
  b.top < a.bottom - 1;

const browser = await launchBrowser();
const failures: string[] = [];

for (const [kind, width, height] of VIEWPORTS) {
  const touch = width < 1024;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  await context.addInitScript(() => {
    window.__flow = [];
    window.addEventListener("message", (event) => {
      if (typeof event.data?.type === "string") {
        window.__flow?.push(event.data);
      }
    });
  });
  const page = await context.newPage();
  await page.goto(`${BASE}${FLOW}`);
  await page.waitForFunction(
    () => window.__flow?.some((m) => m.type === "flow:ready"),
    null,
    { timeout: 60_000 }
  );
  await page.waitForTimeout(1800);

  const result = await page.evaluate(() => {
    const iframe = document.querySelector(
      'iframe[title="Flutter flow preview"]'
    );
    const device = iframe?.closest<HTMLElement>('div[style*="translate(-50%"]');
    const stage = device?.parentElement?.parentElement;
    const switcher = stage?.querySelector('[role="tablist"]');
    const toRect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    const isFixed = (el: Element) => {
      for (
        let node: Element | null = el;
        node && node !== document.body;
        node = node.parentElement
      ) {
        const { position } = getComputedStyle(node);
        if (position === "fixed" || position === "sticky") {
          return true;
        }
      }
      return false;
    };
    const chrome = [
      ...document.querySelectorAll("button, a, [role=tab]"),
    ].flatMap((el) => {
      if (stage?.contains(el)) {
        return [];
      }
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const visible =
        r.width > 0 &&
        r.height > 0 &&
        r.height < 120 &&
        r.bottom > 0 &&
        r.top < window.innerHeight &&
        style.visibility !== "hidden" &&
        Number(style.opacity) >= 0.05;
      const label =
        el.getAttribute("aria-label") ??
        el.textContent?.trim().slice(0, 24) ??
        "";
      return visible && isFixed(el) ? [{ label, rect: toRect(el) }] : [];
    });
    return {
      chrome,
      device: device ? toRect(device) : null,
      switcher: switcher ? toRect(switcher) : null,
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
  });

  const problems: string[] = [];
  const { chrome, device, switcher, viewport } = result;
  if (device && switcher) {
    for (const { label, rect } of chrome) {
      if (overlaps(device, rect)) {
        problems.push(`device under "${label}"`);
      }
      if (overlaps(switcher, rect)) {
        problems.push(`switcher under "${label}"`);
      }
    }
    if (overlaps(device, switcher)) {
      problems.push("device overlaps switcher");
    }
    if (
      switcher.top < 0 ||
      switcher.bottom > viewport.height ||
      switcher.left < 0 ||
      switcher.right > viewport.width
    ) {
      problems.push("switcher off screen");
    }
    if (device.bottom > viewport.height + 1 || device.top < 0) {
      problems.push("device off screen");
    }
    if (device.right - device.left < MIN_DEVICE_WIDTH) {
      problems.push(
        `device only ${Math.round(device.right - device.left)}px wide`
      );
    }
  } else {
    problems.push("device or switcher missing");
  }

  const label = `${kind.padEnd(16)} ${`${width}×${height}`.padEnd(10)}`;
  const size = device
    ? `device ${Math.round(device.right - device.left)}×${Math.round(device.bottom - device.top)}`
    : "";
  console.log(
    `${problems.length ? "✗" : "✓"} ${label} ${size.padEnd(18)} ${problems.join("; ")}`
  );
  if (problems.length) {
    failures.push(`${width}×${height}`);
  }
  await context.close();
}

await browser.close();
console.log(
  `\n${VIEWPORTS.length - failures.length}/${VIEWPORTS.length} viewports clean${failures.length ? ` — failing: ${failures.join(", ")}` : ""}`
);
if (failures.length) {
  process.exit(1);
}
