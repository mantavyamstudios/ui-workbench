// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * The Flutter web embed the site loads: build it, copy it into the site, and
 * remember what it was built from.
 *
 *   bun run build:embed               # always build
 *   bun tools/embed.mts --if-stale    # build only if the Flutter sources changed
 *
 * The fingerprint covers apps/runtime/lib (except gallery images), pubspec
 * files and web/. It is stored in apps/www/public/runtime/.fingerprint, so a
 * build left over from another session is never served for new flows.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { syncFlows } from "./flows/sync.mts";
import { RUNTIME, WWW } from "./lib/paths.mts";

const OUT = path.join(WWW, "public/runtime");
const STAMP = path.join(OUT, ".fingerprint");
const INPUTS = ["lib", "web", "pubspec.yaml", "pubspec.lock"];

function files(entry: string): string[] {
  if (!existsSync(entry)) {
    return [];
  }
  if (!statSync(entry).isDirectory()) {
    return [entry];
  }
  return readdirSync(entry)
    .filter((name) => !name.startsWith(".") && name !== "preview")
    .toSorted()
    .flatMap((name) => files(path.join(entry, name)));
}

export function fingerprint(): string {
  const hash = createHash("sha256");
  for (const file of INPUTS.flatMap((input) =>
    files(path.join(RUNTIME, input))
  )) {
    hash.update(path.relative(RUNTIME, file));
    hash.update(readFileSync(file));
  }
  return hash.digest("hex");
}

export function isStale(): boolean {
  return (
    !(existsSync(path.join(OUT, "index.html")) && existsSync(STAMP)) ||
    readFileSync(STAMP, "utf-8") !== fingerprint()
  );
}

/** Builds and copies the embed; returns stderr on failure. */
export async function buildEmbed(): Promise<{ ok: boolean; errors: string }> {
  syncFlows({ quiet: true });
  const print = fingerprint();
  const build = Bun.spawn(
    [
      "flutter",
      "build",
      "web",
      "--release",
      "-t",
      "lib/main_embed.dart",
      "--base-href=/runtime/",
      "-o",
      "build/embed",
    ],
    { cwd: RUNTIME, stdout: "ignore", stderr: "pipe" }
  );
  const errors = await new Response(build.stderr).text();
  if ((await build.exited) !== 0) {
    return { ok: false, errors };
  }
  const copy = Bun.spawn(["bun", "run", "sync:embed"], {
    cwd: RUNTIME,
    stdout: "ignore",
    stderr: "inherit",
  });
  if ((await copy.exited) !== 0) {
    return {
      ok: false,
      errors: "copying build/embed into apps/www/public/runtime failed",
    };
  }
  writeFileSync(STAMP, print);
  return { ok: true, errors: "" };
}

if (import.meta.main) {
  if (process.argv.includes("--if-stale") && !isStale()) {
    console.log("Flutter embed is up to date.");
    process.exit(0);
  }
  console.log("Building the Flutter embed (about 30 s)…");
  const started = Date.now();
  const result = await buildEmbed();
  if (!result.ok) {
    console.error(
      `Flutter embed build failed:\n${result.errors.trim().split("\n").slice(-30).join("\n")}`
    );
    process.exit(1);
  }
  console.log(
    `Flutter embed built in ${Math.round((Date.now() - started) / 1000)} s → apps/www/public/runtime`
  );
}
