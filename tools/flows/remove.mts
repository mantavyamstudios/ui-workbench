// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { readdirSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Deletes a flow (its whole folder, gallery images included) and syncs.
 *
 *   bun run flow:remove                              # pick from a list
 *   bun run flow:remove account-management/logging-in [--yes]
 *
 * A category left with no flows is deleted too.
 */
import { confirm } from "@clack/prompts";

import { answer, interactive, positionals } from "../lib/cli.mts";
import { rel } from "../lib/paths.mts";
import { pickFlow } from "./pick.mts";
import { syncFlows } from "./sync.mts";

const { category, flow } = await pickFlow(
  positionals()[0],
  "Which flow should be deleted?"
);
if (interactive()) {
  const ok = answer(
    await confirm({
      message: `Delete "${flow.title}" and everything in ${rel(flow.dir)}/? This can't be undone (except through git).`,
      initialValue: false,
    })
  );
  if (!ok) {
    console.log("Nothing was deleted.");
    process.exit(0);
  }
}
rmSync(flow.dir, { recursive: true, force: true });
const categoryDir = path.dirname(flow.dir);
const left = readdirSync(categoryDir).filter(
  (name) => name !== "category.yaml" && !name.startsWith(".")
);
if (left.length === 0) {
  rmSync(categoryDir, { recursive: true, force: true });
}
syncFlows({ quiet: true });
console.log(
  `Deleted "${flow.title}"${left.length === 0 ? ` and the empty category "${category.title}"` : ""}.`
);
