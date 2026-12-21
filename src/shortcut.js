// Reads the sweep shortcut Chrome actually assigned. Chrome skips the suggested
// key when another extension already has it, so it can be empty.

// Splits Chrome's shortcut text into keys: "Alt+Shift+S" on Windows and Linux,
// "⌥⇧S" on a Mac.
export function shortcutKeys(shortcut) {
  if (!shortcut) return [];
  if (shortcut.includes('+')) return shortcut.split('+');
  const mods = shortcut.match(/^[⌃⌥⇧⌘]*/)[0];
  const key = shortcut.slice(mods.length);
  return [...mods, ...(key ? [key] : [])];
}

export async function sweepShortcut() {
  const commands = await chrome.commands.getAll();
  return commands.find((c) => c.name === 'run-sweep')?.shortcut ?? '';
}

// Renders the shortcut as <kbd> elements into `el`. Returns whether one is set.
export function renderShortcut(el, shortcut) {
  const keys = shortcutKeys(shortcut);
  el.replaceChildren(
    ...keys.map((k) => {
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      return kbd;
    }),
  );
  return keys.length > 0;
}

export const openShortcutSettings = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
