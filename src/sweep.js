// Applies a sweep plan to a real Chrome window, and undoes the last one.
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

function describe({ closed, grouped, groups }) {
  const dupes = `Closed ${closed} duplicate${closed === 1 ? '' : 's'}`;
  return `${dupes} · ${grouped} tab${grouped === 1 ? '' : 's'} in ${groups} group${groups === 1 ? '' : 's'}`;
}

export async function sweepWindow(windowId) {
  const [tabs, groups] = await Promise.all([
    chrome.tabs.query({ windowId }),
    chrome.tabGroups.query({ windowId }),
  ]);
  const sweepGroupIds = new Set(groups.filter((g) => SWEEP_TITLES.has(g.title)).map((g) => g.id));
  const visitCounts = await visitCountsFor(tabs.map((t) => t.url));
  const plan = planSweep(tabs, { now: Date.now(), visitCounts, sweepGroupIds });

  // Remember enough to undo: closed pages and the original order of the
  // tabs Sweep is allowed to move (unpinned, not in the user's own groups).
  const movable = tabs.filter((t) => !t.pinned && (t.groupId === -1 || sweepGroupIds.has(t.groupId)));
  const closedIds = new Set(plan.close);
  const lastSweep = {
    windowId,
    order: movable.map((t) => ({ id: t.id, url: t.url, closed: closedIds.has(t.id) })),
  };

  if (plan.close.length) await chrome.tabs.remove(plan.close);

  const survivorsInSweepGroups = tabs
    .filter((t) => sweepGroupIds.has(t.groupId) && !closedIds.has(t.id))
    .map((t) => t.id);
  if (survivorsInSweepGroups.length) await chrome.tabs.ungroup(survivorsInSweepGroups);

  const ordered = BUCKETS.flatMap((b) => plan.buckets[b.key]);
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  if (ordered.length) await chrome.tabs.move(ordered, { index: pinnedCount });

  let groupCount = 0;
  for (const bucket of BUCKETS) {
    const tabIds = plan.buckets[bucket.key];
    if (!tabIds.length) continue;
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId } });
    await chrome.tabGroups.update(groupId, {
      title: bucket.title,
      color: bucket.color,
      collapsed: bucket.collapsed,
    });
    groupCount += 1;
  }

  const summary = describe({ closed: plan.close.length, grouped: ordered.length, groups: groupCount });
  await chrome.storage.local.set({ lastSweep: { ...lastSweep, summary } });
  return summary;
}

export async function getLastSweep() {
  return (await chrome.storage.local.get('lastSweep')).lastSweep ?? null;
}

export async function undoLastSweep() {
  const last = await getLastSweep();
  if (!last) return 'Nothing to undo';

  let windowId = last.windowId;
  try {
    await chrome.windows.get(windowId);
  } catch {
    windowId = (await chrome.windows.getLastFocused()).id;
  }

  const [tabs, groups] = await Promise.all([
    chrome.tabs.query({ windowId }),
    chrome.tabGroups.query({ windowId }),
  ]);
  const sweepGroupIds = new Set(groups.filter((g) => SWEEP_TITLES.has(g.title)).map((g) => g.id));
  const inSweepGroups = tabs.filter((t) => sweepGroupIds.has(t.groupId)).map((t) => t.id);
  if (inSweepGroups.length) await chrome.tabs.ungroup(inSweepGroups);

  const liveIds = new Set(tabs.map((t) => t.id));
  const restored = [];
  let reopened = 0;
  for (const entry of last.order) {
    if (entry.closed) {
      const tab = await chrome.tabs.create({ windowId, url: entry.url, active: false });
      restored.push(tab.id);
      reopened += 1;
    } else if (liveIds.has(entry.id)) {
      restored.push(entry.id);
    }
  }
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  if (restored.length) await chrome.tabs.move(restored, { index: pinnedCount });

  await chrome.storage.local.remove('lastSweep');
  return `Reopened ${reopened} tab${reopened === 1 ? '' : 's'} and ungrouped`;
}
