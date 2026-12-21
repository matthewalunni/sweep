# Sweep privacy policy

_Last updated: 21 December 2026_

Sweep is a Chrome extension that closes duplicate tabs and groups the rest of a window by when you last viewed each tab. Everything it does happens on your computer.

## What Sweep reads

- **Your open tabs** (their addresses, titles, icons, and when you last viewed them), to find duplicates and decide which group each tab goes in.
- **Your tab groups' names**, so it can recognise the Today, This week and Older groups it made earlier and leave your other groups alone.
- **Your Chrome history**, but only for the pages open in the current window. When you open Sweep's popup or sweep, it looks up the visits to each of those pages and uses only how many there are, to put the pages you visit most first in each group. It doesn't keep the visit records or look at any other part of your history.

## What Sweep stores

After a sweep, Sweep saves a record of that sweep with Chrome's extension storage, on your computer, so that **Undo** can reopen what it closed. The record holds the addresses of the tabs Sweep could move in that window (not pinned tabs or tabs in your own groups), the title, address and icon address of each tab it closed, the window's ID, how many tabs it grouped, and the time of the sweep. Only the most recent sweep is kept: the next sweep replaces it, and Undo deletes it. Removing Sweep deletes it too. If you allow Sweep in Incognito, a sweep of an Incognito window is saved the same way, until the next sweep or Undo replaces or deletes it.

## What Sweep sends

Nothing. Sweep has no server, no analytics and no tracking, and it doesn't send your tabs, history or anything else anywhere. The only network requests it causes are the popup loading the icons of the tabs it lists (the duplicates it will close or has closed) from each site's own icon address, and Undo reopening the pages it closed. None of these go to a server run by Sweep.

## Sharing

Sweep doesn't sell, share or transfer any data, because none leaves your computer.

## Changes

If this policy changes, the new version will be posted here with a new date, and the history of changes is visible in this repository.

## Contact

Questions? Open an issue at https://github.com/matthewalunni/sweep/issues.
