import { database as db, services } from 'insomnia-data';
import { beforeEach, describe, expect, it } from 'vitest';

const ORG_ID = 'org_local';

beforeEach(async () => {
  await db.init({ inMemoryOnly: true }, true);
});

describe('services.organization.getFeatures', () => {
  it('has no server-side features in the offline-only build', async () => {
    expect(await services.organization.getFeatures('')).toBeNull();
    expect(await services.organization.getFeatures('org_scratchpad')).toBeNull();
    expect(await services.organization.getFeatures(ORG_ID)).toBeNull();
  });
});

describe('services.organization.resolveHideSecretValues (organization id)', () => {
  it('follows the user setting, which hides by default', async () => {
    // Unset preference defaults to hiding.
    expect(await services.organization.resolveHideSecretValues(ORG_ID)).toBe(true);

    await services.settings.patch({ hideSecretValuesInPreviewAndConsole: false });
    expect(await services.organization.resolveHideSecretValues(ORG_ID)).toBe(false);

    await services.settings.patch({ hideSecretValuesInPreviewAndConsole: true });
    expect(await services.organization.resolveHideSecretValues(ORG_ID)).toBe(true);
  });

  it('never reports the setting as enforced by the organization', async () => {
    await services.settings.patch({ hideSecretValuesInPreviewAndConsole: false });
    expect(await services.organization.resolveHideSecretValuesAndOrgEnforced(ORG_ID)).toEqual({
      resolved: false,
      orgEnforced: false,
    });
  });
});

describe('services.organization.resolveHideSecretValues (doc)', () => {
  it('resolves the organization through the project of a nested request', async () => {
    const project = await services.project.create({ _id: 'proj_1', name: 'Project', parentId: ORG_ID });
    const workspace = await services.workspace.create({
      _id: 'wrk_1',
      name: 'Workspace',
      parentId: project._id,
      scope: 'collection',
    });
    const folder = await services.requestGroup.create({ _id: 'fld_1', parentId: workspace._id });
    const request = await services.request.create({ _id: 'req_1', parentId: folder._id });
    // e.g. the synthetic OAuth 2 token request, which is parented to a request
    const child = { ...request, _id: 'req_child', parentId: request._id };

    expect(await services.organization.getOrgIdForDoc(request)).toBe(ORG_ID);
    expect(await services.organization.getOrgIdForDoc(child)).toBe(ORG_ID);

    expect(await services.organization.resolveHideSecretValues(child)).toBe(true);
    await services.settings.patch({ hideSecretValuesInPreviewAndConsole: false });
    expect(await services.organization.resolveHideSecretValues(child)).toBe(false);
  });
});
