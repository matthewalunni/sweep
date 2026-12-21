import { previewWindow, sweepWindow, undoLastSweep, getLastSweep } from './src/sweep.js';

// One sweep or undo at a time, whether it came from the popup or the shortcut.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

// Every popup request answers with a fresh picture of the window.
async function state(windowId) {
  const [preview, last] = await Promise.all([previewWindow(windowId), getLastSweep()]);
  return { ok: true, preview, last };
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  const { type, windowId } = message;
  const run = {
    preview: () => state(windowId),
    sweep: () => serial(() => sweepWindow(windowId)).then(() => state(windowId)),
    undo: () => serial(() => undoLastSweep()).then(() => state(windowId)),
  }[type];
  if (!run) return false;
  run().then(reply, (err) => reply({ ok: false, error: String(err?.message ?? err) }));
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'run-sweep') return;
  const win = await chrome.windows.getLastFocused();
  serial(() => sweepWindow(win.id)).catch((err) => console.error('Sweep failed', err));
});

// First install: show what Sweep does, how to pin it, and which shortcut it got.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) {
    chrome.tabs.create({ url: 'welcome.html' });
  }
});
