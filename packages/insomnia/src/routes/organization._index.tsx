import { models } from 'insomnia-data';
import { href, redirect } from 'react-router';

import type { Route } from './+types/organization._index';

export async function clientLoader(_args: Route.ClientLoaderArgs) {
  return redirect(href('/organization/:organizationId', { organizationId: models.organization.LOCAL_ORGANIZATION_ID }));
}
