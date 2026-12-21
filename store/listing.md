# Chrome Web Store listing

Text and answers for the Developer Dashboard, ready to paste. Upload the zip from `npm run package` and the images in this folder.

## Store listing tab

**Name:** Sweep

**Summary** (132 characters at most). The dashboard takes this from `description` in `manifest.json`, which already holds this text:

> Close duplicate tabs and fold the rest into Today, This week and Older groups, in one click. Undo anytime.

**Category:** Productivity › Workflow & Planning

**Language:** English

**Description:**

```
Too many tabs? Sweep tidies the current window in one click.

• Closes duplicate tabs. It keeps the tab you're on, a pinned copy, or a copy in one of your own groups; otherwise, the copy you looked at most recently. Pages that differ only by a #anchor count as duplicates. Addresses whose # part contains a slash (like #inbox/…) are treated as different pages.
• Groups everything else by when you last viewed it: Today (left open), This week and Older (both folded away). Within each group, the pages you visit most often come first.
• Shows you what it will do before you sweep: how many duplicates it will close, and how many tabs land in each group.
• Undo reopens what your sweeps of the window closed and takes the tabs back out of their groups.

Sweep never closes the tab you're on or tabs playing audio, and never moves pinned tabs or tabs in groups you made yourself. (It knows its own groups by name, so a group of yours called Today, This week or Older counts as one of Sweep's.)

Run it from the toolbar button or with a keyboard shortcut (Alt+Shift+S by default, Option+Shift+S on a Mac). You can change the shortcut at chrome://extensions/shortcuts.

Private by design: Sweep has no server and no analytics. Your tabs and history never leave your computer.

Source code: https://github.com/matthewalunni/sweep
```

**Store icon:** `icons/icon-128.png`

**Screenshots** (1280×800):
1. `store/screenshot-1-preview.png`: the popup's preview before a sweep
2. `store/screenshot-2-undo.png`: the popup after a sweep, with Undo
3. `store/screenshot-3-welcome.png`: the welcome tab shown on install

Small and marquee promo tiles are optional, so they're left out for now.

## Privacy practices tab

**Single purpose:**

> Sweep tidies the tabs in the current browser window: it closes duplicate tabs and sorts the rest into tab groups by when they were last viewed, with a one-click undo.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `tabs` | Sweep reads the address, title and last-viewed time of each tab in the current window to find duplicates and decide which group each tab belongs in, shows them in its preview, closes the duplicates, and reopens them on Undo. |
| `tabGroups` | Sweep creates and folds its Today, This week and Older groups, reads group names to recognise its groups from an earlier sweep so it can take their tabs out and rebuild them, leaves the user's other groups alone, and removes its groups on Undo. |
| `storage` | Sweep keeps a record of each window's most recent sweep in memory (`chrome.storage.session`, never written to disk) so Undo can reopen closed tabs and restore the original order. Undo, closing the window, or quitting Chrome deletes it. |
| `history` | When the popup opens or a sweep runs, Sweep calls `chrome.history.getVisits` for the address of each tab in the current window and uses only the number of visits, to put the most visited pages first within each group. It doesn't keep the visit records or query any other history. No narrower permission gives visit counts. |

**Remote code:** No, I am not using remote code. All code is in the package.

**Data usage.** Tick **Web history**. Sweep reads visit counts and open tab addresses but keeps them on the device. Ticking it is the cautious choice, because reviewers may treat reading history as handling it. Then tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://github.com/matthewalunni/sweep/blob/main/PRIVACY.md

## Distribution tab

**Payments:** Free. **Visibility:** Public. **Regions:** All regions.

## Before each upload

1. Bump `version` in `manifest.json`. The store rejects a version it has already seen.
2. Run `npm test` and `npm run package`.
3. Upload `dist/sweep-<version>.zip`.
