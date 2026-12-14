const sweepBtn = document.getElementById('sweep');
const undoBtn = document.getElementById('undo');
const result = document.getElementById('result');

function show(res) {
  result.classList.toggle('error', !res.ok);
  result.textContent = res.ok ? res.summary : `Something went wrong: ${res.error}`;
  undoBtn.disabled = !res.canUndo;
}

async function send(message, button) {
  sweepBtn.disabled = undoBtn.disabled = true;
  if (button) button.dataset.busy = 'true';
  try {
    show(await chrome.runtime.sendMessage(message));
  } finally {
    sweepBtn.disabled = false;
    if (button) delete button.dataset.busy;
  }
}

sweepBtn.addEventListener('click', async () => {
  const win = await chrome.windows.getCurrent();
  send({ type: 'sweep', windowId: win.id }, sweepBtn);
});
undoBtn.addEventListener('click', () => send({ type: 'undo' }, undoBtn));

chrome.runtime.sendMessage({ type: 'status' }).then(show);
