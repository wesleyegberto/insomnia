import type { BaseModel, FeatureList } from 'insomnia-data';
import { database as db, models } from 'insomnia-data';

import * as settingsService from './settings';

/**
 * Returns the organization's feature list. Offline-only build: every organization is local and
 * has no server-side features, so there is nothing to look up.
 */
export async function getFeatures(_organizationId: string | undefined): Promise<FeatureList | null> {
  return null;
}

/** The user's own "hide confidential values" preference, read from the settings service (defaults to true). */
async function isHideSecretValuesPreferredByUser(): Promise<boolean> {
  const settings = await settingsService.get();
  return settings.hideSecretValuesInPreviewAndConsole ?? true;
}

/** The organization a request/folder/workspace belongs to, via its project's parentId. */
export async function getOrgIdForDoc(doc: BaseModel): Promise<string | undefined> {
  if (models.project.isProject(doc)) {
    return doc.parentId;
  }
  // Request types are included for docs whose parent is a request, e.g. the synthetic
  // OAuth 2 token request in get-token.ts, which is parented to the request it authenticates.
  const ancestors = await db.withAncestors<BaseModel>(doc, [
    models.requestGroup.type,
    models.workspace.type,
    models.project.type,
    models.request.type,
    models.grpcRequest.type,
    models.webSocketRequest.type,
    models.socketIORequest.type,
    models.mcpRequest.type,
    models.mockRoute.type,
    models.mockServer.type,
  ]);
  return ancestors.find(models.project.isProject)?.parentId;
}

/**
 * Effective "hide confidential values" setting: the user's preference OR the organization's
 * enforcement. Never write this back to settings — settings are global and the user's own,
 * while enforcement is per organization.
 *
 * `target` is either an organization id or a doc whose organization is resolved through its
 * ancestors (skipped when the user preference already hides). A doc whose organization cannot be
 * resolved hides; a missing organization id (e.g. Inso, which has no projects) falls back to the
 * user preference.
 */
export async function resolveHideSecretValues(modelOrOrgId: BaseModel | string | undefined): Promise<boolean> {
  // The user preference defaults to true, so most renders never need to resolve the organization.
  const userPrefersHideSecretValues = await isHideSecretValuesPreferredByUser();
  if (userPrefersHideSecretValues) {
    return true;
  }
  if (modelOrOrgId && typeof modelOrOrgId === 'object') {
    const orgId = await getOrgIdForDoc(modelOrOrgId);
    if (!orgId) {
      return userPrefersHideSecretValues;
    }
    modelOrOrgId = orgId;
  }
  return models.organization.isHideSecretValuesEnforcedByOrganization(await getFeatures(modelOrOrgId));
}

export async function resolveHideSecretValuesAndOrgEnforced(
  orgId: string,
): Promise<{ resolved: boolean; orgEnforced: boolean }> {
  const resolved = await resolveHideSecretValues(orgId);
  const isLocal = models.organization.isLocalOrganizationId(orgId);
  const orgEnforced = isLocal
    ? false
    : models.organization.isHideSecretValuesEnforcedByOrganization(await getFeatures(orgId));
  return {
    resolved,
    orgEnforced,
  };
}
