// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

import { NextResponse } from "next/server";

import { getCachedStaticPageDocuments } from "@/lib/docs/search-index";

/** Static export (served as static files by Cloudflare): render once at build time. */
export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  const results = await getCachedStaticPageDocuments();
  return NextResponse.json(results);
}
