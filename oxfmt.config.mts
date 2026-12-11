// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    ...(ultracite.ignorePatterns ?? []),
    ".agents/skills/**",
    ".claude/skills/**",
    // Written by `bun run identity:apply`, which keeps their layout.
    "LICENSE.md",
    "site.config.yaml",
    // Guide pages: static HTML, CSS and ES5 script that open from file://.
    "docs/**",
  ],
});
