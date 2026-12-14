import { sweepWindow, undoLastSweep, getLastSweep } from './src/sweep.js';

// One sweep or undo at a time, whether it came from the popup or the shortcut.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

async function status(summary) {
  const last = await getLastSweep();
  return { ok: true, summary: summary ?? last?.summary ?? '', canUndo: Boolean(last) };
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  const run = {
    sweep: () => serial(() => sweepWindow(message.windowId)).then(status),
    undo: () => serial(() => undoLastSweep()).then(status),
    status: () => status(),
  }[message.type];
  if (!run) return false;
  run().then(reply, (err) => reply({ ok: false, error: String(err?.message ?? err) }));
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'run-sweep') return;
  const win = await chrome.windows.getLastFocused();
  serial(() => sweepWindow(win.id)).catch((err) => console.error('Sweep failed', err));
});
