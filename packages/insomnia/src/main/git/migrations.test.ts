import { services } from 'insomnia-data';
import { describe, expect, it, vi } from 'vitest';

import { getLegacyGitCredentials, migrateLegacyGitCredentialsToNative } from './migrations';

vi.mock('~/main/electron-storage', () => ({
  getElectronStorage: () => ({ getItem: () => 1, setItem: () => undefined }),
}));

const createRepository = (uri: string, credentialsId: string | null) =>
  services.gitRepository.create({
    uri,
    credentialsId,
    credentials: null,
    author: { name: 'Old Author', email: 'old@example.com' },
  } as Parameters<typeof services.gitRepository.create>[0]);

describe('legacy git credentials', () => {
  it('lists only non-native credentials with the repositories that use them', async () => {
    await services.gitCredentials.create({ provider: 'native', name: 'System Git Credentials' });
    const github = await services.gitCredentials.create({
      name: 'Work GitHub',
      provider: 'github',
      author: { name: 'Dev', email: 'dev@example.com' },
      credentials: { token: 'ghp_secret' },
    });
    await createRepository('https://github.com/acme/api.git', github._id);

    const legacy = await getLegacyGitCredentials();

    expect(legacy).toHaveLength(1);
    expect(legacy[0]).toMatchObject({
      _id: github._id,
      name: 'Work GitHub',
      provider: 'github',
      repositoryUris: ['https://github.com/acme/api.git'],
    });
    expect(JSON.stringify(legacy)).not.toContain('ghp_secret');
  });

  it('moves repositories to the native credential, removes legacy ones and keeps the repositories', async () => {
    const custom = await services.gitCredentials.create({
      name: 'Self hosted',
      provider: 'custom',
      author: { name: 'Dev', email: 'dev@example.com' },
      credentials: { username: 'dev', password: 'pat' },
    });
    const repository = await createRepository('https://git.example.com/team/repo.git', custom._id);

    const result = await migrateLegacyGitCredentialsToNative();

    expect(result.removedCredentials).toBeGreaterThanOrEqual(1);
    expect(await getLegacyGitCredentials()).toEqual([]);

    const migrated = await services.gitRepository.getById(repository._id);
    const all = await services.gitCredentials.all();
    const native = all.find(credential => credential.provider === 'native');
    expect(native).toBeDefined();
    expect(all.every(credential => credential.provider === 'native')).toBe(true);
    expect(migrated?.credentialsId).toBe(native?._id);
    expect(migrated?.credentials).toBeNull();
  });

  it('is a no-op when only the native credential exists', async () => {
    const result = await migrateLegacyGitCredentialsToNative();

    expect(result).toEqual({ migratedRepositories: 0, removedCredentials: 0 });
  });
});
