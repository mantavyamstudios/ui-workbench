// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getLLMText } from "@/lib/docs/get-llm-text";
import { NO_FLOWS_SLUG, orPlaceholder } from "@/lib/flows/data";
import { flowsSource } from "@/lib/flows/source";

/** Static export (served as static files by Cloudflare): render once at build time. */
export const dynamic = "force-static";

async function getLLMContentForSlug(slug?: string[]) {
  let normalizedSlug = slug;
  if (normalizedSlug && normalizedSlug.at(-1) === "index") {
    const trimmed = normalizedSlug.slice(0, -1);
    normalizedSlug = trimmed.length > 0 ? trimmed : undefined;
  }
  const page = flowsSource.getPage(normalizedSlug);
  if (!page) {
    return null;
  }
  return await getLLMText(page);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await params;
  if (slug?.[0] === NO_FLOWS_SLUG) {
    return new NextResponse("No flows yet.\n", {
      headers: { "Content-Type": "text/markdown; charset=utf-8" },
    });
  }
  const content = await getLLMContentForSlug(slug);
  if (!content) {
    notFound();
  }

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
}

export function generateStaticParams() {
  return orPlaceholder(
    flowsSource.getPages().map((page) => ({ slug: page.slugs })),
    { slug: [NO_FLOWS_SLUG] }
  );
}
