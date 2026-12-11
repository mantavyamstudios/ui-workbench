# `apps/runtime`

The Flutter app: every flow, a launcher for phones and emulators, and the web embed the site loads.

```text
lib/
├── main.dart          launcher: lists every flow; `flutter run` opens it (hot reload)
├── main_embed.dart    web embed loaded by the site in an iframe (see lib/embed/)
├── catalogue/         FlowCategory / FlowEntry and FlowResetScope
└── flows/
    ├── flows.g.dart   generated list of flows (`bun run sync`; gitignored)
    └── <category>/
        ├── category.yaml
        └── <flow>/
            ├── flow.yaml   title, description, draft, reference
            ├── flow.dart   class <Name>Flow: the first screen
            ├── screens/  widgets/  data/  assets/
            └── preview/    gallery images (`bun run posters`)
```

```bash
flutter run              # launcher on a phone or emulator
bun run analyze          # flutter analyze (warnings print, errors fail)
bun run test             # every flow's first screen builds at phone size
bun run test:web         # the same in Chrome: catches packages without web support
bun run build:embed      # web embed → build/embed
bun run sync:embed       # copy it into ../www/public/runtime
bun run posters          # gallery images into each flow's preview/ (needs the embed)
bun run check:layout     # preview layout at 23 viewports (site running on :3000)
```

Create, rename and delete flows from the repository root: `bun run flow:new`, `bun run flow:rename`, `bun run flow:remove`. See the [root README](../../README.md).
