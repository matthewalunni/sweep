# Sweep

A Chrome extension that tidies the current window in one click:

- **Closes duplicate tabs.** It keeps the tab you're on, a pinned copy, or a copy in one of your own groups; otherwise, the copy you looked at most recently. Pages that differ only by a `#anchor` count as duplicates. Addresses whose `#` part contains a slash, like Gmail's `#inbox/…`, are treated as different pages.
- **Groups everything else by when you last viewed it:** **Today** (open), **This week** and **Older** (both folded). Within each group, the pages you visit most often come first, based on Chrome history.
- **Undo** puts the window back how it was before you started sweeping it: it reopens what the sweeps since the last Undo closed and takes the tabs back out of their groups. Undo lasts until you close the window or quit Chrome.

It never closes the tab you're on or tabs playing audio, and never moves pinned tabs or tabs in groups you made yourself. (It knows its own groups by name, so a group of yours called Today, This week or Older counts as one of Sweep's.) Nothing leaves your machine: see the [privacy policy](PRIVACY.md).

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder. To try exactly what ships, run `npm run package` and load an unzipped copy of `dist/sweep-<version>.zip` instead.
3. A welcome tab opens. It shows how to pin Sweep and which keyboard shortcut it got. The usual one is **Alt+Shift+S** (Option+Shift+S on a Mac). If another extension already has that, Chrome leaves Sweep without one, and the popup offers **Set one**.

Requires Chrome 121 or newer.

## Develop

```
npm test          # unit tests (src/logic.js, src/shortcut.js)
npm run package   # builds dist/sweep-<version>.zip for the Chrome Web Store or a release
```

`npm run package` needs Node 22.2 or newer. It zips only the files the extension uses, and fails if a page, script or icon the extension refers to is missing from the zip. When you add a new top-level page, add it to `TOP_LEVEL` in `scripts/package.mjs`. Bump `version` in `manifest.json` before each store upload.

Text, permission justifications and screenshots for the Chrome Web Store listing are in [`store/`](store/listing.md).

`src/logic.js` decides what to close and how to group tabs, using plain data. `src/sweep.js` applies that plan through the Chrome APIs. `background.js` runs sweeps from the popup and from the keyboard shortcut.
