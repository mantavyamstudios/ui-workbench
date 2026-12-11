// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * `bun run ref:check <source>`: tests a reference source against the live
 * site and prints what it found, or the step that broke.
 */
import { positionals } from "../lib/cli.mts";
import { loadReferenceSources } from "./index.mts";

const sources = await loadReferenceSources();
const id = positionals()[0];
const targets = id ? sources.filter((s) => s.id === id) : sources;
if (targets.length === 0) {
  console.error(
    id
      ? `No reference source "${id}". Installed: ${sources.map((s) => s.id).join(", ") || "none"}.`
      : "No reference sources are installed."
  );
  process.exit(1);
}
let failed = false;
for (const source of targets) {
  if (!source.selfCheck) {
    console.log(`${source.id}: no self-check.`);
    continue;
  }
  try {
    console.log(`✓ ${source.id}: ${await source.selfCheck()}`);
  } catch (error) {
    failed = true;
    console.error(`✗ ${source.id}: ${(error as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
