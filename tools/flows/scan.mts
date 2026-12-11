// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Reads `apps/runtime/lib/flows/` and returns every category and flow, or the
 * list of problems that stop it from being read. Nothing here writes files.
 *
 *   lib/flows/<category>/category.yaml        title, blurb?, order?
 *   lib/flows/<category>/<flow>/flow.yaml     title, description, draft?, order?,
 *                                             reference?, notes?, aliases?, poster?
 *   lib/flows/<category>/<flow>/flow.dart     class <Name>Flow, the first screen
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { classFromFolder, FOLDER_RE, slugFromFolder } from "../lib/naming.mts";
import { DART_PACKAGE, FLOWS_DIR, RUNTIME_LIB, rel } from "../lib/paths.mts";

export interface FlowReference {
  app?: string;
  source?: string;
  url: string;
}

export interface ScannedFlow {
  /** Old `<category>/<flow>` slugs that should redirect here. */
  aliases: string[];
  /** `assets/` and every folder below it, relative to apps/runtime. */
  assetDirs: string[];
  categoryFolder: string;
  className: string;
  /** Absolute path of the flow folder. */
  dir: string;
  deviceApis: string[];
  description: string;
  draft: boolean;
  /** Number of Dart files. */
  files: number;
  folder: string;
  /** Files outside the flow folder that it imports, relative to `lib/`. */
  localDeps: string[];
  notes: string;
  order: number;
  packages: string[];
  /** Overrides for `bun run posters` (see apps/runtime/tool/capture-posters.mts). */
  poster?: Record<string, unknown>;
  reference?: FlowReference;
  slug: string;
  title: string;
}

export interface ScannedCategory {
  blurb: string;
  flows: ScannedFlow[];
  folder: string;
  order: number;
  slug: string;
  title: string;
}

export interface ScanResult {
  categories: ScannedCategory[];
  problems: string[];
}

/** Package imports that need a device capability (shown on the flow page). */
const DEVICE_APIS: Record<string, string> = {
  camera: "camera",
  mobile_scanner: "camera",
  image_picker: "photos",
  record: "microphone",
  speech_to_text: "microphone",
  google_maps_flutter: "maps",
  location: "location",
  geolocator: "location",
};
const IGNORED_PACKAGES = new Set([
  "flutter",
  "flutter_test",
  "flutter_web_plugins",
  "material_ui",
  "cupertino_ui",
  DART_PACKAGE,
]);
const IMPORT_RE = /^\s*(?:import|export|part)\s+['"]([^'"]+)['"]/gm;

const isDir = (p: string) => existsSync(p) && statSync(p).isDirectory();

function readYaml(file: string, problems: string[]): Record<string, unknown> {
  try {
    const data = Bun.YAML.parse(readFileSync(file, "utf-8"));
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
    problems.push(`${rel(file)}: expected "key: value" lines`);
  } catch (error) {
    problems.push(`${rel(file)}: not valid YAML (${(error as Error).message})`);
  }
  return {};
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parses raw YAML values at the I/O boundary
function str(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number") {
    return String(value);
  }
  return "";
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parses raw YAML values at the I/O boundary
function orderOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 1000;
}

function walk(dir: string, keep: (file: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      return walk(full, keep);
    }
    return keep(full) ? [full] : [];
  });
}

function subdirs(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => !name.startsWith(".") && isDir(path.join(dir, name)))
    .toSorted();
}

/** Resolves a Dart import to an absolute path inside lib/, or null for other packages. */
function resolveImport(uri: string, fromFile: string): string | null {
  if (uri.startsWith(`package:${DART_PACKAGE}/`)) {
    return path.join(RUNTIME_LIB, uri.slice(`package:${DART_PACKAGE}/`.length));
  }
  if (uri.startsWith("package:") || uri.startsWith("dart:")) {
    return null;
  }
  return path.resolve(path.dirname(fromFile), uri);
}

function scanImports(flowDir: string, problems: string[]) {
  const files = walk(flowDir, (f) => f.endsWith(".dart"));
  const packages = new Set<string>();
  const localDeps = new Set<string>();
  for (const file of files) {
    for (const [, uri] of readFileSync(file, "utf-8").matchAll(IMPORT_RE)) {
      if (uri.startsWith("package:")) {
        const pkg = uri.slice("package:".length).split("/")[0];
        if (!IGNORED_PACKAGES.has(pkg)) {
          packages.add(pkg);
        }
      }
      const target = resolveImport(uri, file);
      if (!target || target.startsWith(`${flowDir}/`)) {
        continue;
      }
      if (target.startsWith(`${FLOWS_DIR}/`)) {
        problems.push(
          `${rel(file)}: imports ${rel(target)} from another flow. Each flow is self-contained: copy what you need into this flow's folder.`
        );
        continue;
      }
      localDeps.add(path.relative(RUNTIME_LIB, target));
    }
  }
  const sorted = [...packages].toSorted();
  return {
    files: files.length,
    packages: sorted,
    localDeps: [...localDeps].toSorted(),
    deviceApis: [
      ...new Set(sorted.flatMap((p) => DEVICE_APIS[p] ?? [])),
    ].toSorted(),
  };
}

