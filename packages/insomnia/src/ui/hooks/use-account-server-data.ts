import type { Organization } from 'insomnia-data';
import { models } from 'insomnia-data';

// Offline-only: the on-disk organization is always available, no account required.
const localOrganization = models.organization.buildLocalOrganization();
const organizations: Organization[] = [localOrganization];

/** The organizations available offline: only the local, on-disk organization. */
export function useOrganizations(): Organization[] {
  return organizations;
}
