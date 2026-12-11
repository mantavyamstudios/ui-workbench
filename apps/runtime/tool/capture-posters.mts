// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Gallery card media for /flows, captured from the real Flutter runtime at
 * Galaxy S23 Ultra size (384×824):
 *
 * written into each flow's own folder, lib/flows/<category>/<flow>/preview/:
 *
 *   1.webp       first screen
 *   2.webp       the screen after tapping its primary action (when found)
 *   poster.webp  16:9 poster of the first screen (hover previews, fallbacks)
 *   card.json    which screens exist + tap point, so the gallery card's
 *                connector starts at the button that was tapped
 *
 * Commit the preview/ folder; `bun run sync` copies it into the site.
 *
 *   bun run build:embed                       # build/embed must be current
 *   bun run posters                           # every flow
 *   bun run posters -- account-management     # only matching <category>/<flow>
 *
 * The second screen is found by tapping the most likely primary button
 * (Flutter semantics: labels matching the flow's title or common action
 * verbs win). Override it with `poster:` in the flow's flow.yaml:
 *   poster: { tap: "View List" }              tap the button with that label
 *   poster: { single: true }                  first screen only
 *   poster: { steps: [ ... ] }                scripted interaction, then capture
 *   poster: { steps: [...], image: "https://…", imageCrop: [x, y, w, h] }
 *                                             use (part of) an image as screen 2
 *
 * Steps (run in order, ~0.7 s apart; positions are 0–1 fractions of the screen):
 *   { "tap": "Label" , "nth"?: 0 }   tap the element whose label contains this
 *   { "tapAll": "Label" }            tap every element whose label contains this
 *   { "tapAt": [x, y] }              tap a position (unlabelled icons)
 *   { "type": "text" }  { "key": "Enter" }  { "wait": 1500 }
 *   { "scroll": 600, "at"?: [x, y] } scroll down by px (negative = up)
 *   { "drag": { "from": [x, y], "to": [x, y] } }
 * The connector starts at the last tap. Explore a flow's labels first with
 *   bun run posters -- --explore account-management/logging-in   (→ build/explore)
 *
 * Uses an installed Chrome or Edge, else Playwright's Chromium (tool/browser.mts).
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import type { Page } from "playwright";

import { launchBrowser } from "./browser.mts";

const RUNTIME = path.resolve(import.meta.dirname, "..");
const EMBED = path.join(RUNTIME, "build/embed");
const WWW = path.resolve(RUNTIME, "../www");
const FLOWS = path.join(RUNTIME, "lib/flows");
const MANIFEST = path.join(WWW, "lib/flows/flows.manifest.json");

const PHONE = { width: 384, height: 824 };
const POSTER = { width: 1280, height: 720 };
const SETTLE_MS = 2500;
const AFTER_TAP_MS = 1800;
const MAX_TRIES = 4;
/** Share of sampled pixels that must change for an in-place update to count. */
const MIN_CHANGE = 0.02;

const ACTION_VERBS =
  /^(continue|next|get started|start|sign ?up|sign ?in|log ?in|login|register|create|add|book|buy|checkout|pay|order|confirm|submit|save|send|share|join|accept|invite|subscribe|upgrade|redeem|delete|deactivate|cancel|archive|publish|upload|download|import|export|scan|record|take|play|watch|call|follow|like|rate|review|report|block|mute|leave|schedule|request|gift|transfer|donate|refund|verify|connect|link|enable|turn|switch|edit|update|filter|sort|search|select|move|copy|duplicate|mark|track|view|open|reset|claim|apply|done|ok|yes)\b/i;

declare global {
  interface Window {
    /** `flow:*` messages the runtime posted (see init script below). */
    __flow?: { depth?: number; sub?: string; type: string }[];
  }
}

interface Manifest {
  categories: {
    slug: string;
    subflows: {
      dir: string;
      poster: Override | null;
      slug: string;
      title: string;
    }[];
  }[];
}

type Point = [number, number];

interface Step {
  at?: Point;
  drag?: { from: Point; to: Point };
  key?: string;
  nth?: number;
  scroll?: number;
  tap?: string;
  tapAll?: string;
  tapAt?: Point;
  type?: string;
  wait?: number;
}

