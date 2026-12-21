import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeChrome } from './fake-chrome.js';
import { sweepWindow, undoLastSweep, getLastSweep } from '../src/sweep.js';

const DAY = 864e5;
const now = Date.now();
let fake;
const setup = (opts) => {
  fake = fakeChrome(opts);
  globalThis.chrome = fake.chrome;
};
const groupTitles = (windowId = 1) =>
  fake.state.tabs.filter((t) => t.windowId === windowId).map((t) => fake.state.groups.find((g) => g.id === t.groupId)?.title ?? null);

beforeEach(() => setup({
  tabs: [
    { url: 'https://a.com/', lastAccessed: now - 10 * DAY },
    { url: 'https://b.com/', lastAccessed: now - 2 * DAY },
    { url: 'https://a.com/#top', lastAccessed: now - 20 * DAY },
    { url: 'https://c.com/', lastAccessed: now, active: true },
  ],
}));

test('sweep closes duplicates and undo puts everything back in order', async () => {
  const before = fake.urls();
  await sweepWindow(1);
  assert.deepEqual(fake.urls().sort(), ['https://a.com/', 'https://b.com/', 'https://c.com/']);
  assert.ok(fake.state.groups.length > 0);

  await undoLastSweep(1);
  assert.deepEqual(fake.urls(), before);
  assert.deepEqual(groupTitles(), [null, null, null, null]);
  assert.equal(await getLastSweep(1), null);
});

test('the tab you are on goes in Today even if it was last activated long ago', async () => {
  setup({ tabs: [{ url: 'https://old.com/', active: true, lastAccessed: now - 30 * DAY }, { url: 'https://x.com/', lastAccessed: now - 30 * DAY }] });
  await sweepWindow(1);
  assert.deepEqual(groupTitles(), ['Today', 'Older']);
});

test('a second sweep that closes nothing keeps the first sweep undoable', async () => {
  const before = fake.urls();
  await sweepWindow(1);
  await sweepWindow(1);
  const last = await getLastSweep(1);
  assert.equal(last.closed.length, 1);
  await undoLastSweep(1);
  assert.deepEqual(fake.urls(), before);
  assert.deepEqual(groupTitles(), [null, null, null, null]);
});

test('undo records are per window', async () => {
  fake.state.windows.push({ id: 2, type: 'normal' });
  fake.state.tabs.push({ ...fake.state.tabs[0], id: 99, windowId: 2, url: 'https://z.com/' });
  await sweepWindow(1);
  assert.equal(await getLastSweep(2), null);
  await undoLastSweep(2); // nothing to undo there
  assert.ok((await getLastSweep(1)).closed.length === 1);
  assert.deepEqual(fake.urls(2), ['https://z.com/']);
});

test('undo leaves alone tabs pinned or put in your own group since the sweep', async () => {
  await sweepWindow(1);
  const b = fake.state.tabs.find((t) => t.url === 'https://b.com/');
  b.groupId = 777;
  fake.state.groups.push({ id: 777, windowId: 1, title: 'Mine' });
  await undoLastSweep(1);
  assert.equal(b.groupId, 777);
});

test('if grouping fails part way, the closed tabs can still be undone', async () => {
  fake.state.failOn = 'group';
  await assert.rejects(sweepWindow(1));
  assert.equal((await getLastSweep(1)).closed[0].url, 'https://a.com/#top');
  fake.state.failOn = null;
  await undoLastSweep(1);
  assert.equal(fake.urls().length, 4);
});

test('undoing twice does not reopen pages twice', async () => {
  await sweepWindow(1);
  await undoLastSweep(1);
  await undoLastSweep(1);
  assert.equal(fake.urls().length, 4);
});

test('only normal windows are swept', async () => {
  fake.state.windows[0].type = 'popup';
  await assert.rejects(sweepWindow(1), /normal browser windows/);
  assert.equal(fake.urls().length, 4);
});
