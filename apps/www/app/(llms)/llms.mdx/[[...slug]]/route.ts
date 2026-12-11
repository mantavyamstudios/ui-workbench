// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getLLMText } from "@/lib/docs/get-llm-text";
import { source } from "@/lib/docs/source";

/** Static export (served as static files by Cloudflare): render once at build time. */
export const dynamic = "force-static";

async function getLLMContentForSlug(slug?: string[]) {
  let normalizedSlug = slug;
  if (normalizedSlug && normalizedSlug.at(-1) === "index") {
    const trimmed = normalizedSlug.slice(0, -1);
    normalizedSlug = trimmed.length > 0 ? trimmed : undefined;
  }
  const page = source.getPage(normalizedSlug);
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
  // The docs index is `/llms.mdx/index`: a bare `/llms.mdx` file would collide
  // with the `/llms.mdx/` folder of its child pages in the static export.
  return source.generateParams().map(({ slug }) => ({
    slug: slug.length > 0 ? slug : ["index"],
  }));
}
