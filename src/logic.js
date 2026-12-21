// Pure planning logic for Sweep. No Chrome APIs here, so it can be unit tested.

export const BUCKETS = [
  { key: 'today', title: 'Today', color: 'green', collapsed: false },
  { key: 'week', title: 'This week', color: 'blue', collapsed: true },
  { key: 'older', title: 'Older', color: 'grey', collapsed: true },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Two tabs are the same page when their URLs match after this.
// A plain anchor (#gallery) is dropped; a hash route (#inbox/abc) is a
// different page inside an app, so it is kept.
export function normalizeUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (!parsed.hash) return url;
  let fragment = parsed.hash.slice(1);
  try {
    fragment = decodeURIComponent(fragment);
  } catch {
    // Malformed escape: judge the raw text.
  }
  if (fragment.includes('/')) return url;
  parsed.hash = '';
  return parsed.toString();
}

export function bucketFor(lastAccessed, now) {
  if (typeof lastAccessed !== 'number') return 'older';
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  if (lastAccessed >= midnight.getTime()) return 'today';
  if (lastAccessed >= now - WEEK_MS) return 'week';
  return 'older';
}

const recency = (tab) => (typeof tab.lastAccessed === 'number' ? tab.lastAccessed : 0);

export function planSweep(tabs, { now, visitCounts, sweepGroupIds }) {
  const inUserGroup = (tab) => tab.groupId !== -1 && !sweepGroupIds.has(tab.groupId);
  const isProtected = (tab) => tab.pinned || tab.audible || tab.active || inUserGroup(tab);

  const byPage = new Map();
  for (const tab of tabs) {
    const key = normalizeUrl(tab.url);
    if (!byPage.has(key)) byPage.set(key, []);
    byPage.get(key).push(tab);
  }

  const close = [];
  const survivors = [];
  for (const copies of byPage.values()) {
    const kept = copies.filter(isProtected);
    if (kept.length === 0) {
      kept.push(copies.reduce((best, tab) => (recency(tab) > recency(best) ? tab : best)));
    }
    for (const tab of copies) (kept.includes(tab) ? survivors : close).push(tab);
  }

  const buckets = { today: [], week: [], older: [] };
  const visits = (tab) => visitCounts.get(tab.url) ?? 0;
  const groupable = survivors
    .filter((tab) => !tab.pinned && !inUserGroup(tab))
    .sort((a, b) => visits(b) - visits(a) || recency(b) - recency(a));
  // The tab you're on always goes in Today: a folded group would hide it.
  for (const tab of groupable) buckets[tab.active ? 'today' : bucketFor(tab.lastAccessed, now)].push(tab.id);

  return { close: close.map((tab) => tab.id), buckets };
}
