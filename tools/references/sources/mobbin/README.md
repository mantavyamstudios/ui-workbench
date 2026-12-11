# Mobbin reference source

Optional add-on for `bun run flow:new`: choose **Browse Mobbin** to pick a category, then a flow, then one app's version of it from [mobbin.com/explore/mobile/flows](https://mobbin.com/explore/mobile/flows). The chosen design opens in your browser, and the new flow gets Mobbin's category and flow name as suggestions and the link in `flow.yaml`.

- **Runs in a browser window you can see**, started like a normal launch (no automation bars), with its own saved profile in `.cache/mobbin-browser/` (gitignored). If Mobbin asks you to log in, log in there once. It uses Chrome, Edge or Brave if installed, otherwise Playwright's Chromium or Firefox; `MOBBIN_BROWSER` chooses.
- **Side by side**: the browser takes the right half of the screen and, on macOS, the app you ran the command from takes the left half (macOS may ask once to allow it). `MOBBIN_LAYOUT=browser` moves only the browser; `MOBBIN_LAYOUT=off` moves nothing.
- **Reads only the pages you browse**, and saves only the app name and link. Every run reads Mobbin live with the browser's cache off, so new categories, flows and apps show up; only the login is kept.
- **Use Mobbin within its terms of service.** This add-on is a convenience for your own browsing, not a scraper.

## When Mobbin changes

```bash
bun run ref:check mobbin
```

prints what it found, or which step broke. Every assumption about Mobbin's pages is in `selectors.mts`: fix it there. Until then `flow:new` falls back to "Paste a link", so nothing else stops working.

## Removing it

Delete this folder (`tools/references/sources/mobbin`). `flow:new` stops offering it; nothing else depends on it.
