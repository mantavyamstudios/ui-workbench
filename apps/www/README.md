# `apps/www`

The website: Next.js 16 (App Router, static export) with Fumadocs, Tailwind CSS v4 and Motion.

| Route                         | What it is                                 |
| ----------------------------- | ------------------------------------------ |
| `/`                           | Landing page                               |
| `/flows`                      | Gallery of every flow, grouped by category |
| `/flows/<category>/<flow>`    | Live Flutter preview, docs and Dart source |
| `/docs`                       | Guides (`content/docs`)                    |
| `/pricing`, `/legal/*`        | Pricing, privacy policy and terms          |
| `/llms.txt`, `/llms-full.txt` | Markdown index and export for AI tools     |

Nothing here lists flows by hand. `bun run sync` (repository root) writes these from the flow folders in `apps/runtime/lib/flows` and from `site.config.yaml`, before every `dev`, `build` and `check-types`:

| Generated (gitignored) | From |
| --- | --- |
| `lib/flows/flows.manifest.json`, `lib/flows/flow-cards.json` | flow folders |
| `content/flows/**` | each flow's `flow.yaml` |
| `public/_redirects` | `redirects.base.txt` + categories + aliases |
| `public/flows/posters/**` | each flow's `preview/` folder |
| `lib/identity.json` | `site.config.yaml` |
| `public/brand/avatar-*.jpg` | the owner's GitHub avatar (`scripts/fetch-avatar.mts`) |
| `public/runtime/` | the Flutter embed (`bun run build:embed`) |

```bash
bun run dev           # http://localhost:3000 (from the root, `bun run dev` also rebuilds the embed)
bun run build         # static export → out/, drafts left out
bun run check-types
```

See the [root README](../../README.md) for the full setup.
