import { sweepShortcut, renderShortcut, openShortcutSettings } from './src/shortcut.js';

const $ = (id) => document.getElementById(id);
const plan = $('plan');
const sweepBtn = $('sweep');
const undoBtn = $('undo');
const errorBox = $('error');
const lastBox = $('last');

let windowId;
let busy = false;

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function ago(at) {
  const seconds = Math.round((at - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (seconds > -60) return 'just now';
  if (seconds > -3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (seconds > -86400) return rtf.format(Math.round(seconds / 3600), 'hour');
  return rtf.format(Math.round(seconds / 86400), 'day');
}

function favicon(url) {
  if (url && /^(https?|data):/.test(url)) {
    const img = document.createElement('img');
    img.className = 'favicon';
    img.alt = '';
    img.src = url;
    img.addEventListener('error', () => img.replaceWith(favicon('')), { once: true });
    return img;
  }
  const blank = document.createElement('span');
  blank.className = 'favicon';
  return blank;
}

function fillTabList(list, tabs) {
  list.replaceChildren(
    ...tabs.map((tab) => {
      const li = document.createElement('li');
      const title = document.createElement('span');
      title.className = 'title';
      title.textContent = tab.title;
      li.title = `${tab.title}\n${tab.url}`;
      li.append(favicon(tab.favIconUrl), title);
      return li;
    }),
  );
}

function renderPreview(p) {
  $('tab-count').textContent = plural(p.tabCount, 'tab');

  const dupes = $('dupes');
  const none = p.closing.length === 0;
  dupes.classList.toggle('empty', none);
  if (none) dupes.open = false;
  $('dupes-label').textContent = none ? 'No duplicates' : 'Close duplicates';
  $('dupes-count').textContent = none ? '' : p.closing.length;
  fillTabList($('dupes-list'), p.closing);

  for (const key of ['today', 'week', 'older']) {
    $(`n-${key}`).textContent = p.buckets[key];
    $(`row-${key}`).classList.toggle('zero', p.buckets[key] === 0);
  }

  const untouched = $('untouched');
  untouched.hidden = p.untouched === 0;
  untouched.textContent = `${plural(p.untouched, 'pinned or grouped tab')} ${p.untouched === 1 ? 'stays where it is' : 'stay where they are'}.`;

  const nothing = none && p.grouped === 0;
  sweepBtn.disabled = busy || nothing;
  sweepBtn.textContent = nothing ? 'Nothing to sweep' : 'Sweep window';
}

function renderLast(last, { fresh = false } = {}) {
  lastBox.hidden = !last;
  if (!last) return;
  const closed = last.closed.length;
  $('last-text').textContent = closed
    ? `Closed ${plural(closed, 'duplicate')}, grouped ${plural(last.grouped, 'tab')}`
    : `Grouped ${plural(last.grouped, 'tab')}`;
  // Undo covers every sweep since the last one, so say when that's several.
  if (last.sweeps > 1) $('last-text').textContent += ` over ${last.sweeps} sweeps`;
  $('last-when').textContent = ago(last.at);
  $('last-details').hidden = closed === 0;
  fillTabList($('last-list'), last.closed);
  if (fresh) {
    lastBox.classList.remove('arrived');
    void lastBox.offsetWidth; // restart the animation
    lastBox.classList.add('arrived');
  }
}

// Talk to the service worker. A missing reply usually means the popup files
// were updated on disk but the extension itself was not reloaded.
async function ask(type) {
  try {
    const res = await chrome.runtime.sendMessage({ type, windowId });
    if (res) return res;
  } catch {
    // fall through
  }
  return { ok: false, noReply: true };
}

function render(res, opts) {
  plan.setAttribute('aria-busy', 'false');
  errorBox.hidden = res.ok;
  if (!res.ok) {
    errorBox.textContent = res.noReply
      ? 'Sweep isn\'t responding. If you just updated it, click the reload arrow on Sweep in chrome://extensions.'
      : `Couldn't finish: ${res.error}. Close and reopen Sweep to see where your tabs ended up.`;
    return;
  }
  renderPreview(res.preview);
  renderLast(res.last, opts);
}

async function send(type, button, busyLabel) {
  busy = true;
  const label = button.innerHTML;
  sweepBtn.disabled = undoBtn.disabled = true;
  button.setAttribute('aria-busy', 'true');
  if (busyLabel) button.textContent = busyLabel;
  const res = await ask(type);
  busy = false;
  button.innerHTML = label;
  button.removeAttribute('aria-busy');
  undoBtn.disabled = false;
  if (!res.ok) sweepBtn.disabled = false;
  render(res, { fresh: type === 'sweep' });
}

sweepBtn.addEventListener('click', () => send('sweep', sweepBtn, 'Sweeping…'));
undoBtn.addEventListener('click', () => send('undo', undoBtn));

// Chrome leaves the shortcut unset if another extension already took it.
async function showShortcut() {
  const set = renderShortcut($('shortcut-keys'), await sweepShortcut());
  $('shortcut-label').textContent = set ? 'Shortcut' : 'No keyboard shortcut';
  $('shortcut-set').textContent = set ? 'Change' : 'Set one';
}
// Opening the tab focuses it, which closes the popup on its own.
$('shortcut-set').addEventListener('click', openShortcutSettings);
showShortcut();

windowId = (await chrome.windows.getCurrent()).id;
render(await ask('preview'));
