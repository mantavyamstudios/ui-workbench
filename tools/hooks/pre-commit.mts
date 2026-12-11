// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Commit hook (lefthook.yml): sync generated files, stage the committed ones
 * that changed, then refuse the commit if flows or identity have problems.
 */
import { IDENTITY_FILES } from "../identity/apply.mts";
import { ROOT } from "../lib/paths.mts";

const run = (cmd: string[]) =>
  Bun.spawnSync(cmd, { cwd: ROOT, stdout: "inherit", stderr: "inherit" })
    .exitCode;

if (run(["bun", "tools/sync.mts", "--quiet"]) !== 0) {
  process.exit(1);
}
// Sync may rewrite committed files (pubspec asset list, identity files):
// stage those so the commit matches what the checks see.
const changed = Bun.spawnSync(
  [
    "git",
    "diff",
    "--name-only",
    "--",
    "apps/runtime/pubspec.yaml",
    ...IDENTITY_FILES,
  ],
  { cwd: ROOT }
)
  .stdout.toString()
  .split("\n")
  .filter(Boolean);
if (changed.length) {
  run(["git", "add", "--", ...changed]);
  console.log(`Staged files updated by sync: ${changed.join(", ")}`);
}
for (const check of [
  ["bun", "tools/flows/sync.mts", "--check"],
  ["bun", "tools/identity/check.mts"],
]) {
  if (run(check) !== 0) {
    process.exit(1);
  }
}
