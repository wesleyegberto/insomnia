import type { StorageRules } from 'insomnia-data';
import { models } from 'insomnia-data';

import { invariant } from '~/common/utils/invariant';

export const DEFAULT_STORAGE_RULES = {
  enableCloudSync: true,
  enableLocalVault: true,
  enableGitSync: true,
  isOverridden: false,
};

export async function fetchAndCacheOrganizationStorageRule(
  organizationId: string | undefined,
  _forceFetch = false,
): Promise<StorageRules> {
  invariant(organizationId, 'Organization ID is required');

  if (models.organization.isLocalOrganizationId(organizationId)) {
    return {
      enableCloudSync: false,
      enableLocalVault: true,
      // Offline organization stores everything on disk, Git projects included.
      enableGitSync: models.organization.isOfflineOrganizationId(organizationId),
      isOverridden: false,
    };
  }

  // Offline-only build: there is no server to fetch an organization's storage policy from.
  return DEFAULT_STORAGE_RULES;
}
