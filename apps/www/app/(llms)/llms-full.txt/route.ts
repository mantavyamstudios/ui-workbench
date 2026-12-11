// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { getLLMText } from "@/lib/docs/get-llm-text";
import { source } from "@/lib/docs/source";
import { flowsSource } from "@/lib/flows/source";

/** Static export (served as static files by Cloudflare): render once at build time. */
export const dynamic = "force-static";

async function getLLMsContent() {
  const pages = [...source.getPages(), ...flowsSource.getPages()];
  const scanned = await Promise.all(pages.map(getLLMText));
  return await Promise.resolve(scanned.join("\n\n"));
}

export async function GET() {
  const content = await getLLMsContent();

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
