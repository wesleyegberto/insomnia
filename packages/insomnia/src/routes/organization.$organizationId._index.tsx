import { models } from 'insomnia-data';
import { href, redirect } from 'react-router';

import { syncProjects } from '~/common/project';
import { getInitialRouteForOrganization } from '~/ui/utils/router';

import type { Route } from './+types/organization.$organizationId._index';

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const { organizationId } = params;

  // Konnect is not supported offline: its projects are migrated into the local organization.
  if (models.organization.isKonnectOrganizationId(organizationId)) {
    return redirect(
      href('/organization/:organizationId', { organizationId: models.organization.LOCAL_ORGANIZATION_ID }),
    );
  }

  try {
    await syncProjects(organizationId);
  } catch {
    console.log('[project] Could not fetch remote projects.');
  }
  const initialOrganizationRoute = await getInitialRouteForOrganization({ organizationId });
  return redirect(initialOrganizationRoute);
}
