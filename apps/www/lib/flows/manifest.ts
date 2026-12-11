// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import manifestJson from "./flows.manifest.json";

/**
 * Typed view of lib/flows/flows.manifest.json, which `bun run flows:sync`
 * writes from the flow folders in apps/runtime/lib/flows. Import this rather
 * than the JSON: with no flows yet, the JSON alone types as `never[]`.
 */
export interface FlowsManifestSubflow {
  deviceApis: string[];
  description: string;
  dir: string;
  draft: boolean;
  entry: string;
  entryFile: string;
  files: number;
  localDeps: string[];
  packages: string[];
  poster: Record<string, unknown> | null;
  reference: { app?: string; source?: string; url: string } | null;
  slug: string;
  status: string;
  title: string;
}

export interface FlowsManifestCategory {
  blurb: string;
  slug: string;
  subflows: FlowsManifestSubflow[];
  title: string;
}

export interface FlowsManifest {
  categories: FlowsManifestCategory[];
  source: string;
  totals: { categories: number; subflows: number };
}

// With no flows the JSON's inferred type is `never[]`, which no direct cast accepts.
// oxlint-disable-next-line anti-slop/no-chained-type-assertions -- generated JSON with a known shape
const manifest = manifestJson as unknown as FlowsManifest;

export default manifest;
