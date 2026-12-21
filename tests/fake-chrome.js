// A small in-memory stand-in for the Chrome APIs src/sweep.js uses: one or
// more windows of tabs in order, tab groups, and session storage.
export function fakeChrome({ windows = [{ id: 1, type: 'normal' }], tabs = [] } = {}) {
  let nextTabId = 1000;
  let nextGroupId = 500;
  const state = {
    windows: windows.map((w) => ({ ...w })),
    tabs: tabs.map((t, i) => ({
      windowId: 1, pinned: false, active: false, audible: false, groupId: -1,
      lastAccessed: Date.now(), title: t.url, favIconUrl: '', id: i + 1, ...t,
    })),
    groups: [],
    session: {},
    failOn: null,
  };
  const inWindow = (windowId) => state.tabs.filter((t) => t.windowId === windowId);
  const find = (id) => {
    const tab = state.tabs.find((t) => t.id === id);
    if (!tab) throw new Error(`No tab with id: ${id}.`);
    return tab;
  };
  const check = (name) => {
    if (state.failOn === name) throw new Error(`${name} failed`);
  };
  const dropEmptyGroups = () => {
    state.groups = state.groups.filter((g) => state.tabs.some((t) => t.groupId === g.id));
  };

  const chrome = {
    windows: {
      get: async (id) => {
        const w = state.windows.find((x) => x.id === id);
        if (!w) throw new Error(`No window with id: ${id}.`);
        return w;
      },
    },
    tabs: {
      query: async ({ windowId }) => inWindow(windowId).map((t) => ({ ...t })),
      remove: async (ids) => {
        check('remove');
        ids.forEach(find);
        state.tabs = state.tabs.filter((t) => !ids.includes(t.id));
        dropEmptyGroups();
      },
      ungroup: async (ids) => {
        ids.forEach((id) => (find(id).groupId = -1));
        dropEmptyGroups();
      },
      move: async (ids, { index }) => {
        const moving = ids.map(find);
        state.tabs = state.tabs.filter((t) => !moving.includes(t));
        const windowId = moving[0].windowId;
        const others = state.tabs.filter((t) => t.windowId !== windowId);
        const rest = state.tabs.filter((t) => t.windowId === windowId);
        rest.splice(index, 0, ...moving);
        state.tabs = [...others, ...rest];
      },
      group: async ({ tabIds }) => {
        check('group');
        const groupId = nextGroupId++;
        tabIds.forEach((id) => (find(id).groupId = groupId));
        state.groups.push({ id: groupId, windowId: find(tabIds[0]).windowId, title: '' });
        dropEmptyGroups();
        return groupId;
      },
      create: async ({ windowId, url }) => {
        const tab = { id: nextTabId++, windowId, url, title: url, pinned: false, active: false, audible: false, groupId: -1, lastAccessed: Date.now() };
        state.tabs.push(tab);
        return { ...tab };
      },
    },
    tabGroups: {
      query: async ({ windowId }) => state.groups.filter((g) => g.windowId === windowId).map((g) => ({ ...g })),
      update: async (id, props) => Object.assign(state.groups.find((g) => g.id === id), props),
    },
    history: { getVisits: async () => [] },
    storage: {
      session: {
        get: async (key) => (key in state.session ? { [key]: structuredClone(state.session[key]) } : {}),
        set: async (items) => Object.assign(state.session, structuredClone(items)),
        remove: async (key) => void delete state.session[key],
      },
    },
  };
  return { chrome, state, urls: (windowId = 1) => inWindow(windowId).map((t) => t.url) };
}
