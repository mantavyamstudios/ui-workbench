# Enterprise UI Playground

**Real Flutter flows, live in your browser.**

A starter for practising Flutter UI: build user flows (logging in, checkout, onboarding…) one at a time, and each one appears on your own website, where anyone can tap through it in a device frame and read its Dart source.

<!-- identity:readme-links -->

[Source on GitHub](https://github.com/mantavyamstudios/ui-workbench)

<!-- /identity:readme-links -->

You only work in Flutter. The website (Next.js), its flow pages, navigation, counts, redirects and deployment all follow the flow folders you create.

New here as a learner? Read [ASSIGNMENT.md](./ASSIGNMENT.md) for what to build and when a flow counts as done.

**Step-by-step guide:** open [`docs/index.html`](./docs/index.html) in your browser (no server needed), or turn on GitHub Pages (Settings → Pages → Source: GitHub Actions) and `.github/workflows/guide.yml` publishes it at `https://<owner>.github.io/<repo>/` on every push to `main` that changes `docs/`. It walks through installing the tools, creating your copy, running everything locally, building, editing and deleting flows, the checks, publishing and troubleshooting, with screenshots.

## Contents

- [Tech stack](#tech-stack)
- [How it fits together](#how-it-fits-together)
- [Repository layout](#repository-layout)
- [Get started](#get-started)
- [Build a flow](#build-a-flow)
- [Reference sources](#reference-sources)
- [Site identity](#site-identity)
- [Automatic checks](#automatic-checks)
- [Deployment](#deployment)
- [Commands](#commands)
- [Contributing](#contributing)
- [License](#license)

## Tech stack

| Layer | Technology |
| --- | --- |
| Flows | Flutter 3.50 (Dart 3.14, `material_ui` and `cupertino_ui`), Android, iOS and web |
| Website | Next.js 16 (App Router, static export), React 19, TypeScript, Fumadocs, Tailwind CSS v4, Motion |
| Monorepo | Bun 1.4 workspaces, Turborepo |
| Tooling | Bun scripts in `tools/` (flow scaffolding and sync, identity, setup), lefthook git hooks |
| Lint and format | Ultracite (oxlint + oxfmt), `dart format`, `flutter analyze` |
| Hosting | Cloudflare Workers (static assets only, free plan), deployed by GitHub Actions |

## How it fits together

```mermaid
flowchart LR
  subgraph you["You edit"]
    folders["apps/runtime/lib/flows/&lt;category&gt;/&lt;flow&gt;/<br/>flow.yaml · flow.dart · screens/"]
    config["site.config.yaml<br/>your name, links, app ID"]
  end

  sync["bun run sync<br/>(install, dev, build, commit)"]
  folders --> sync
  config --> sync

  sync --> registry["Flutter: flows.g.dart<br/>pubspec assets"]
  sync --> site["Site: manifest, flow pages,<br/>redirects, identity"]

  registry --> embed["flutter build web<br/>(lib/main_embed.dart)"]
  registry --> launcher["flutter run<br/>(lib/main.dart launcher)"]
  embed --> next["next build → apps/www/out"]
  site --> next
  next -- "GitHub Actions: wrangler deploy" --> cf["Cloudflare Workers"]
```

Every flow page loads the same Flutter web build in one iframe and switches flows over `postMessage`, so the Flutter engine starts once per visit.

## Repository layout

```text
apps/
├── runtime/                 Flutter app (Android, iOS, web)
│   ├── lib/flows/           your flows: <category>/category.yaml, <category>/<flow>/…
│   ├── lib/main.dart        launcher for phones and emulators
│   ├── lib/main_embed.dart  web embed used by the site
│   └── test/                checks every flow automatically
└── www/                     Next.js site (reads generated data only)
tools/
├── flows/                   flow:new, flow:rename, flow:remove, sync
├── identity/                site.config.yaml → site, docs, LICENSE, apps
├── references/              reference-source add-ons (sources/mobbin)
├── setup.mts                bun run setup
└── dev.mts                  bun run dev
site.config.yaml             who this copy belongs to
wrangler.jsonc               Cloudflare Workers deploy
packages/ui/                 shared React components
brand/                       logo sources and palette
```

## Get started

### Prerequisites

| Tool | Version | Used for |
| --- | --- | --- |
| [Bun](https://bun.sh) | 1.4.5 or newer | every script |
| [Flutter](https://docs.flutter.dev/get-started/install) | 3.50.1 or newer (stable) | building and running flows |
| Git | any | version control; "last updated" dates |
| [Node.js](https://nodejs.org) | 26 | Next.js builds and `wrangler` |
| [GitHub CLI](https://cli.github.com) | any, signed in (`gh auth login`) | `bun run setup` stores deploy secrets with it |
| A phone emulator or device | Android Studio emulator or Xcode simulator | running flows with hot reload (optional: the site works without one) |
| A [Cloudflare account](https://dash.cloudflare.com/sign-up) | free plan | deploying (optional until you deploy) |

### 1. Create your copy

On GitHub, open this repository and choose **Use this template → Create a new repository** (public). Then clone your new repository:

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
```

### 2. Install

```bash
bun install
cd apps/runtime && flutter pub get
```

`bun install` also installs the git hooks and runs the first sync. Because the repository is yours, the sync replaces the template owner's details in `site.config.yaml` with neutral ones based on your GitHub username.

### 3. Make it yours

```bash
bun run setup
```

It checks your toolchain, then asks for your details, starting with your GitHub username (your app ID becomes `com.<username>.uiworkbench`). Press Enter to keep a suggestion; leave optional values empty to hide those links. At the end it offers to connect Cloudflare deploys (see [Deployment](#deployment)). Commit what it changed:

```bash
git add -A && git commit -m "chore: set up site identity" && git push
```

### 4. Add your first flow

```bash
bun run flow:new
```

Pick where the design comes from (Mobbin, a pasted link, or your own idea), choose or create a category, name the flow and describe it in one sentence. You get a working two-screen flow to start from.

See it two ways:

```bash
cd apps/runtime && flutter run   # on a phone or emulator, with hot reload
bun run dev                      # the website at http://localhost:3000
```

`bun run dev` rebuilds the Flutter part of the site whenever your Dart code differs from its last build (about 30 s), including at start. If a flow page says the flow "is not in this Flutter build yet", wait for `Embed rebuilt` in the terminal and reload, or run `bun run build:embed`.

Build your screens, then set `draft: false` in the flow's `flow.yaml` and commit. Pushing to `main` deploys it.

### 5. Deploy

If you skipped it in step 3:

```bash
bun run setup --deploy
```

Then push to `main`. The GitHub Actions run checks, builds and deploys; its summary prints the live address. From then on, every push updates the site.

## Build a flow

### What a flow is

```text
apps/runtime/lib/flows/
└── account_management/          a category (any name you choose)
    ├── category.yaml            title, blurb, order
    └── logging_in/              a flow: its folder name is its URL (/flows/account-management/logging-in)
        ├── flow.yaml            what the site shows about it
        ├── flow.dart            class LoggingInFlow: the first screen
        ├── screens/             one file per screen
        ├── widgets/             pieces shared by this flow's screens
        ├── data/                mock data
        ├── assets/              images, audio: registered in pubspec.yaml automatically
        └── preview/             gallery images from `bun run posters`
```

One name gives every other name: "Adding to Cart & Bag" becomes the URL slug `adding-to-cart-and-bag`, the folder `adding_to_cart_and_bag` and the class `AddingToCartAndBagFlow`. `flow:new` and `flow:rename` apply this for you.

### Rules

- **Self-contained.** Keep everything for a flow in its folder. Don't import from another flow; copy what you need.
- **First screen = `<Name>Flow` in `flow.dart`.** Move on with `Navigator.of(context).push(...)`: the site and the launcher give each flow its own navigator. To restart from the last screen, call `FlowResetScope.maybeOf(context)?.reset()`.
- **Web-compatible packages.** The site runs flows in the browser. Check "Platform" on pub.dev, then `flutter pub add <package>`.
- **Permissions.** If a package needs the camera, microphone or location on a phone, add the entries it documents to `apps/runtime/android/app/src/main/AndroidManifest.xml` and `apps/runtime/ios/Runner/Info.plist`. In the browser, the site asks the visitor.

### `flow.yaml`

```yaml
title: "Logging In" # required
description: "Sign in with email and password." # required: one sentence, shown on the card and page
draft: true # drafts run locally but aren't deployed
reference: # optional: where the design comes from
  url: "https://…"
  source: "Mobbin"
  app: "Spotify"
order: 1 # optional: position in its category
notes: | # optional: shown under "Notes" (Markdown)
  What you learned, or how it differs from the reference.
aliases: ["account-management/signing-in"] # old URLs that redirect here (flow:rename adds them)
poster: { tap: "Log in" } # optional: which button `bun run posters` taps
```

### Drafts

New flows start as drafts: they show in the launcher and in `bun run dev`, and are left out of the deployed site. Set `draft: false` when the flow is done.

### Gallery images

With the embed built (`bun run build:embed`), capture a flow's first two screens for its gallery card. It uses Chrome or Edge if installed; otherwise run `bunx playwright install chromium` once.

```bash
cd apps/runtime
bun run posters -- account-management/logging-in
```

The images go into the flow's `preview/` folder: commit them. The second screen comes from tapping the most likely primary button; set `poster:` in `flow.yaml` to choose another.

### Rename, move or delete

```bash
bun run flow:rename account-management/logging-in --name "Signing In" [--category "Onboarding"]
bun run flow:remove account-management/logging-in
```

Without arguments, both ask. Renaming moves the folder, renames the class, updates `flow.yaml` and keeps the old URL working. Deleting a category's last flow deletes the category. To rename a category, edit `title` in its `category.yaml`.

### What happens automatically

You don't edit anything outside the flow folder. `bun run sync` runs on `bun install`, `bun run dev`, `bun run build`, `flow:new`/`flow:rename`/`flow:remove` and every commit. It writes:

- the Dart list of flows used by the launcher and the embed (`lib/flows/flows.g.dart`)
- the `assets:` section of `apps/runtime/pubspec.yaml`
- the site's manifest, flow pages, sidebar, counts and category redirects

Only `pubspec.yaml` is committed; the commit hook stages it when it changes. Everything else is rebuilt from the folders. If you add or rename folders by hand, run `bun run sync` (or keep `bun run dev` running).

## Reference sources

`bun run flow:new` asks where your design comes from:

- **Browse Mobbin**: opens [Mobbin](https://mobbin.com/explore/mobile/flows) in a browser window you can see, lists its categories (including the hidden ones behind "See more"), then the flows in the category you pick, then each app's version of that flow. Your pick opens in your browser, and its category, flow name, description and link are filled in. Log in in that window if Mobbin asks; the login is remembered in `.cache/mobbin-browser/`. The add-on needs a browser it can control: Chrome, Edge or Brave if installed, otherwise Playwright's Chromium or Firefox (`bunx playwright install chromium` or `firefox`); set `MOBBIN_BROWSER` to `chrome`, `edge`, `brave`, `chromium` or `firefox` to choose. Your pick still opens in your default browser. Every run reads Mobbin live (nothing is saved but the login). The browser takes the right half of the screen and, on macOS, your editor or terminal the left half; `MOBBIN_LAYOUT=browser` moves only the browser, `off` moves nothing.
- **Paste a link**: any page (Pinterest, Behance, Dribbble…). If the page has a description, it is suggested as the flow's description; many design sites block this, and then you type it.
- **No reference**: your own idea.

Mobbin support is an optional add-on in `tools/references/sources/mobbin/`. Use Mobbin within its terms of service. If Mobbin changes its pages, `bun run ref:check mobbin` shows which step broke (fix it in `selectors.mts`), and `flow:new` falls back to "Paste a link" meanwhile. To remove it, delete the folder. Another source is a folder with an `index.mts` that exports a `ReferenceSource` (`tools/references/types.mts`).

## Site identity

`site.config.yaml` holds who this copy belongs to: site name and tagline, your name, GitHub username, links, emails, license holder, app ID and the Cloudflare Worker name. `bun run setup` fills it in; you can also edit it and run `bun run identity:apply`. The values flow into the site (footer, contact page, metadata, social links, icon), this README, `LICENSE.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, the docs, the Android/iOS app ID and name, and `wrangler.jsonc`. Optional values left empty hide their links.

**Your copy never carries the template owner's details.** A repository is either the original template (with all of its owner's details) or someone's own copy (with none of them). Pushing to your own GitHub repository, or changing any value, replaces every one of them with yours or a neutral placeholder. The checks refuse a commit, push or deploy that mixes the two. The only exception is the template's copyright line in `LICENSE.md`, which the MIT License requires every copy to keep; your own line is added under it.

## Automatic checks

| When | What runs |
| --- | --- |
| `git commit` | sync, then stage what it changed; flow structure check (names, `flow.yaml`, first-screen class, no imports between flows); identity check; `dart format` and Ultracite on staged files |
| `git push` | identity, flows, `flutter analyze`, `flutter test`, type check |
| GitHub Actions (every push and pull request) | all of the above, `flutter test` in Chrome (catches packages without web support), the Flutter embed and site builds, then the deploy |

`flutter test` includes a check that opens every flow's first screen at phone size, so new flows are tested without writing tests. Warnings are printed and don't fail anything; errors do. Skip the local hooks once with `--no-verify`; CI still runs everything.

## Deployment

The site is static files, served by **Cloudflare Workers** (static assets only, no Worker code). `wrangler.jsonc` points at `apps/www/out`; `apps/www/public/_headers` and the generated `_redirects` apply as they are. The free plan is enough.

### What `bun run setup --deploy` does

1. Signs you in to Cloudflare (`wrangler login`, in your browser) and reads your account ID.
2. Opens the API token page: create a token from the **Edit Cloudflare Workers** template and paste it.
3. Stores `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub repository secrets (`gh secret set`). The token is never written to disk.
4. Sets `site.url` to `https://<worker>.<your-subdomain>.workers.dev`.

Without those secrets, the GitHub Actions run still checks and builds everything and skips the deploy with a notice.

### What each push does

- **Push to `main`**: production deploy; the run summary shows the address.
- **Pull request from this repository**: a preview at `https://<branch>-<worker>.<your-subdomain>.workers.dev` (once production has been deployed at least once). Pull requests from forks get no secrets and stop after the build.

### Custom domain

In the Cloudflare dashboard: **Workers & Pages → your Worker → Settings → Domains & Routes → Add → Custom domain**. Then set `site.url` in `site.config.yaml` to it and commit, so the sitemap, canonical links and share images use it.

### Manual deploy and preview

```bash
bun run build      # Flutter embed + static site → apps/www/out (drafts left out)
bun run preview    # serve apps/www/out locally the way Cloudflare does, on :3000
bun run deploy     # wrangler deploy (after `wrangler login`)
```

### Roll back

**Workers & Pages → your Worker → Deployments**, pick an earlier version, **Deploy**. The next push to `main` deploys as usual.

## Platforms

The Flutter app includes Android, iOS and web (`web/` is required: the website runs flows from it). Pick a target with `-d`:

```bash
cd apps/runtime
flutter devices                    # list targets and their IDs
flutter run -d chrome              # Chrome
flutter run -d emulator-5554       # Android emulator (start one: flutter emulators --launch <id>)
flutter run -d iPhone              # iOS simulator (Mac; start one: open -a Simulator)
```

To add Windows, macOS or Linux: install that system's build tools, run `flutter create --platforms=macos .` (or `windows`, `linux`) in `apps/runtime`, delete `test/widget_test.dart` if it was added, set the app ID by hand (macOS `macos/Runner/Configs/AppInfo.xcconfig`, Linux `linux/CMakeLists.txt`), add the folder to `exclude:` in `analysis_options.yaml`, then `flutter run -d macos`. The checks and CI don't build desktop apps. Step-by-step: `docs/platforms.html`.

## Commands

Run from the repository root unless noted.

| Command | What it does |
| --- | --- |
| `bun run setup` | Toolchain check, site identity, Cloudflare deploys (`--deploy` for deploys only) |
| `bun run flow:new` | Create a flow (`--category --name --description --reference --yes` to skip the questions) |
| `bun run flow:rename` | Rename or move a flow, keeping its old URL |
| `bun run flow:remove` | Delete a flow |
| `bun run dev` | Site on http://localhost:3000; re-syncs and rebuilds the embed as you edit |
| `bun run sync` | Regenerate everything from the flow folders and `site.config.yaml` |
| `bun run build` | Flutter embed + static site (`build:embed` for the embed only) |
| `bun run preview` / `bun run deploy` | Serve the build locally / deploy it |
| `bun run analyze` / `bun run test` | `flutter analyze` / `flutter test` |
| `bun run check-types` / `bun run check` | Type check / lint and format check |
| `bun run flows:check` / `bun run identity:check` | The flow and identity checks the hooks run |
| `bun run ref:check mobbin` | Test the Mobbin add-on against the live site |
| `apps/runtime`: `flutter run` | Launcher on a phone or emulator |
| `apps/runtime`: `bun run posters` | Gallery images into each flow's `preview/` |

## Contributing

Bug reports and flow requests are welcome as GitHub issues. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT. See [LICENSE.md](./LICENSE.md).

<!-- identity:readme-credits -->

Built by [Mantavyam Studios](https://www.mantavyam.com) · [@mantavyamstudio](https://x.com/mantavyamstudio)

<!-- /identity:readme-credits -->
