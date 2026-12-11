# Assignment: build Flutter user flows

Practise Flutter UI by rebuilding real app flows, one at a time. Each finished flow goes live on your own site, where anyone can tap through it and read your code.

## The goal

Build flows that teach you something. A flow is a short journey through an app: logging in, editing a profile, checking out, onboarding, sharing, reporting a post. Aim for **2–6 screens per flow**, close to the reference in layout, spacing, type and behaviour.

## Choosing what to build

- **Anywhere is fine.** [Mobbin](https://mobbin.com/explore/mobile/flows) (built into `bun run flow:new`), Pinterest, Behance, Dribbble, or an app on your phone.
- **Pick flows that stretch you.** Prefer ones with something new for you: a custom layout, a form with validation, a bottom sheet, a carousel, an animation, a list that filters and sorts, a multi-step wizard.
- **Spread out.** Work across several categories rather than ten versions of the same screen.
- **You name the categories.** Use Mobbin's (Account Management, Commerce & Finance, Content, Social…) or your own.

## Workflow for each flow

1. **Branch:** `git switch -c flow/<name>`
2. **Create:** `bun run flow:new`. Choose the reference, category and name; you get a working two-screen flow.
3. **Build:** `cd apps/runtime && flutter run` for hot reload on a phone or emulator. Start from `flow.dart`; add one file per screen in `screens/`.
4. **Check it on the site:** `bun run dev`, then open the flow at http://localhost:3000/flows. Try the phone, tablet and laptop frames, and light and dark mode.
5. **Gallery images:** `bun run build:embed`, then `cd apps/runtime && bun run posters -- <category>/<flow>`.
6. **Finish:** set `draft: false` in `flow.yaml`, write `notes:` if there's something worth explaining.
7. **Pull request** to `main`. Merging deploys it.

## Definition of done

- [ ] The screens match the reference closely: layout, spacing, typography, colours, icons.
- [ ] Navigation works forwards and back; the last screen restarts the flow or returns sensibly.
- [ ] Forms validate input and show errors; buttons have pressed and disabled states where it makes sense.
- [ ] Nothing overflows on a small phone (320 px wide) or looks stretched on a tablet.
- [ ] Light and dark mode both look right, or the flow deliberately uses one.
- [ ] Mock data lives in `data/`, images in `assets/`: no hard-coded network images that might disappear.
- [ ] `flow.yaml` has a clear one-sentence description and the reference link.
- [ ] Gallery images captured and committed.
- [ ] The git hooks pass (they run `flutter analyze` and the tests for you).
- [ ] `draft: false`.

## Rules

- Everything for a flow stays in its folder. Don't import from other flows.
- Packages must support web (the site runs your flows in the browser). Add them with `flutter pub add`.
- Don't edit anything in `apps/www`: the site follows your flow folders on its own.
- One flow per pull request.

## Skills to cover over the whole assignment

Layouts (`Row`, `Column`, `Stack`, `Expanded`, slivers) · theming and typography · forms and validation · lists, grids and search · navigation and passing data between screens · bottom sheets, dialogs and snack bars · animations and transitions · state shared across screens · responsive layouts · images and assets · accessibility (labels, contrast, tap targets).
