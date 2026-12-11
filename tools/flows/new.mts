// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Creates a flow and syncs it into the app and the site.
 *
 *   bun run flow:new                 # asks for everything
 *   bun run flow:new --category "Account Management" --name "Logging In" \
 *     --description "Sign in with email and password." [--reference <url>] [--yes]
 *
 * Creates apps/runtime/lib/flows/<category>/<flow>/ with flow.yaml, flow.dart
 * and screens/details_screen.dart (plus category.yaml for a new category).
 */
import { intro, log, note, outro, select, spinner, text } from "@clack/prompts";

import { answer, fail, flag, interactive } from "../lib/cli.mts";
import { folderFromSlug, nameProblem, slugify } from "../lib/naming.mts";
import { FLOWS_DIR, rel } from "../lib/paths.mts";
import { fetchDescription, tidyDescription } from "../references/describe.mts";
import { loadReferenceSources } from "../references/index.mts";
import type { ReferencePick } from "../references/types.mts";
import { scanFlows } from "./scan.mts";
import type { FlowReference } from "./scan.mts";
import { syncFlows } from "./sync.mts";
import {
  categoryYaml,
  detailsScreenDart,
  flowDart,
  flowYaml,
} from "./template.mts";

const required = (label: string) => (value: string | undefined) =>
  value?.trim() ? undefined : `${label} is required.`;

async function chooseReference(): Promise<ReferencePick | null> {
  const given = flag("reference");
  if (given) {
    return {
      url: given,
      source: flag("source") ?? sourceFromUrl(given),
      app: flag("app"),
      description: flag("description")
        ? undefined
        : await fetchDescription(given),
    };
  }
  if (!interactive()) {
    return null;
  }
  const sources = await loadReferenceSources();
  const choice = answer(
    await select({
      message: "Where is the design you're building from?",
      options: [
        ...sources.map((s) => ({ value: s.id, label: s.label, hint: s.hint })),
        {
          value: "link",
          label: "Paste a link",
          hint: "Pinterest, Behance, Dribbble, any page",
        },
        { value: "none", label: "No reference", hint: "your own idea" },
      ],
    })
  );
  if (choice === "none") {
    return null;
  }
  const source = sources.find((s) => s.id === choice);
  if (source) {
    const picked = await source.pick();
    if (picked) {
      return { ...picked, description: tidyDescription(picked.description) };
    }
    log.warn(`${source.label} didn't return a design. Paste its link instead.`);
  }
  const url = answer(
    await text({
      message: "Link to the design",
      placeholder: "https://…",
      validate: (v) =>
        /^https?:\/\/\S+$/.test(v?.trim() ?? "")
          ? undefined
          : "Paste a full link starting with https://",
    })
  ).trim();
  const spin = spinner();
  spin.start("Reading the page's description");
  const description = await fetchDescription(url);
  spin.stop(
    description
      ? "Found a description on the page."
      : "The page has no readable description: you'll type one."
  );
  return { url, source: sourceFromUrl(url), description };
}

/** `https://www.behance.net/…` → `Behance`. */
function sourceFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const site = host.split(".").at(-2) ?? host;
    return site.charAt(0).toUpperCase() + site.slice(1);
  } catch {
    return "";
  }
}

async function chooseCategory(
  suggested?: string,
  source?: string
): Promise<{ folder: string; title: string; blurb?: string }> {
  const existing = scanFlows().categories;
  const byName = (name: string) =>
    existing.find(
      (c) =>
        c.title.toLowerCase() === name.toLowerCase() ||
        c.folder === folderFromSlug(slugify(name))
    );

  const given = flag("category");
  if (given) {
    const match = byName(given);
    if (match) {
      return { folder: match.folder, title: match.title };
    }
    const problem = nameProblem(given);
    if (problem) {
      fail(`Category "${given}": ${problem}`);
    }
    return {
      folder: folderFromSlug(slugify(given)),
      title: given,
      blurb: flag("blurb") ?? "",
    };
  }
  if (!interactive()) {
    fail('Pass --category "<name>" (an existing category or a new one).');
  }

  // Step 1: the reference's own category (e.g. Mobbin's, from this run's
  // live read) is offered and selected, next to "Choose an existing
  // category" and "Add a new category". Step 2 lists existing categories
  // only when asked for, ending with "Add a new category" again.
  const suggestion = suggested ? byName(suggested) : undefined;
  const from = source ? `from ${source}` : "from your reference";
  const others = existing.filter((c) => c !== suggestion);
  let title = "";
  let choice = existing.length > 0 || suggested ? "" : "__new";
  if (!choice) {
    choice = answer(
      await select({
        message: "Category",
        initialValue: suggested ? "__suggested" : "__existing",
        options: [
          ...(suggested
            ? [
                {
                  value: "__suggested",
                  label: suggestion?.title ?? suggested,
                  hint: suggestion ? `existing · ${from}` : `new · ${from}`,
                },
              ]
            : []),
          ...(others.length > 0
            ? [
                {
                  value: "__existing",
                  label: "Choose an existing category…",
                  hint: `${others.length} in this project`,
                },
              ]
            : []),
          { value: "__new", label: "Add a new category…" },
        ],
      })
    );
  }
  if (choice === "__suggested" && suggestion) {
    return { folder: suggestion.folder, title: suggestion.title };
  }
  if (choice === "__suggested" && suggested && !nameProblem(suggested)) {
    title = suggested;
  }
  if (choice === "__existing") {
    const picked = answer(
      await select({
        message: "Existing category",
        maxItems: 12,
        options: [
          ...others.map((c) => ({
            value: c.folder,
            label: c.title,
            hint: `${c.flows.length} flow(s)`,
          })),
          { value: "__new", label: "Add a new category…" },
        ],
      })
    );
    const match = existing.find((c) => c.folder === picked);
    if (match) {
      return { folder: match.folder, title: match.title };
    }
  }
  if (!title) {
    title = answer(
      await text({
        message: existing.length
          ? "New category name"
          : "Category name (your first one)",
        placeholder: "Account Management",
        initialValue:
          existing.length > 0 || suggestion ? "" : (suggested ?? ""),
        validate: (v) => {
          const value = v?.trim() ?? "";
          if (!value) {
            return "A category name is required.";
          }
          if (byName(value)) {
            return "That category already exists: pick it from the list.";
          }
          return nameProblem(value);
        },
      })
    ).trim();
  }
  const blurb =
    answer(
      await text({
        message: "One line about the category (shown on /flows; Enter to skip)",
        placeholder: "Sign-in, profile and account settings.",
      })
    )?.trim() ?? "";
  return { folder: folderFromSlug(slugify(title)), title, blurb };
}

