import type { BaseTab } from '../../context/app/insomnia-tab-context';

/**
 * Orders tabs from most to least recently used: the active tab first, then the tabs in `tabHistory`
 * (most recent first), then any remaining tabs in their on-screen order.
 */
export const getRecentTabs = (tabList: BaseTab[], activeTabId?: string, tabHistory: string[] = []): BaseTab[] => {
  const tabById = new Map(tabList.map(tab => [tab.id, tab]));
  const orderedIds = new Set<string>();

  for (const id of [activeTabId, ...tabHistory]) {
    if (id && tabById.has(id)) {
      orderedIds.add(id);
    }
  }
  for (const tab of tabList) {
    orderedIds.add(tab.id);
  }

  return [...orderedIds].map(id => tabById.get(id)!);
};

/** Moves `index` by `step` inside a list of `length` items, wrapping around both ends. */
export const cycleIndex = (index: number, step: 1 | -1, length: number) => (index + step + length) % length;
