// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Enforces the identity rule: the original template carries every studio
 * value, any other copy carries none (except the MIT copyright line).
 *
 *   bun run identity:check     # exit 1 on any problem (run by git hooks and CI)
 *   bun run identity:check --deploy   # also exit 1 if this copy can't be deployed yet
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { ROOT } from "../lib/paths.mts";
import { plannedWrites } from "./apply.mts";
import {
  configProblems,
  readConfig,
  renderConfig,
  resolveIdentity,
} from "./config.mts";
import { studioMark, TEMPLATE_COPYRIGHT, TEMPLATE_OWNER } from "./studio.mts";

/** Files allowed to name the studio: the studio definition itself. */
const EXEMPT_FILES = new Set(["tools/identity/studio.mts"]);
/** Lines allowed to name the studio anywhere: the MIT copyright and template owner. */
const EXEMPT_LINE = new RegExp(
  `${TEMPLATE_COPYRIGHT.replaceAll(/[()]/g, "\\$&")}|^template_owner: ${TEMPLATE_OWNER}$`
);

function trackedFiles(): string[] {
  const result = Bun.spawnSync(
    ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: ROOT }
  );
  return result.stdout.toString().split("\0").filter(Boolean);
}

function studioMarks(owner: string): string[] {
  const mark = studioMark(owner);
  const hits: string[] = [];
  for (const file of trackedFiles()) {
    if (EXEMPT_FILES.has(file)) {
      continue;
    }
    let text: string;
    try {
      const buffer = readFileSync(path.join(ROOT, file));
      if (buffer.includes(0)) {
        continue;
      }
      text = buffer.toString("utf-8");
    } catch {
      continue;
    }
    if (!mark.test(text)) {
      continue;
    }
    for (const [i, line] of text.split("\n").entries()) {
      if (mark.test(line) && !EXEMPT_LINE.test(line.trim())) {
        hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
      }
    }
  }
  return hits;
}

export function checkIdentity(options: { deploy?: boolean } = {}): string[] {
  const errors: string[] = [];
  const current = readConfig();
  const resolved = resolveIdentity(current);

  if (resolved.wiped.length) {
    errors.push(
      `site.config.yaml still has the template owner's details (${resolved.wiped.join(", ")}). This copy belongs to someone else: run \`bun run setup\`.`
    );
  }
  errors.push(
    ...configProblems(resolved.config).map((p) => `site.config.yaml: ${p}`)
  );

  const file = readFileSync(path.join(ROOT, "site.config.yaml"), "utf-8");
  if (!resolved.wiped.length && file !== renderConfig(resolved.config)) {
    errors.push(
      "site.config.yaml is not in its standard layout. Run `bun run identity:apply`."
    );
  }
  const stale = [...plannedWrites(resolved).keys()];
  if (stale.length) {
    errors.push(
      `These files don't match site.config.yaml: ${stale.join(", ")}. Run \`bun run identity:apply\`.`
    );
  }

  if (resolved.mode === "own") {
    const marks = studioMarks(resolved.remote?.owner ?? "");
    if (marks.length) {
      errors.push(
        `The template owner's details are still in ${marks.length} place(s). Replace them with your own (\`bun run setup\` handles the generated ones):\n      ${marks.slice(0, 20).join("\n      ")}${marks.length > 20 ? "\n      …" : ""}`
      );
    }
  }

  if (options.deploy && resolved.mode === "studio-unverified") {
    errors.push(
      "No GitHub remote: can't tell whose site this is. Add `origin` and run `bun run setup`."
    );
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkIdentity({ deploy: process.argv.includes("--deploy") });
  const mode = resolveIdentity().mode;
  if (errors.length) {
    console.error(`Identity check failed:\n  - ${errors.join("\n  - ")}`);
    process.exit(1);
  }
  if (mode === "studio-unverified") {
    console.warn(
      "Identity OK, but there is no GitHub remote yet to confirm the owner."
    );
  } else {
    console.log(
      `Identity OK (${mode === "studio" ? "original template" : "own copy"}).`
    );
  }
}
