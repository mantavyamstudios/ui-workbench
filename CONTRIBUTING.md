# Contributing

Thanks for helping improve Enterprise UI Playground.

## Reporting bugs and requesting flows

Open an <!-- identity:issues-link -->[issue](https://github.com/mantavyamstudios/ui-workbench/issues/new)<!-- /identity:issues-link --> with:

- the flow's name and URL,
- the device frame you used (phone, tablet or laptop) and your browser,
- what you expected and what happened instead.

Requests for new flows are welcome as issues too.

## Making a change

1. Create a branch from `main`.
2. Set up the project as described in the [README](./README.md#get-started).
3. Make your change:
   - **A flow:** `bun run flow:new`, then build its screens in `apps/runtime/lib/flows/<category>/<flow>/`. See [Build a flow](./README.md#build-a-flow).
   - **The site:** `apps/www`. Flow data on the site is generated; change the flow folder, not the site.
4. Commit. The git hooks sync generated files, then check flows and identity on commit, and run `flutter analyze`, the tests and the type check on push.
5. Open a pull request describing what changed and why, with screenshots for visual changes.

By contributing, you agree that your contribution is covered by the repository's [license](./LICENSE.md).
