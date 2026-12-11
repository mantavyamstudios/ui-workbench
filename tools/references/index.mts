// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import type { ReferenceSource } from "./types.mts";

const SOURCES = path.join(import.meta.dirname, "sources");

/** Every installed source: one folder per source under tools/references/sources. */
export async function loadReferenceSources(): Promise<ReferenceSource[]> {
  if (!existsSync(SOURCES)) {
    return [];
  }
  const sources: ReferenceSource[] = [];
  for (const id of readdirSync(SOURCES).toSorted()) {
    const entry = path.join(SOURCES, id, "index.mts");
    if (!existsSync(entry)) {
      continue;
    }
    try {
      const mod = (await import(entry)) as { default: ReferenceSource };
      sources.push(mod.default);
    } catch (error) {
      console.warn(
        `Reference source "${id}" could not be loaded: ${(error as Error).message}`
      );
    }
  }
  return sources;
}
