import type * as InsomniaData from 'insomnia-data';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('insomnia-data', async importOriginal => {
  const actual = await importOriginal<typeof InsomniaData>();
  return {
    ...actual,
    services: {
      ...actual.services,
      project: { ...actual.services.project, list: vi.fn(), get: vi.fn(), getById: vi.fn() },
      workspace: { ...actual.services.workspace, getById: vi.fn() },
    },
  };
});

import { models, services } from 'insomnia-data';

import { HAS_SEEN_ONBOARDING_KEY } from '~/common/constants';

import { getInitialEntry } from './router';

const LOCAL_ORGANIZATION_ID = models.organization.LOCAL_ORGANIZATION_ID;
const SCRATCHPAD_ORGANIZATION_ID = models.organization.SCRATCHPAD_ORGANIZATION_ID;

function stubLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
  // `getInitialEntry` reads some keys via bare `localStorage` and others via `window.localStorage` —
  // both need to resolve to the same store.
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', { localStorage: storage });
  return store;
}

describe('getInitialEntry (offline-only)', () => {
  beforeEach(() => {
    vi.mocked(services.project.list).mockResolvedValue([]);
    vi.mocked(services.project.get).mockResolvedValue(undefined as any);
    vi.mocked(services.project.getById).mockResolvedValue(undefined as any);
    vi.mocked(services.workspace.getById).mockResolvedValue(undefined as any);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('shows the onboarding when it has not been seen yet', async () => {
    stubLocalStorage();

    const entry = await getInitialEntry();

    expect(entry).toBe('/onboarding/');
  });

  it('lands on the local organization without any account', async () => {
    stubLocalStorage({ [HAS_SEEN_ONBOARDING_KEY]: 'true' });

    const entry = await getInitialEntry();

    expect(entry).toBe(`/organization/${LOCAL_ORGANIZATION_ID}/project`);
    expect(services.project.get).toHaveBeenCalledWith({ parentId: LOCAL_ORGANIZATION_ID });
  });

  it('lands on the first local project when one exists', async () => {
    stubLocalStorage({ [HAS_SEEN_ONBOARDING_KEY]: 'true' });
    vi.mocked(services.project.get).mockResolvedValue({ _id: 'proj_local_1' } as any);

    const entry = await getInitialEntry();

    expect(entry).toBe(`/organization/${LOCAL_ORGANIZATION_ID}/project/proj_local_1`);
  });

  it('ignores a last-visited cloud organization and falls back to the local organization', async () => {
    stubLocalStorage({ [HAS_SEEN_ONBOARDING_KEY]: 'true', lastVisitedOrganizationId: 'org_cloud_1' });

    const entry = await getInitialEntry();

    expect(entry).toBe(`/organization/${LOCAL_ORGANIZATION_ID}/project`);
  });

  it('restores the scratch pad when it was the last organization visited', async () => {
    stubLocalStorage({ [HAS_SEEN_ONBOARDING_KEY]: 'true', lastVisitedOrganizationId: SCRATCHPAD_ORGANIZATION_ID });

    await getInitialEntry();

    expect(services.project.get).toHaveBeenCalledWith({ parentId: SCRATCHPAD_ORGANIZATION_ID });
  });
});
