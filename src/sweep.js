// Applies a sweep plan to a real Chrome window, previews one, and undoes the last one.
import { planSweep, BUCKETS } from './logic.js';

const SWEEP_TITLES = new Set(BUCKETS.map((b) => b.title));

async function visitCountsFor(urls) {
  const counts = new Map();
  await Promise.all(
    [...new Set(urls)].map(async (url) => {
      try {
        counts.set(url, (await chrome.history.getVisits({ url })).length);
      } catch {
        counts.set(url, 0);
      }
    }),
  );
  return counts;
}

// A tab as the popup shows it.
const brief = (tab) => ({ title: tab.title || tab.url, url: tab.url, favIconUrl: tab.favIconUrl || '' });

async function readWindow(windowId) {
  const [tabs, groups] = await Promise.all([
    chrome.tabs.query({ windowId }),
    chrome.tabGroups.query({ windowId }),
  ]);
  const sweepGroupIds = new Set(groups.filter((g) => SWEEP_TITLES.has(g.title)).map((g) => g.id));
  const visitCounts = await visitCountsFor(tabs.map((t) => t.url));
  const plan = planSweep(tabs, { now: Date.now(), visitCounts, sweepGroupIds });
  return { tabs, sweepGroupIds, plan };
}

export async function previewWindow(windowId) {
  const { tabs, plan } = await readWindow(windowId);
  const byId = new Map(tabs.map((t) => [t.id, t]));
  const grouped = BUCKETS.reduce((n, b) => n + plan.buckets[b.key].length, 0);
  return {
    tabCount: tabs.length,
    closing: plan.close.map((id) => brief(byId.get(id))),
    buckets: Object.fromEntries(BUCKETS.map((b) => [b.key, plan.buckets[b.key].length])),
    grouped,
    untouched: tabs.length - plan.close.length - grouped,
  };
}

// Undo records: one per window, in chrome.storage.session. That storage lives
// in memory only, so nothing (Incognito tabs included) is written to disk, and
// it is cleared when Chrome quits, which is right because tab and window ids
// don't survive a restart.
const recordKey = (windowId) => `sweep:${windowId}`;
const saveRecord = (record) => chrome.storage.session.set({ [recordKey(record.windowId)]: record });
export const forgetWindow = (windowId) => chrome.storage.session.remove(recordKey(windowId));

export async function getLastSweep(windowId) {
  const key = recordKey(windowId);
  return (await chrome.storage.session.get(key))[key] ?? null;
}

// The ids from `ids` that are still open in the window. Tabs can close while
// a sweep runs, and Chrome rejects a whole call if one id is gone.
async function stillOpen(windowId, ids) {
  const open = new Set((await chrome.tabs.query({ windowId })).map((t) => t.id));
  return ids.filter((id) => open.has(id));
}

export async function sweepWindow(windowId) {
  const win = await chrome.windows.get(windowId);
  if (win.type !== 'normal') throw new Error('Sweep only works in normal browser windows');

  const { tabs, sweepGroupIds, plan } = await readWindow(windowId);
  const closedIds = new Set(plan.close);
  const ordered = BUCKETS.flatMap((b) => plan.buckets[b.key]);

  // Save what Undo needs before changing anything, so a failure part way
  // through still leaves a way back. A sweep that closes nothing keeps the
  // earlier record's closed tabs and order, so sweeping twice doesn't lose them.
  const previous = await getLastSweep(windowId);
  const record = previous && closedIds.size === 0
    ? { ...previous, groupIds: [], grouped: ordered.length, at: Date.now() }
    : {
        windowId,
        // The original order of the tabs Sweep may move (unpinned, not in the user's own groups).
        order: tabs
          .filter((t) => !t.pinned && (t.groupId === -1 || sweepGroupIds.has(t.groupId)))
          .map((t) => ({ id: t.id, url: t.url, closed: closedIds.has(t.id) })),
        closed: tabs.filter((t) => closedIds.has(t.id)).map(brief),
        groupIds: [],
        grouped: ordered.length,
        at: Date.now(),
      };
  await saveRecord(record);

  if (plan.close.length) await chrome.tabs.remove(plan.close);

  const inOldGroups = tabs.filter((t) => sweepGroupIds.has(t.groupId) && !closedIds.has(t.id)).map((t) => t.id);
  const toUngroup = await stillOpen(windowId, inOldGroups);
  if (toUngroup.length) await chrome.tabs.ungroup(toUngroup);

  const toMove = await stillOpen(windowId, ordered);
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  if (toMove.length) await chrome.tabs.move(toMove, { index: pinnedCount });

  for (const bucket of BUCKETS) {
    const tabIds = await stillOpen(windowId, plan.buckets[bucket.key]);
    if (!tabIds.length) continue;
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId } });
    record.groupIds.push(groupId);
    await saveRecord(record);
    await chrome.tabGroups.update(groupId, {
      title: bucket.title,
      color: bucket.color,
      collapsed: bucket.collapsed,
    });
  }
}

export async function undoLastSweep(windowId) {
  const last = await getLastSweep(windowId);
  if (!last) return;
  // Forget the record first: if reopening fails part way, a retry must not
  // open the same pages twice.
  await forgetWindow(windowId);

  const tabs = await chrome.tabs.query({ windowId });
  const ours = new Set(last.groupIds);
  const inOurGroups = tabs.filter((t) => ours.has(t.groupId)).map((t) => t.id);
  if (inOurGroups.length) await chrome.tabs.ungroup(inOurGroups);

  // Put back tabs that are still where Sweep left them. Leave alone any the
  // user has since pinned or moved into a group of their own.
  const movable = new Set(
    tabs.filter((t) => !t.pinned && (t.groupId === -1 || ours.has(t.groupId))).map((t) => t.id),
  );
  const restored = [];
  for (const entry of last.order) {
    if (entry.closed) {
      restored.push((await chrome.tabs.create({ windowId, url: entry.url, active: false })).id);
    } else if (movable.has(entry.id)) {
      restored.push(entry.id);
    }
  }
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  const toMove = await stillOpen(windowId, restored);
  if (toMove.length) await chrome.tabs.move(toMove, { index: pinnedCount });
}
