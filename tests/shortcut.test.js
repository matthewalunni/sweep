import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutKeys } from '../src/shortcut.js';

test('shortcutKeys splits Windows and Linux shortcuts', () => {
  assert.deepEqual(shortcutKeys('Alt+Shift+S'), ['Alt', 'Shift', 'S']);
  assert.deepEqual(shortcutKeys('Ctrl+Shift+Space'), ['Ctrl', 'Shift', 'Space']);
});

test('shortcutKeys splits Mac shortcuts', () => {
  assert.deepEqual(shortcutKeys('⌥⇧S'), ['⌥', '⇧', 'S']);
  assert.deepEqual(shortcutKeys('⌃⌘Space'), ['⌃', '⌘', 'Space']);
});

test('shortcutKeys handles a missing shortcut', () => {
  assert.deepEqual(shortcutKeys(''), []);
  assert.deepEqual(shortcutKeys(undefined), []);
});