function assetDirsOf(flowDir: string): string[] {
  const assets = path.join(flowDir, "assets");
  if (!isDir(assets)) {
    return [];
  }
  const dirs = [assets];
  const visit = (dir: string) => {
    for (const name of subdirs(dir)) {
      dirs.push(path.join(dir, name));
      visit(path.join(dir, name));
    }
  };
  visit(assets);
  // Flutter rejects asset folders with no files, so only list ones that hold files.
  return dirs.flatMap((dir) =>
    readdirSync(dir).some(
      (name) => !name.startsWith(".") && !isDir(path.join(dir, name))
    )
      ? [`${path.relative(path.join(RUNTIME_LIB, ".."), dir)}/`]
      : []
  );
}

function referenceOf(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- parses raw YAML values at the I/O boundary
  value: unknown,
  file: string,
  problems: string[]
): FlowReference | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value === "string") {
    return { url: value.trim() };
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    const ref = value as Record<string, unknown>;
    const url = str(ref.url);
    if (!url) {
      problems.push(`${rel(file)}: reference needs a url`);
      return undefined;
    }
    const reference: FlowReference = { url };
    if (str(ref.source)) {
      reference.source = str(ref.source);
    }
    if (str(ref.app)) {
      reference.app = str(ref.app);
    }
    return reference;
  }
  problems.push(
    `${rel(file)}: reference must be a link or { url, source, app }`
  );
  return undefined;
}

function scanFlow(
  categoryFolder: string,
  folder: string,
  problems: string[]
): ScannedFlow | null {
  const dir = path.join(FLOWS_DIR, categoryFolder, folder);
  const where = rel(dir);
  if (!FOLDER_RE.test(folder)) {
    problems.push(
      `${where}: folder names are lowercase words joined by "_" (e.g. logging_in). Rename the folder, then run \`bun run sync\`.`
    );
    return null;
  }
  const yamlFile = path.join(dir, "flow.yaml");
  if (!existsSync(yamlFile)) {
    problems.push(`${where}: missing flow.yaml (title and description)`);
    return null;
  }
  const yaml = readYaml(yamlFile, problems);
  const title = str(yaml.title);
  const description = str(yaml.description);
  if (!title) {
    problems.push(`${rel(yamlFile)}: title is required`);
  }
  if (!description) {
    problems.push(
      `${rel(yamlFile)}: description is required (one sentence about what the flow does)`
    );
  }

  const className = classFromFolder(folder);
  const entry = path.join(dir, "flow.dart");
  if (existsSync(entry)) {
    const source = readFileSync(entry, "utf-8");
    if (!new RegExp(`\\bclass\\s+${className}\\b`).test(source)) {
      problems.push(
        `${rel(entry)}: must define \`class ${className}\` (the flow's first screen)`
      );
    }
  } else {
    problems.push(`${where}: missing flow.dart with \`class ${className}\``);
  }

  const aliases = Array.isArray(yaml.aliases)
    ? yaml.aliases.map(str).filter(Boolean)
    : [];
  const poster =
    yaml.poster &&
    typeof yaml.poster === "object" &&
    !Array.isArray(yaml.poster)
      ? (yaml.poster as Record<string, unknown>)
      : undefined;

  return {
    slug: slugFromFolder(folder),
    folder,
    categoryFolder,
    dir,
    title,
    description,
    draft: yaml.draft === true,
    order: orderOf(yaml.order),
    notes: str(yaml.notes),
    reference: referenceOf(yaml.reference, yamlFile, problems),
    aliases,
    poster,
    className,
    assetDirs: assetDirsOf(dir),
    ...scanImports(dir, problems),
  };
}

export function scanFlows(): ScanResult {
  const problems: string[] = [];
  const categories: ScannedCategory[] = [];
  if (!isDir(FLOWS_DIR)) {
    return { categories, problems };
  }

  for (const folder of subdirs(FLOWS_DIR)) {
    const dir = path.join(FLOWS_DIR, folder);
    if (!FOLDER_RE.test(folder)) {
      problems.push(
        `${rel(dir)}: folder names are lowercase words joined by "_" (e.g. account_management)`
      );
      continue;
    }
    const yamlFile = path.join(dir, "category.yaml");
    const yaml = existsSync(yamlFile) ? readYaml(yamlFile, problems) : {};
    if (!existsSync(yamlFile)) {
      problems.push(`${rel(dir)}: missing category.yaml (title)`);
    }
    const title = str(yaml.title);
    if (existsSync(yamlFile) && !title) {
      problems.push(`${rel(yamlFile)}: title is required`);
    }
    const flows = subdirs(dir)
      .map((flowFolder) => scanFlow(folder, flowFolder, problems))
      .filter((flow): flow is ScannedFlow => flow !== null)
      .toSorted((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    categories.push({
      slug: slugFromFolder(folder),
      folder,
      title,
      blurb: str(yaml.blurb),
      order: orderOf(yaml.order),
      flows,
    });
  }

  categories.sort(
    (a, b) => a.order - b.order || a.title.localeCompare(b.title)
  );
  return { categories, problems };
}

/** Prints problems and exits 1 when there are any. */
export function assertNoProblems(result: ScanResult): void {
  if (result.problems.length === 0) {
    return;
  }
  console.error(
    `\nFlows have ${result.problems.length} problem(s):\n  - ${result.problems.join("\n  - ")}\n`
  );
  process.exit(1);
}
