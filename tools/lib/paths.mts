// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import path from "node:path";

/** Repository root. */
export const ROOT = path.resolve(import.meta.dirname, "../..");
export const RUNTIME = path.join(ROOT, "apps/runtime");
export const RUNTIME_LIB = path.join(RUNTIME, "lib");
export const FLOWS_DIR = path.join(RUNTIME_LIB, "flows");
export const WWW = path.join(ROOT, "apps/www");
export const SITE_CONFIG = path.join(ROOT, "site.config.yaml");

/** Dart package name from apps/runtime/pubspec.yaml. */
export const DART_PACKAGE = "enterprise_ui_playground";

export const rel = (file: string) => path.relative(ROOT, file);
