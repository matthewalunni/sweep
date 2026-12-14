# Sweep

A Chrome extension that tidies the current window in one click:

- **Closes duplicate tabs.** It keeps the copy you looked at most recently. Pages that differ only by a `#anchor` count as duplicates. App routes like Gmail's `#inbox/…` are treated as different pages.
- **Groups everything else by when you last viewed it:** **Today** (open), **This week** and **Older** (both folded). Within each group, the pages you visit most often come first, based on Chrome history.
- **Undo** reopens what the last sweep closed and takes the tabs back out of their groups.

It never touches pinned tabs, the tab you're on, tabs playing audio, or tab groups you made yourself. Nothing leaves your machine.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Pin Sweep to the toolbar, or press **Alt+Shift+S** (Option+Shift+S on a Mac). You can change the shortcut at `chrome://extensions/shortcuts`.

Requires Chrome 121 or newer.

## Develop

```
npm test   # unit tests for the planning logic (src/logic.js)
```

`src/logic.js` decides what to close and how to group tabs, using plain data. `src/sweep.js` applies that plan through the Chrome APIs. `background.js` runs sweeps from the popup and from the keyboard shortcut.
