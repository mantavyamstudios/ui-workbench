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
 *   On start, the embed is rebuilt if the Flutter sources changed since it
 *   was last built (tools/embed.mts keeps a fingerprint).
 *   Reload the flow page after "Embed rebuilt".
 *
 * For fast work on screens, use `flutter run` in apps/runtime (hot reload).
 */
import { existsSync, watch } from "node:fs";
import path from "node:path";

import { buildEmbed, isStale } from "./embed.mts";
import { syncFlows } from "./flows/sync.mts";
import { applyIdentity } from "./identity/apply.mts";
import { ROOT, RUNTIME_LIB, SITE_CONFIG, WWW } from "./lib/paths.mts";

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
async function rebuildEmbed(reason: string) {
  if (building) {
    again = true;
    return;
  }
  building = true;
  console.log(`[dev] ${reason}: rebuilding the Flutter embed…`);
  const started = Date.now();
  const result = await buildEmbed();
  if (result.ok) {
    console.log(
      `[dev] Embed rebuilt in ${Math.round((Date.now() - started) / 1000)} s. Reload the flow page.`
    );
  } else {
    console.error(
      `[dev] Embed build failed (the site keeps the last good build):\n${result.errors.trim().split("\n").slice(-20).join("\n")}`
    );
  }
  building = false;
  if (again) {
    again = false;
    rebuildEmbed("more changes").catch(console.error);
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
// A build from an earlier session may predate flows added since: rebuild it
// whenever the Flutter sources differ from what it was built from.
if (isStale()) {
  await rebuildEmbed(
    existsSync(EMBED)
      ? "Flutter sources changed since the last embed build"
      : "No Flutter embed yet"
  );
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
  rebuildEmbed("Dart changed").catch(console.error);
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
