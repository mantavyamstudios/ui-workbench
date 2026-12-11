// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * Site icon: the owner's GitHub avatar (owner.github in site.config.yaml),
 * downloaded before each build. GitHub resizes it (`?size=`).
 *
 * The files are gitignored, so every copy of the template shows its own
 * owner's avatar. Without a GitHub username, or offline, the product mark in
 * public/brand/mark-*.png is used instead.
 */
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import identity from "../lib/identity.json";

const SIZES = [32, 128, 180, 192, 512] as const;
const OUT_DIR = path.join(import.meta.dirname, "../public/brand");
/** Closest product-mark size for each avatar size (public/brand/mark-<n>.png). */
const FALLBACK: Record<(typeof SIZES)[number], number> = {
  32: 32,
  128: 180,
  180: 180,
  192: 512,
  512: 512,
};

async function fetchSize(user: string, size: number) {
  const response = await fetch(
    `https://github.com/${encodeURIComponent(user)}.png?size=${size}`,
    {
      headers: { "User-Agent": "site-build/0.1" },
      signal: AbortSignal.timeout(15_000),
    }
  );
  const type = response.headers.get("content-type") ?? "";
  if (!(response.ok && type.startsWith("image/"))) {
    throw new Error(`HTTP ${response.status} (${type || "no type"})`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function applyProductMark(reason: string) {
  await Promise.all(
    SIZES.map((size) =>
      copyFile(
        path.join(OUT_DIR, `mark-${FALLBACK[size]}.png`),
        path.join(OUT_DIR, `avatar-${size}.jpg`)
      )
    )
  );
  console.warn(`avatar: using the product mark (${reason})`);
}

await mkdir(OUT_DIR, { recursive: true });
if (identity.githubUsername) {
  try {
    const images = await Promise.all(
      SIZES.map((size) => fetchSize(identity.githubUsername, size))
    );
    await Promise.all(
      images.map((image, i) =>
        writeFile(path.join(OUT_DIR, `avatar-${SIZES[i]}.jpg`), image)
      )
    );
    console.log(`avatar: ${identity.githubUsername}'s GitHub avatar`);
  } catch (error) {
    await applyProductMark(`GitHub unreachable: ${String(error)}`);
  }
} else {
  await applyProductMark("owner.github is not set in site.config.yaml");
}
