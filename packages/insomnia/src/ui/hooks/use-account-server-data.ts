import type { Organization } from 'insomnia-api';
import { models } from 'insomnia-data';

import { useRootLoaderData } from '~/ui/hooks/use-root-loader-data';
import { useKonnectOrganization } from '~/ui/organization-utils';

// Offline-only: the on-disk organization is always available, no account required.
const localOrganization = models.organization.buildLocalOrganization();

/** The local offline organization, plus the local-only Konnect organization when visible. */
export function useOrganizations(): Organization[] {
  const { userSession } = useRootLoaderData()!;
  const konnectOrganization = useKonnectOrganization(userSession.accountId);
  return konnectOrganization ? [localOrganization, konnectOrganization] : [localOrganization];
}
