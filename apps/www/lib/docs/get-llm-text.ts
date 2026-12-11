// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import type { InferPageType } from "fumadocs-core/source";

import type { source } from "@/lib/docs/source";
import type { flowsSource } from "@/lib/flows/source";

type LLMPage = InferPageType<typeof source> | InferPageType<typeof flowsSource>;

const FRONTMATTER_RE = /^---[\s\S]*?---\s*/;
const TITLE_RE = /^title:\s*["']?([^"'\n]+)["']?/m;

export async function getLLMText(page: LLMPage) {
  let processed = "";
  let raw = "";

  try {
    processed = await page.data.getText("processed");
  } catch {
    raw = await page.data.getText("raw");
    processed = raw.replace(FRONTMATTER_RE, "");
  }

  const title =
    page.data.title ||
    (raw ? raw.match(TITLE_RE)?.[1] : undefined) ||
    "Document";
  return `# ${title} (${page.url})

${processed}`;
}