interface Override {
  /** Image URL used as screen 2 instead of a capture (after `steps`). */
  image?: string;
  /** Part of `image` to use, as [x, y, width, height] fractions (e.g. a mockup's screen). */
  imageCrop?: [number, number, number, number];
  single?: boolean;
  steps?: Step[];
  tap?: string;
}

interface SemanticNode {
  checked: string | null;
  height: number;
  label: string;
  role: string;
  width: number;
  x: number;
  y: number;
}

interface Candidate {
  height: number;
  label: string;
  width: number;
  x: number;
  y: number;
}

export interface FlowCard {
  screens: 1 | 2;
  /** Tapped point on screen 1, as 0–1 fractions of its width / height. */
  tap?: { label: string; x: number; y: number };
}

if (!existsSync(path.join(EMBED, "index.html"))) {
  throw new Error("build/embed missing — run `bun run build:embed` first.");
}

/** "Logging In" → ["log"], "Adding to Cart & Bag" → ["add", "cart", "bag"]. */
function titleStems(title: string): string[] {
  return title
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 3 && !["and", "the", "for"].includes(word))
    .map((word) => {
      let stem = word.replace(/ing$/, "");
      if (stem.length > 3 && stem.at(-1) === stem.at(-2)) {
        stem = stem.slice(0, -1);
      }
      return stem.length >= 3 ? stem : word;
    });
}

/** App chrome, not the flow's action: never worth a card's second screen. */
const CHROME =
  /^(back|close|menu|more|more options|search|settings|notifications?|navigate up|open navigation menu|dismiss)$/i;

function score(candidate: Candidate, stems: string[]): number {
  const label = candidate.label.toLowerCase();
  const words = label.split(/[^a-z]+/).filter(Boolean);
  let value = Math.min((candidate.width * candidate.height) / 2000, 20);
  if (stems.some((stem) => words.some((word) => word.startsWith(stem)))) {
    value += 200;
  }
  if (ACTION_VERBS.test(label)) {
    value += 100;
  }
  if (CHROME.test(label)) {
    value -= 200;
  }
  if (!label) {
    value -= 20;
  }
  if (label.replaceAll(/\s/g, "").length <= 2) {
    value -= 40;
  }
  if (candidate.y < PHONE.height * 0.12) {
    value -= 15;
  }
  if (candidate.y > PHONE.height * 0.88 && candidate.height < 60) {
    value -= 30;
  }
  return value;
}

async function candidates(page: Page): Promise<Candidate[]> {
  return await page.evaluate(
    ({ height, width }) =>
      [...document.querySelectorAll("flt-semantics[role=button]")].flatMap(
        (node) => {
          const rect = node.getBoundingClientRect();
          const visible =
            rect.width >= 16 &&
            rect.height >= 16 &&
            rect.x >= 0 &&
            rect.y >= 0 &&
            rect.x + rect.width <= width &&
            rect.y + rect.height <= height;
          return visible
            ? [
                {
                  label: (
                    node.getAttribute("aria-label") ??
                    node.textContent ??
                    ""
                  )
                    .replaceAll(/\s+/g, " ")
                    .trim(),
                  x: rect.x,
                  y: rect.y,
                  width: rect.width,
                  height: rect.height,
                },
              ]
            : [];
        }
      ),
    PHONE
  );
}

/** Share of sampled pixels that differ between two PNG screenshots. */
async function changed(composer: Page, a: Buffer, b: Buffer): Promise<number> {
  return await composer.evaluate(
    async ({ first, second }) => {
      const load = async (data: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 96;
        canvas.height = 206;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("2d canvas unavailable");
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const [pa, pb] = await Promise.all([load(first), load(second)]);
      let diff = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const delta =
          Math.abs(pa[i] - pb[i]) +
          Math.abs(pa[i + 1] - pb[i + 1]) +
          Math.abs(pa[i + 2] - pb[i + 2]);
        if (delta > 48) {
          diff++;
        }
      }
      return diff / (pa.length / 4);
    },
    { first: a.toString("base64"), second: b.toString("base64") }
  );
}

/** True when one colour covers almost the whole screenshot (an empty route). */
async function isBlank(composer: Page, png: Buffer): Promise<boolean> {
  return await composer.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 206;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2d canvas unavailable");
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const counts = new Map<number, number>();
    for (let i = 0; i < px.length; i += 4) {
      // Bucket to 16 levels per channel so anti-aliasing doesn't count.
      const bucket = (value: number) => Math.floor(value / 16);
      const key =
        bucket(px[i]) * 256 + bucket(px[i + 1]) * 16 + bucket(px[i + 2]);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Math.max(...counts.values()) / (px.length / 4) > 0.97;
  }, png.toString("base64"));
}

