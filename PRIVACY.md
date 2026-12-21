# Sweep privacy policy

_Last updated: 21 December 2026 (version 0.3)_

Sweep is a Chrome extension that closes duplicate tabs and groups the rest of a window by when you last viewed each tab. Everything it does happens on your computer.

## What Sweep reads

- **Your open tabs** (their addresses, titles, icons, and when you last viewed them), to find duplicates and decide which group each tab goes in.
- **Your tab groups' names**, so it can recognise the Today, This week and Older groups it made earlier and leave your other groups alone.
- **Your Chrome history**, but only for the pages open in the current window. When you open Sweep's popup or sweep, it looks up the visits to each of those pages and uses only how many there are, to put the pages you visit most first in each group. It doesn't keep the visit records or look at any other part of your history.

## What Sweep stores

After a sweep, Sweep keeps a record of it in Chrome's in-memory extension storage, so that **Undo** can reopen what it closed. It's never written to disk, Incognito windows included. The record holds the addresses of the tabs Sweep could move in that window (not pinned tabs or tabs in your own groups), the title, address and icon address of each tab it closed, the IDs of the window and of the groups it made, how many tabs it grouped, and the time of the sweep. Each window has at most one record, which builds up over repeated sweeps until you Undo. Undo deletes it, closing the window deletes it, and quitting Chrome or removing Sweep clears them all.

## What Sweep sends

Nothing. Sweep has no server, no analytics and no tracking, and it doesn't send your tabs, history or anything else anywhere. The only network requests it causes are the popup loading the icons of the tabs it lists (the duplicates it will close or has closed) from each site's own icon address, and Undo reopening the pages it closed. None of these go to a server run by Sweep.

## Sharing

Sweep doesn't sell, share or transfer any data, because none leaves your computer.

## Changes

If this policy changes, the new version will be posted here with a new date, and the history of changes is visible in this repository.

## Contact

Questions? Open an issue at https://github.com/matthewalunni/sweep/issues.
