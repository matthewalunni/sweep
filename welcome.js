import { sweepShortcut, renderShortcut, openShortcutSettings } from './src/shortcut.js';

const $ = (id) => document.getElementById(id);

async function showShortcut() {
  const set = renderShortcut($('shortcut-keys'), await sweepShortcut());
  $('shortcut-on').hidden = !set;
  $('shortcut-off').hidden = set;
  $('step-shortcut').classList.toggle('unset', !set);
  $('shortcut-set').textContent = set ? 'Change shortcut' : 'Choose a shortcut';
}

$('shortcut-set').addEventListener('click', openShortcutSettings);
// Pick up a shortcut chosen in the other tab when the person comes back here.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) showShortcut();
});
showShortcut();
