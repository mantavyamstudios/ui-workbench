// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { notFound } from "next/navigation";
import { NextResponse } from "next/server";

import { getFlowDetails, NO_FLOWS_SLUG, orPlaceholder } from "@/lib/flows/data";
import { getFlowSourceFiles } from "@/lib/flows/source-files";

/** Static export (served as static files by Cloudflare): render once at build time. */
export const dynamic = "force-static";

interface RouteContext {
  params: Promise<{ category: string; subflow: string }>;
}

async function getFiles(category: string, subflow: string) {
  return await getFlowSourceFiles(category, subflow);
}

/** Highlighted Dart source of one subflow, prerendered at build time. */
export async function GET(_request: Request, { params }: RouteContext) {
  const { category, subflow } = await params;
  if (category === NO_FLOWS_SLUG) {
    return NextResponse.json({ files: [] });
  }
  const files = await getFiles(category, subflow);
  if (!files) {
    notFound();
  }
  return NextResponse.json({ files });
}

export function generateStaticParams() {
  return orPlaceholder(
    getFlowDetails().map((detail) => ({
      category: detail.categorySlug,
      subflow: detail.subflowSlug,
    })),
    { category: NO_FLOWS_SLUG, subflow: NO_FLOWS_SLUG }
  );
}
