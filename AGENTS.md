# AGENTS.md

Guidance for AI coding agents working in this repository.

## What this is

Enterprise UI Playground: Flutter user flows that run live in the browser, shown on a static Next.js site. A Bun + Turborepo monorepo, used as a starter: developers add flows one at a time and never need to touch the site.

- `apps/runtime`: the Flutter app. One folder per flow: `lib/flows/<category>/<flow>/` with `flow.yaml` (title, description, draft, reference) and `flow.dart` (class `<Name>Flow`, the first screen). `lib/main.dart` is a launcher for phones; `lib/main_embed.dart` is the web embed the site loads in one persistent iframe.
- `apps/www`: the Next.js 16 site (App Router, static export, Fumadocs, Tailwind CSS v4, Motion). Reads only generated data; never lists flows by hand.
- `tools/`: everything that connects the two. `flows/` (scan, sync, new, rename, remove), `identity/` (site.config.yaml → files), `references/` (reference-source add-ons such as Mobbin), `setup.mts`, `dev.mts`, `hooks/`.
- `packages/ui`: shared React components and icons (`@workspace/ui`).

The web shell is derived from Sora UI (MIT).

## Sources of truth

| Truth | Generates (`bun run sync`) |
| --- | --- |
| Flow folders in `apps/runtime/lib/flows` | `flows.g.dart`, pubspec asset block, site manifest, flow pages, redirects, posters |
| `site.config.yaml` | `apps/www/lib/identity.json`, README/LICENSE/docs identity blocks, Android/iOS app ID and name, `wrangler.jsonc` name |

Generated files are gitignored except the pubspec asset block and the identity-managed files, which the commit hook stages. Never edit generated output; edit the source and run `bun run sync`.

## Identity rule

A repository carries either every value from `tools/identity/studio.mts` (the original template, whose GitHub owner is `TEMPLATE_OWNER` in that file) or none of them, except the MIT copyright line. `bun run identity:check` enforces it in the git hooks and CI. Don't hard-code owner names, emails, URLs or app IDs anywhere: read them from `apps/www/lib/site.ts` (site) or add an `identity:<key>` marker block (docs).

## How the preview works

`apps/www/components/flows/flows-runtime-frame.tsx` hosts the iframe and talks to `apps/runtime/lib/embed/embed_bridge.dart` over `postMessage`:

- site → Flutter: `flow:navigate` (`flow` = category slug, `sub` = flow slug), `flow:reset`, `flow:device` (`kind`, `safeTop`, `safeBottom`), `flow:theme`
- Flutter → site: `flow:ready`, `flow:route`, `flow:error`

Messages are checked against an origin allow-list on both sides. The iframe lives in `apps/www/app/(doc)/flows/layout.tsx` so it never remounts between flows.

## Commands (repository root)

```bash
bun install            # packages, git hooks, first sync
bun run dev            # site on :3000, re-syncs and rebuilds the embed on changes
bun run flow:new       # new flow (asks; --category --name --description --yes for scripts)
bun run check-types && bun run analyze && bun run test
bun run build          # embed + static site (drafts left out)
```

## Conventions

- Work on a branch, never directly on `main`.
- Keep changes to the inherited shell UI surgical: add props or context rather than restyling existing components.
- Flows are self-contained: no imports from other flows (the scanner rejects them). Packages must support web.
- Lint suppressions use `oxlint-disable-next-line <rule> -- <reason>` with a real reason.
- New source files start with the SPDX header used in the repo (`SPDX-License-Identifier: MIT` + copyright line).
- Don't commit Flutter tooling churn: `ios/Flutter/*.xcconfig`, `ios/Podfile`.

## Guide pages

`docs/` is a static HTML guide for beginners (open `docs/index.html` from disk). Pages share `docs/assets/docs.css` and `docs/assets/docs.js`; screenshots are in `docs/assets/img/`. When a command, prompt or workflow changes, update the matching guide page along with the README.
