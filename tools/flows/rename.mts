// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

/**
 * Renames a flow or moves it to another category, keeping its old URL working.
 *
 *   bun run flow:rename                                         # asks
 *   bun run flow:rename account-management/logging-in --name "Signing In" [--category "Onboarding"]
 *
 * Moves the folder, renames the flow class (<Name>Flow) in its Dart files,
 * updates the title in flow.yaml and adds the old URL to its `aliases`
 * (the site redirects it). To rename a category, edit `title` in its
 * category.yaml; to change its URL, rename its folder and run `bun run sync`.
 */
import { text } from "@clack/prompts";

import { answer, fail, flag, interactive, positionals } from "../lib/cli.mts";
import {
  classFromFolder,
  folderFromSlug,
  nameProblem,
  slugify,
} from "../lib/naming.mts";
import { FLOWS_DIR, rel } from "../lib/paths.mts";
import { pickFlow } from "./pick.mts";
import { scanFlows } from "./scan.mts";
import { syncFlows } from "./sync.mts";
import { categoryYaml } from "./template.mts";

const { category, flow } = await pickFlow(
  positionals()[0],
  "Which flow should be renamed?"
);

let title = flag("name");
if (!title && interactive()) {
  title = answer(
    await text({
      message: "New flow name",
      initialValue: flow.title,
      validate: (v) => nameProblem(v ?? ""),
    })
  ).trim();
}
title ||= flow.title;
const problem = nameProblem(title);
if (problem) {
  fail(`"${title}": ${problem}`);
}

const targetName = flag("category");
let target = category;
if (targetName) {
  const existing = scanFlows().categories.find(
    (c) =>
      c.title.toLowerCase() === targetName.toLowerCase() ||
      c.slug === slugify(targetName)
  );
  const folder = existing?.folder ?? folderFromSlug(slugify(targetName));
  if (!existing) {
    mkdirSync(path.join(FLOWS_DIR, folder), { recursive: true });
    writeFileSync(
      path.join(FLOWS_DIR, folder, "category.yaml"),
      categoryYaml(targetName, "")
    );
  }
  target = existing ?? {
    ...category,
    folder,
    slug: slugify(targetName),
    title: targetName,
    flows: [],
  };
}

const folder = folderFromSlug(slugify(title));
const destination = path.join(FLOWS_DIR, target.folder, folder);
if (destination === flow.dir && title === flow.title) {
  console.log("Nothing to change.");
  process.exit(0);
}
if (destination !== flow.dir && existsSync(destination)) {
  fail(`${rel(destination)} already exists.`);
}

// Class name follows the folder name.
const oldClass = classFromFolder(flow.folder);
const newClass = classFromFolder(folder);
const dartFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      return dartFiles(full);
    }
    return full.endsWith(".dart") ? [full] : [];
  });
// The class name and the flow's own path (shown on its starter screen).
const oldPath = `${rel(flow.dir)}/`;
const newPath = `${rel(destination)}/`;
for (const file of dartFiles(flow.dir)) {
  const source = readFileSync(file, "utf-8");
  const next = source
    .replaceAll(new RegExp(`\\b${oldClass}\\b`, "g"), newClass)
    .replaceAll(oldPath, newPath);
  if (next !== source) {
    writeFileSync(file, next);
  }
}

// Title and alias in flow.yaml.
const yamlFile = path.join(flow.dir, "flow.yaml");
let yaml = readFileSync(yamlFile, "utf-8").replace(
  /^title: .*$/m,
  `title: ${JSON.stringify(title)}`
);
const oldUrl = `${category.slug}/${flow.slug}`;
const newUrl = `${target.slug}/${slugify(title)}`;
if (oldUrl !== newUrl && !flow.aliases.includes(oldUrl)) {
  yaml = /^aliases:/m.test(yaml)
    ? yaml.replace(
        /^aliases:\s*\n/m,
        `aliases:\n  - ${JSON.stringify(oldUrl)}\n`
      )
    : `${yaml.trimEnd()}\n# Old URLs of this flow; the site redirects them here.\naliases:\n  - ${JSON.stringify(oldUrl)}\n`;
}
writeFileSync(yamlFile, yaml);

if (destination !== flow.dir) {
  renameSync(flow.dir, destination);
  // A category left with no flows goes too (as with flow:remove).
  const oldCategory = path.dirname(flow.dir);
  if (
    readdirSync(oldCategory).every(
      (name) => name === "category.yaml" || name.startsWith(".")
    )
  ) {
    rmSync(oldCategory, { recursive: true, force: true });
  }
}
syncFlows({ quiet: true });
console.log(
  `Renamed to "${title}" → ${rel(destination)}/ (/flows/${oldUrl} now redirects to /flows/${newUrl}).`
);
