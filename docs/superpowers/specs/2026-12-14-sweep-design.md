# Sweep — design

Date: 2026-12-14
Status: draft, awaiting approval

## Intent

Matt keeps ~30 tabs in one window. Many are duplicates (same page open 2–3
times, the same artifact at different `#anchors`, older copies of a daily
brief), and the rest pile up until the useful ones are hard to find. Sweep is a
one-click Chrome extension that closes the duplicates and folds the rest into
groups by age, so recent tabs stay in front and stale ones are easy to close
together.

## Goals

- One click (toolbar button or keyboard shortcut) cleans the current window.
- Close duplicate tabs, keeping the copy you looked at most recently.
- Put the remaining tabs into Chrome tab groups by when you last viewed them:
  **Today** (expanded), **This week** (collapsed), **Older** (collapsed).
- Use how often you visit a page (Chrome history visit count) to order tabs
  inside each group: most-visited first.
- Undo the last sweep.

## Non-goals

- No AI or any network calls. Everything stays on the machine.
- No topic or site grouping (decided: age buckets only).
- No automatic sweeping on a timer.
- No Chrome Web Store release for now: loaded unpacked.

## Anti-goals (failure even if it "works")

- Closing a tab Matt still needed without a way back.
- Merging tabs that are really different pages (e.g. two Gmail threads).
- Messing up tab groups Matt made himself.

## Approaches considered

- **A. Reorder the tab strip by last viewed.** Simple, but 30 tabs stay 30
  visible tabs. Rejected.
- **B. Collapsible tab groups by age.** Chosen by Matt.
- **Grouping by topic using AI.** Rejected by Matt: he does not want AI sorting.

## Behaviour

### Duplicates

1. Normalize each tab's URL: drop the `#fragment` **unless** it looks like an
   app route (contains `/` after URL-decoding, e.g. Gmail `#inbox/…`,
   `review.lab/#loop%2F…`). Everything else in the URL is kept.
2. Tabs with the same normalized URL are duplicates. Keep the one with the
   latest `lastAccessed`. Close the others.
3. Never close: pinned tabs, the active tab (it is always the survivor),
   audible tabs, tabs inside groups Matt made.

On Matt's current window (32 tabs) this closes ~9: the 3× YouTube home pages,
the repeated lab pages, the extra Paperdeck tabs and the older Nightshift briefs.

### Age groups

- Bucket by `tab.lastAccessed`: Today = since local midnight; This week =
  within the last 7 days; Older = before that.
- Within a group, order by history visit count (`chrome.history.getVisits`/
  `search`), most visits first, then by most recently viewed.
- Group order left to right: Today, This week, Older. Pinned tabs stay at the far left.
- Sweep's groups are recognized by their titles and reused on the next sweep.
  Groups Matt made himself are left untouched, along with their tabs.
- Empty buckets get no group.

### Undo

Before each sweep, save the closed tabs' URLs and the original tab order in
`chrome.storage.local`. The popup's **Undo** reopens the closed tabs and
ungroups Sweep's groups. Only the most recent sweep can be undone.

### UI

Popup with a **Sweep** button, a result line ("Closed 9 duplicates · 23 tabs in
3 groups") and **Undo**. Keyboard shortcut: Alt+Shift+S (changeable in
`chrome://extensions/shortcuts`).

## Constraints

- Manifest V3, plain JavaScript, no build step, no dependencies.
- Permissions: `tabs`, `tabGroups`, `storage`, `history`.
- Needs Chrome 121+ for `tab.lastAccessed`.
- Lives at `~/Documents/Projects/sweep` as its own repo.

## Left to the builder

- Group colours.
- Popup styling.
- Test approach for the pure logic (URL normalization, bucketing, survivor
  choice) vs. manual testing of the Chrome API calls.
