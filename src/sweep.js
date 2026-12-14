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

export async function sweepWindow(windowId) {
  const { tabs, sweepGroupIds, plan } = await readWindow(windowId);

  // Remember enough to undo: closed pages and the original order of the
  // tabs Sweep is allowed to move (unpinned, not in the user's own groups).
  const closedIds = new Set(plan.close);
  const movable = tabs.filter((t) => !t.pinned && (t.groupId === -1 || sweepGroupIds.has(t.groupId)));
  const order = movable.map((t) => ({ id: t.id, url: t.url, closed: closedIds.has(t.id) }));
  const closed = tabs.filter((t) => closedIds.has(t.id)).map(brief);

  if (plan.close.length) await chrome.tabs.remove(plan.close);

  const survivorsInSweepGroups = tabs
    .filter((t) => sweepGroupIds.has(t.groupId) && !closedIds.has(t.id))
    .map((t) => t.id);
  if (survivorsInSweepGroups.length) await chrome.tabs.ungroup(survivorsInSweepGroups);

  const ordered = BUCKETS.flatMap((b) => plan.buckets[b.key]);
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  if (ordered.length) await chrome.tabs.move(ordered, { index: pinnedCount });

  for (const bucket of BUCKETS) {
    const tabIds = plan.buckets[bucket.key];
    if (!tabIds.length) continue;
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId } });
    await chrome.tabGroups.update(groupId, {
      title: bucket.title,
      color: bucket.color,
      collapsed: bucket.collapsed,
    });
  }

  await chrome.storage.local.set({
    lastSweep: { windowId, order, closed, grouped: ordered.length, at: Date.now() },
  });
}

export async function getLastSweep() {
  const last = (await chrome.storage.local.get('lastSweep')).lastSweep;
  return last?.closed ? last : null; // ignore records saved by v0.1
}

export async function undoLastSweep() {
  const last = await getLastSweep();
  if (!last) return;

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
  for (const entry of last.order) {
    if (entry.closed) {
      restored.push((await chrome.tabs.create({ windowId, url: entry.url, active: false })).id);
    } else if (liveIds.has(entry.id)) {
      restored.push(entry.id);
    }
  }
  const pinnedCount = tabs.filter((t) => t.pinned).length;
  if (restored.length) await chrome.tabs.move(restored, { index: pinnedCount });

  await chrome.storage.local.remove('lastSweep');
}
