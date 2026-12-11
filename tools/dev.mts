// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * `bun run dev`: the site at http://localhost:3000, kept in step with the flows.
 *
 * - Syncs flows and identity, builds the Flutter embed if there is none yet,
 *   then starts the Next.js dev server.
 * - Watches apps/runtime/lib and site.config.yaml:
 *     flow.yaml, category.yaml, folders, preview images → sync (instant)
 *     Dart files and assets                              → embed rebuild (~30 s)
 *   Reload the flow page after "Embed rebuilt".
 *
 * For fast work on screens, use `flutter run` in apps/runtime (hot reload).
 */
import { existsSync, watch } from "node:fs";
import path from "node:path";

import { syncFlows } from "./flows/sync.mts";
import { applyIdentity } from "./identity/apply.mts";
import { ROOT, RUNTIME, RUNTIME_LIB, SITE_CONFIG, WWW } from "./lib/paths.mts";

const EMBED = path.join(WWW, "public/runtime/index.html");
const children: ReturnType<typeof Bun.spawn>[] = [];

function sync(): boolean {
  try {
    applyIdentity({ quiet: true });
    syncFlows({ quiet: true });
    return true;
  } catch (error) {
    console.error(`[dev] sync failed: ${(error as Error).message}`);
    return false;
  }
}

/** Runs the sync in a child process: problems print and exit there, not here. */
async function syncSafely(): Promise<boolean> {
  const child = Bun.spawn(["bun", "tools/sync.mts", "--quiet"], {
    cwd: ROOT,
    stdout: "inherit",
    stderr: "inherit",
  });
  return (await child.exited) === 0;
}

let building = false;
let again = false;
async function buildEmbed(reason: string) {
  if (building) {
    again = true;
    return;
  }
  building = true;
  console.log(`[dev] ${reason}: rebuilding the Flutter embed…`);
  const started = Date.now();
  const build = Bun.spawn(["bun", "run", "build:embed"], {
    cwd: RUNTIME,
    stdout: "ignore",
    stderr: "pipe",
  });
  const code = await build.exited;
  if (code === 0) {
    const copy = Bun.spawn(["bun", "run", "sync:embed"], {
      cwd: RUNTIME,
      stdout: "ignore",
      stderr: "inherit",
    });
    await copy.exited;
    console.log(
      `[dev] Embed rebuilt in ${Math.round((Date.now() - started) / 1000)} s. Reload the flow page.`
    );
  } else {
    const errors = await new Response(build.stderr).text();
    console.error(
      `[dev] Embed build failed (the site keeps the last good build):\n${errors.trim().split("\n").slice(-20).join("\n")}`
    );
  }
  building = false;
  if (again) {
    again = false;
    buildEmbed("more changes").catch(console.error);
  }
}

function debounce(fn: () => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

if (!sync()) {
  process.exit(1);
}
if (!existsSync(EMBED)) {
  console.log("[dev] No Flutter embed yet: building it once (about 30 s)…");
  await buildEmbed("first run");
}

children.push(
  Bun.spawn(["bun", "run", "dev"], {
    cwd: WWW,
    stdout: "inherit",
    stderr: "inherit",
    stdin: "inherit",
  })
);

const resync = debounce(() => {
  syncSafely().catch(console.error);
}, 300);
const rebuild = debounce(() => {
  buildEmbed("Dart changed").catch(console.error);
}, 1500);

watch(RUNTIME_LIB, { recursive: true }, (_event, file) => {
  if (!file || file.endsWith(".g.dart")) {
    return;
  }
  if (
    file.endsWith(".yaml") ||
    file.includes(`${path.sep}preview${path.sep}`) ||
    !path.extname(file)
  ) {
    resync();
  }
  if (file.endsWith(".dart") || file.includes(`${path.sep}assets${path.sep}`)) {
    resync();
    rebuild();
  }
});
watch(SITE_CONFIG, () => resync());

const stop = () => {
  for (const child of children) {
    child.kill();
  }
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