async function main() {
  if (interactive()) {
    intro("New flow");
  }
  const pick = await chooseReference();
  const category = await chooseCategory(pick?.category, pick?.source);
  const categoryDir = path.join(FLOWS_DIR, category.folder);

  const taken = (name: string) =>
    existsSync(path.join(categoryDir, folderFromSlug(slugify(name))));
  let title = flag("name");
  if (title) {
    const problem =
      nameProblem(title) ??
      (taken(title)
        ? "a flow with that name already exists in this category"
        : undefined);
    if (problem) {
      fail(`Flow "${title}": ${problem}`);
    }
  } else if (interactive()) {
    title = answer(
      await text({
        message: "Flow name",
        placeholder: "Logging In",
        initialValue: pick?.title ?? "",
        validate: (v) => {
          const value = v?.trim() ?? "";
          if (!value) {
            return "A flow name is required.";
          }
          if (taken(value)) {
            return "A flow with that name already exists in this category.";
          }
          return nameProblem(value);
        },
      })
    ).trim();
  } else {
    fail('Pass --name "<flow name>".');
  }

  // From the reference page when it has one (the user can edit it);
  // otherwise typed, and always required.
  let description = flag("description");
  if (!description && interactive()) {
    description = answer(
      await text({
        message: pick?.description
          ? "What the flow does (from the reference page: Enter to keep, or edit)"
          : "One sentence about what the flow does",
        placeholder:
          "Sign in with email and password, with a forgotten-password link.",
        initialValue: pick?.description ?? "",
        validate: required("A description"),
      })
    ).trim();
  }
  description ||= pick?.description;
  if (!description) {
    fail('Pass --description "<one sentence>".');
  }

  if (!title) {
    fail('Pass --name "<flow name>".');
  }
  const folder = folderFromSlug(slugify(title));
  const flowDir = path.join(categoryDir, folder);
  if (!existsSync(categoryDir)) {
    mkdirSync(categoryDir, { recursive: true });
    writeFileSync(
      path.join(categoryDir, "category.yaml"),
      categoryYaml(category.title, category.blurb ?? "")
    );
  }
  mkdirSync(path.join(flowDir, "screens"), { recursive: true });
  let reference: FlowReference | undefined;
  if (pick) {
    reference = { url: pick.url };
    if (pick.source) {
      reference.source = pick.source;
    }
    if (pick.app) {
      reference.app = pick.app;
    }
  }
  writeFileSync(
    path.join(flowDir, "flow.yaml"),
    flowYaml({ title, description, reference })
  );
  writeFileSync(
    path.join(flowDir, "flow.dart"),
    flowDart(category.folder, folder, title)
  );
  writeFileSync(
    path.join(flowDir, "screens/details_screen.dart"),
    detailsScreenDart()
  );

  // Same layout the commit hook applies (`dart format`), when Dart is available.
  Bun.spawnSync(["dart", "format", flowDir], {
    stdout: "ignore",
    stderr: "ignore",
  });
  syncFlows({ quiet: true });

  const slug = `${slugify(category.title)}/${slugify(title)}`;
  const steps = [
    `Folder   ${rel(flowDir)}/`,
    `Page     http://localhost:3000/flows/${slug}  (after \`bun run dev\`)`,
    "",
    "Next:",
    "  1. Build it with hot reload (Flutter only, no website build):",
    "       cd apps/runtime && flutter run -d <device>",
    "       e.g. -d chrome, -d emulator-5554, -d iPhone (`flutter devices` lists IDs)",
    "  2. Build your screens in screens/, starting from flow.dart.",
    "  3. See it on the site: bun run dev",
    "  4. When it's finished, set `draft: false` in flow.yaml and commit.",
  ].join("\n");
  if (interactive()) {
    note(steps, `Created "${title}" (draft)`);
    outro("Happy building.");
  } else {
    console.log(`Created "${title}" (draft).\n${steps}`);
  }
}

await main();