/** PNG → WebP via the browser: `width` px wide, optionally on a 16:9 poster. */
async function encode(
  composer: Page,
  png: Buffer,
  mode: "screen" | "poster",
  mime = "image/png",
  crop: [number, number, number, number] = [0, 0, 1, 1]
): Promise<Buffer> {
  const webp = await composer.evaluate(
    async ({ area, data, kind, phone, poster, type }) => {
      const img = new Image();
      img.src = `data:${type};base64,${data}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("2d canvas unavailable");
      }
      if (kind === "screen") {
        // Cover-fit, centred: screenshots match exactly; other images crop.
        canvas.width = phone.width;
        canvas.height = phone.height;
        const [cx, cy, cw, ch] = [
          area[0] * img.width,
          area[1] * img.height,
          area[2] * img.width,
          area[3] * img.height,
        ];
        const scale = Math.max(phone.width / cw, phone.height / ch);
        const w = cw * scale;
        const h = ch * scale;
        ctx.drawImage(
          img,
          cx,
          cy,
          cw,
          ch,
          (phone.width - w) / 2,
          (phone.height - h) / 2,
          w,
          h
        );
      } else {
        canvas.width = poster.width;
        canvas.height = poster.height;
        const h = poster.height * 0.88;
        const w = (img.width / img.height) * h;
        const x = (poster.width - w) / 2;
        const y = (poster.height - h) / 2;
        ctx.shadowColor = "rgba(0,0,0,0.18)";
        ctx.shadowBlur = 40;
        ctx.shadowOffsetY = 12;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 14);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.save();
        ctx.clip();
        ctx.drawImage(img, x, y, w, h);
        ctx.restore();
      }
      return canvas.toDataURL("image/webp", 0.85).split(",")[1];
    },
    {
      area: crop,
      data: png.toString("base64"),
      kind: mode,
      phone: PHONE,
      poster: POSTER,
      type: mime,
    }
  );
  return Buffer.from(webp, "base64");
}

// Serve build/embed at /runtime/ (its base href), like the Next.js site does.
const server = Bun.serve({
  port: 0,
  fetch(request) {
    const { pathname } = new URL(request.url);
    const rel = pathname.replace(/^\/runtime\/?/, "") || "index.html";
    const file = Bun.file(path.join(EMBED, rel));
    return file.size > 0
      ? new Response(file)
      : new Response("Not found", { status: 404 });
  },
});

// Drafts included: capture while building, the deploy decides what's shown.
Bun.spawnSync(["bun", "../../tools/sync.mts", "--quiet"], { cwd: RUNTIME });
const manifest = JSON.parse(readFileSync(MANIFEST, "utf-8")) as Manifest;
const overrides: Record<string, Override> = Object.fromEntries(
  manifest.categories.flatMap((c) =>
    c.subflows.map((s) => [`${c.slug}/${s.slug}`, s.poster ?? {}])
  )
);
const dirs: Record<string, string> = Object.fromEntries(
  manifest.categories.flatMap((c) =>
    c.subflows.map((s) => [`${c.slug}/${s.slug}`, s.dir])
  )
);
const args = process.argv.slice(2).filter((arg) => arg !== "--");
const explore = args.includes("--explore");
const filter = args.find((arg) => !arg.startsWith("--"));
const EXPLORE_DIR = path.join(RUNTIME, "build/explore");
const targets = manifest.categories
  .flatMap((c) =>
    c.subflows.map((s) => ({ slug: `${c.slug}/${s.slug}`, title: s.title }))
  )
  .filter(({ slug }) => !filter || slug.includes(filter));

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: PHONE, deviceScaleFactor: 2 });
const composer = await browser.newPage({ viewport: POSTER });
// The runtime posts to its parent; standalone, that is itself.
await page.addInitScript(() => {
  window.__flow = [];
  window.addEventListener("message", (event) => {
    if (typeof event.data?.type === "string") {
      window.__flow?.push(event.data);
    }
  });
});

const load = async (flow: string, sub: string) => {
  await page.goto(
    `http://localhost:${server.port}/runtime/index.html?flow=${flow}&sub=${sub}&safeTop=0&safeBottom=0&semantics=1`
  );
  await page.waitForFunction(
    () => window.__flow?.some((m) => m.type === "flow:ready"),
    null,
    { timeout: 60_000 }
  );
  await page.waitForTimeout(SETTLE_MS);
};

/** Every visible semantics node with a role (buttons, checkboxes, fields…). */
async function semanticNodes(): Promise<SemanticNode[]> {
  return await page.evaluate(
    ({ height, width }) =>
      [...document.querySelectorAll("flt-semantics")].flatMap((node) => {
        const role =
          node.getAttribute("role") ??
          (node.querySelector("input, textarea") ? "textbox" : "");
        const rect = node.getBoundingClientRect();
        const visible =
          rect.width >= 8 &&
          rect.height >= 8 &&
          rect.x >= 0 &&
          rect.y >= 0 &&
          rect.x + rect.width <= width + 1 &&
          rect.y + rect.height <= height + 1;
        if (!(role && role !== "group" && role !== "img" && visible)) {
          return [];
        }
        return [
          {
            role,
            checked: node.getAttribute("aria-checked"),
            label: (node.getAttribute("aria-label") ?? node.textContent ?? "")
              .replaceAll(/\s+/g, " ")
              .trim(),
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          },
        ];
      }),
    PHONE
  );
}

const matching = (nodes: SemanticNode[], label: string) => {
  const wanted = label.toLowerCase();
  const exact = nodes.filter((n) => n.label.toLowerCase() === wanted);
  return exact.length > 0
    ? exact
    : nodes.filter((n) => n.label.toLowerCase().includes(wanted));
};

const centre = (n: SemanticNode): Point => [
  n.x + n.width / 2,
  n.y + n.height / 2,
];
const toPx = ([x, y]: Point): Point => [x * PHONE.width, y * PHONE.height];

/** Runs scripted steps; returns the last tapped point (px) and label. */
async function runSteps(
  steps: Step[]
): Promise<{ label: string; point: Point } | undefined> {
  let last: { label: string; point: Point } | undefined;
  for (const step of steps) {
    if (step.tap !== undefined) {
      const node = matching(await semanticNodes(), step.tap)[step.nth ?? 0];
      if (!node) {
        throw new Error(`step tap: no element labelled "${step.tap}"`);
      }
      const point = centre(node);
      await page.mouse.click(...point);
      last = { label: node.label, point };
    } else if (step.tapAll !== undefined) {
      const nodes = matching(await semanticNodes(), step.tapAll);
      if (nodes.length === 0) {
        throw new Error(`step tapAll: no element labelled "${step.tapAll}"`);
      }
      for (const node of nodes) {
        await page.mouse.click(...centre(node));
        await page.waitForTimeout(350);
      }
      last = { label: step.tapAll, point: centre(nodes[0]) };
    } else if (step.tapAt) {
      const point = toPx(step.tapAt);
      await page.mouse.click(...point);
      last = { label: "", point };
    } else if (step.type !== undefined) {
      await page.keyboard.type(step.type, { delay: 40 });
    } else if (step.key) {
      await page.keyboard.press(step.key);
    } else if (step.scroll !== undefined) {
      await page.mouse.move(...toPx(step.at ?? [0.5, 0.5]));
      await page.mouse.wheel(0, step.scroll);
    } else if (step.drag) {
      const from = toPx(step.drag.from);
      const to = toPx(step.drag.to);
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.waitForTimeout(600);
      await page.mouse.move(...to, { steps: 20 });
      await page.waitForTimeout(200);
      await page.mouse.up();
      last = { label: "drag", point: from };
    } else if (step.wait !== undefined) {
      await page.waitForTimeout(step.wait);
    }
    await page.waitForTimeout(700);
  }
  return last;
}

if (explore) {
  mkdirSync(EXPLORE_DIR, { recursive: true });
  for (const { slug } of targets) {
    const [flow, sub] = slug.split("/");
    await load(flow, sub);
    await runSteps(overrides[slug]?.steps ?? []);
    const file = path.join(EXPLORE_DIR, `${flow}--${sub}.png`);
    await page.screenshot({ path: file });
    console.log(`== ${slug} (${path.relative(process.cwd(), file)})`);
    for (const n of await semanticNodes()) {
      const at = `${(n.x / PHONE.width + n.width / PHONE.width / 2).toFixed(2)},${(n.y / PHONE.height + n.height / PHONE.height / 2).toFixed(2)}`;
      console.log(
        `  ${n.role.padEnd(9)} [${at}]${n.checked === null ? "" : ` checked=${n.checked}`} ${JSON.stringify(n.label.slice(0, 60))}`
      );
    }
  }
  await browser.close();
  server.stop();
  process.exit(0);
}

const failures: string[] = [];
let pairs = 0;
for (const { slug, title } of targets) {
  const [flow, sub] = slug.split("/");
  const override = overrides[slug] ?? {};
  try {
    await load(flow, sub);
    const first = await page.screenshot({ type: "png" });
    let second: Buffer | null = null;
    let secondMime = "image/png";
    let tap: FlowCard["tap"];

    if (override.steps || override.image) {
      const last = await runSteps(override.steps ?? []);
      if (override.image) {
        const response = await fetch(override.image);
        if (!response.ok) {
          throw new Error(`image ${response.status}`);
        }
        second = Buffer.from(await response.arrayBuffer());
        secondMime = response.headers.get("content-type") ?? "image/jpeg";
      } else {
        await page.waitForTimeout(AFTER_TAP_MS);
        second = await page.screenshot({ type: "png" });
      }
      tap = last && {
        label: last.label,
        x: Number((last.point[0] / PHONE.width).toFixed(3)),
        y: Number((last.point[1] / PHONE.height).toFixed(3)),
      };
    } else if (!override.single) {
      const stems = titleStems(title);
      const found = await candidates(page);
      const ranked = found
        .filter((c) => !override.tap || c.label === override.tap)
        .map((c) => ({ c, s: score(c, stems) }))
        .filter(({ s }) => override.tap !== undefined || s > -100)
        .toSorted((a, b) => b.s - a.s)
        .slice(0, override.tap ? 1 : MAX_TRIES);

      for (const { c } of ranked) {
        const before = await page.evaluate(() => window.__flow?.length ?? 0);
        const x = c.x + c.width / 2;
        const y = c.y + c.height / 2;
        await page.mouse.click(x, y);
        await page.waitForTimeout(AFTER_TAP_MS);
        const routed = await page.evaluate(
          (n) =>
            window.__flow
              ?.slice(n)
              .some((m) => m.type === "flow:route" && (m.depth ?? 0) > 1) ??
            false,
          before
        );
        const shot = await page.screenshot({ type: "png" });
        const moved =
          routed || (await changed(composer, first, shot)) > MIN_CHANGE;
        if (moved && (await isBlank(composer, shot))) {
          // Led nowhere useful: start over from the first screen.
          await load(flow, sub);
          continue;
        }
        if (moved) {
          second = shot;
          tap = {
            label: c.label,
            x: Number((x / PHONE.width).toFixed(3)),
            y: Number((y / PHONE.height).toFixed(3)),
          };
          break;
        }
      }
    }

    const out = path.join(FLOWS, dirs[slug], "preview");
    mkdirSync(out, { recursive: true });
    writeFileSync(
      path.join(out, "poster.webp"),
      await encode(composer, first, "poster")
    );
    writeFileSync(
      path.join(out, "1.webp"),
      await encode(composer, first, "screen")
    );
    if (second) {
      writeFileSync(
        path.join(out, "2.webp"),
        await encode(composer, second, "screen", secondMime, override.imageCrop)
      );
      pairs++;
    } else {
      rmSync(path.join(out, "2.webp"), { force: true });
    }
    const card: FlowCard = second ? { screens: 2, tap } : { screens: 1 };
    writeFileSync(
      path.join(out, "card.json"),
      `${JSON.stringify(card, null, 2)}\n`
    );
    console.log(
      `✓ ${slug}${second ? ` → tapped "${tap?.label || "(unlabelled)"}"` : " (single screen)"}`
    );
  } catch (error) {
    failures.push(slug);
    console.error(`✗ ${slug}: ${(error as Error).message.split("\n")[0]}`);
  }
}

await browser.close();
// Copy the new images into the site.
Bun.spawnSync(["bun", "../../tools/sync.mts", "--quiet"], { cwd: RUNTIME });
server.stop();
console.log(
  `${targets.length - failures.length}/${targets.length} captured, ${pairs} with a second screen → lib/flows/<category>/<flow>/preview/`
);
if (failures.length > 0) {
  process.exit(1);
}
