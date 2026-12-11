// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { select } from "@clack/prompts";

import { answer, fail, interactive } from "../lib/cli.mts";
import { scanFlows } from "./scan.mts";
import type { ScannedCategory, ScannedFlow } from "./scan.mts";

/** Finds `<category>/<flow>` (slugs or folder names), or asks when not given. */
export async function pickFlow(
  given: string | undefined,
  message: string
): Promise<{ category: ScannedCategory; flow: ScannedFlow }> {
  const { categories } = scanFlows();
  const all = categories.flatMap((category) =>
    category.flows.map((flow) => ({ category, flow }))
  );
  if (all.length === 0) {
    fail("There are no flows yet. Create one with `bun run flow:new`.");
  }
  if (given) {
    const [cat, name] = given.replaceAll("_", "-").split("/");
    const hit = all.find(
      (x) => x.category.slug === cat && x.flow.slug === name
    );
    return (
      hit ??
      fail(
        `No flow "${given}". Flows: ${all.map((x) => `${x.category.slug}/${x.flow.slug}`).join(", ")}`
      )
    );
  }
  if (!interactive()) {
    fail(
      "Name the flow as <category>/<flow>, e.g. account-management/logging-in."
    );
  }
  const key = answer(
    await select({
      message,
      options: all.map((x) => ({
        value: `${x.category.slug}/${x.flow.slug}`,
        label: `${x.category.title} › ${x.flow.title}`,
        hint: x.flow.draft ? "draft" : undefined,
      })),
    })
  );
  return (
    all.find((x) => `${x.category.slug}/${x.flow.slug}` === key) ??
    fail(`No flow "${key}".`)
  );
}
