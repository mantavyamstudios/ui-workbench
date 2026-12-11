// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Mantavyam Studios

/**
 * One sync for everything generated: identity (site.config.yaml) first, then
 * flows (the folders in apps/runtime/lib/flows).
 *
 *   bun run sync                # local: drafts included
 *   bun run sync --published    # deploy builds: drafts left out of the site
 */
import { syncFlows } from "./flows/sync.mts";
import { applyIdentity } from "./identity/apply.mts";

const args = new Set(process.argv.slice(2));
const quiet = args.has("--quiet");
applyIdentity({ quiet });
syncFlows({ published: args.has("--published"), quiet });
