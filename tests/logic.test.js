import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, bucketFor, planSweep, BUCKETS } from '../src/logic.js';

const tab = (id, url, extra = {}) => ({
  id, url, lastAccessed: id, pinned: false, audible: false, active: false, groupId: -1, ...extra,
});
const opts = (extra = {}) => ({ now: Date.now(), visitCounts: new Map(), sweepGroupIds: new Set(), ...extra });

test('normalizeUrl drops plain anchors', () => {
  assert.equal(normalizeUrl('https://a.com/x#gallery'), 'https://a.com/x');
  assert.equal(normalizeUrl('https://a.com/x?q=1#print'), 'https://a.com/x?q=1');
});

test('normalizeUrl keeps hash routes', () => {
  assert.equal(normalizeUrl('https://mail.google.com/#inbox/abc'), 'https://mail.google.com/#inbox/abc');
  assert.equal(normalizeUrl('http://review.lab/#loop%2Fx'), 'http://review.lab/#loop%2Fx');
});

test('normalizeUrl leaves odd urls alone', () => {
  assert.equal(normalizeUrl('chrome://newtab/'), 'chrome://newtab/');
  assert.equal(normalizeUrl('not a url'), 'not a url');
  assert.equal(normalizeUrl('https://a.com/#%E0%A4%A'), 'https://a.com/');
});

test('bucketFor', () => {
  const now = new Date(2026, 11, 14, 15, 0).getTime();
  assert.equal(bucketFor(new Date(2026, 11, 14, 9, 0).getTime(), now), 'today');
  assert.equal(bucketFor(new Date(2026, 11, 13, 23, 0).getTime(), now), 'week');
  assert.equal(bucketFor(now - 8 * 864e5, now), 'older');
  assert.equal(bucketFor(undefined, now), 'older');
});

test('keeps the most recently viewed copy', () => {
  const tabs = [
    tab(1, 'https://youtube.com/', { lastAccessed: 1 }),
    tab(2, 'https://youtube.com/', { lastAccessed: 3 }),
    tab(3, 'https://youtube.com/', { lastAccessed: 2 }),
  ];
  const plan = planSweep(tabs, opts());
  assert.deepEqual(plan.close.sort(), [1, 3]);
});

test('anchor variants collapse to one', () => {
  const tabs = [tab(1, 'https://c.ai/a#gallery'), tab(2, 'https://c.ai/a#print'), tab(3, 'https://c.ai/a')];
  const plan = planSweep(tabs, opts());
  assert.equal(plan.close.length, 2);
  assert.ok(!plan.close.includes(3));
});

test('pinned copy stays, unpinned newer copy closes, pinned not bucketed', () => {
  const tabs = [tab(1, 'https://a.com/', { pinned: true, lastAccessed: 1 }), tab(2, 'https://a.com/', { lastAccessed: 9 })];
  const plan = planSweep(tabs, opts());
  assert.deepEqual(plan.close, [2]);
  assert.ok(!Object.values(plan.buckets).flat().includes(1));
});

test('active tab survives even if older', () => {
  const tabs = [tab(1, 'https://a.com/', { active: true, lastAccessed: 1 }), tab(2, 'https://a.com/', { lastAccessed: 9 })];
  assert.deepEqual(planSweep(tabs, opts()).close, [2]);
});

test('user group tab is protected and left out of buckets', () => {
  const tabs = [tab(1, 'https://a.com/', { groupId: 7, lastAccessed: 1 }), tab(2, 'https://a.com/', { lastAccessed: 9 })];
  const plan = planSweep(tabs, opts());
  assert.deepEqual(plan.close, [2]);
  assert.ok(!Object.values(plan.buckets).flat().includes(1));
});

test('tabs in sweep groups are treated as ungrouped', () => {
  const now = Date.now();
  const tabs = [tab(1, 'https://a.com/', { groupId: 9, lastAccessed: now - 1 }), tab(2, 'https://a.com/', { lastAccessed: now })];
  const plan = planSweep(tabs, opts({ now, sweepGroupIds: new Set([9]) }));
  assert.deepEqual(plan.close, [1]);
  assert.deepEqual(plan.buckets.today, [2]);
});

test('extra new tabs are duplicates', () => {
  const plan = planSweep([tab(1, 'chrome://newtab/'), tab(2, 'chrome://newtab/')], opts());
  assert.deepEqual(plan.close, [1]);
});

test('bucket order: visits first, then recency', () => {
  const now = Date.now();
  const tabs = [
    tab(1, 'https://b.com/', { lastAccessed: now - 10 }),
    tab(2, 'https://a.com/', { lastAccessed: now - 20 }),
    tab(3, 'https://c.com/', { lastAccessed: now - 5 }),
  ];
  const visitCounts = new Map([['https://a.com/', 5], ['https://b.com/', 1], ['https://c.com/', 1]]);
  assert.deepEqual(planSweep(tabs, opts({ now, visitCounts })).buckets.today, [2, 3, 1]);
});

test('missing lastAccessed goes to older', () => {
  const plan = planSweep([tab(1, 'https://a.com/', { lastAccessed: undefined })], opts());
  assert.deepEqual(plan.buckets.older, [1]);
});

test('BUCKETS titles', () => {
  assert.deepEqual(BUCKETS.map((b) => b.title), ['Today', 'This week', 'Older']);
  assert.deepEqual(BUCKETS.map((b) => b.collapsed), [false, true, true]);
});

test('planSweep puts the active tab in Today however long ago it was activated', () => {
  const now = Date.now();
  const plan = planSweep([tab(1, 'https://a.com/', { active: true, lastAccessed: now - 30 * 864e5 })], opts({ now }));
  assert.deepEqual(plan.buckets, { today: [1], week: [], older: [] });
});
