import { describe, expect, it } from 'vitest';

import type { BaseTab } from '../../context/app/insomnia-tab-context';
import { cycleIndex, getRecentTabs } from './recent-tabs';

const makeTab = (id: string): BaseTab => ({
  id,
  type: 'request',
  name: id,
  url: `/${id}`,
  organizationId: 'org',
  projectId: 'proj',
  workspaceId: 'wrk',
  projectName: 'Project',
  workspaceName: 'Workspace',
});

const ids = (tabs: BaseTab[]) => tabs.map(tab => tab.id);

describe('getRecentTabs()', () => {
  const tabs = ['a', 'b', 'c', 'd'].map(makeTab);

  it('puts the active tab first, then the history, then the remaining tabs', () => {
    expect(ids(getRecentTabs(tabs, 'c', ['a', 'd']))).toEqual(['c', 'a', 'd', 'b']);
  });

  it('falls back to the tab list order when there is no history', () => {
    expect(ids(getRecentTabs(tabs, 'b'))).toEqual(['b', 'a', 'c', 'd']);
  });

  it('ignores history ids of tabs that no longer exist and duplicates of the active tab', () => {
    expect(ids(getRecentTabs(tabs, 'a', ['gone', 'a', 'c']))).toEqual(['a', 'c', 'b', 'd']);
  });

  it('keeps the list order when there is no active tab', () => {
    expect(ids(getRecentTabs(tabs, undefined, ['d']))).toEqual(['d', 'a', 'b', 'c']);
  });
});

describe('cycleIndex()', () => {
  it('wraps forwards and backwards', () => {
    expect(cycleIndex(2, 1, 3)).toBe(0);
    expect(cycleIndex(0, -1, 3)).toBe(2);
    expect(cycleIndex(0, 1, 3)).toBe(1);
  });
});
