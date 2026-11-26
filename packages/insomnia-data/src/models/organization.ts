import type { FeatureList, Organization, PersonalPlanType } from 'insomnia-api';

export const SCRATCHPAD_ORGANIZATION_ID = 'org_scratchpad';
export const isScratchpadOrganizationId = (organizationId: string) => organizationId === SCRATCHPAD_ORGANIZATION_ID;

// Legacy Konnect organization ids. Konnect is not supported offline; its projects are migrated
// into the local organization on startup.
export const KONNECT_ORGANIZATION_ID_PREFIX = 'org_konnect_';
export const isKonnectOrganizationId = (organizationId: string) =>
  organizationId.startsWith(KONNECT_ORGANIZATION_ID_PREFIX);

// Offline-only build: every project lives in this on-disk organization, no account required.
export const LOCAL_ORGANIZATION_ID = 'org_local';
export const LOCAL_ORGANIZATION_NAME = 'Personal';
export const isOfflineOrganizationId = (organizationId: string) => organizationId === LOCAL_ORGANIZATION_ID;

/** Organizations that exist only on this machine and must never be used for organization-scoped API calls. */
export const isLocalOrganizationId = (organizationId: string) =>
  isScratchpadOrganizationId(organizationId) ||
  isKonnectOrganizationId(organizationId) ||
  isOfflineOrganizationId(organizationId);

/** True when the organization admin enforces hiding confidential values in Preview/Console. */
export const isHideSecretValuesEnforcedByOrganization = (features: FeatureList | null | undefined) =>
  features?.hideSecretValuesInPreviewAndConsole?.enabled === true;

export const buildLocalOrganization = (): Organization => ({
  id: LOCAL_ORGANIZATION_ID,
  name: LOCAL_ORGANIZATION_NAME,
  picture: null,
  owner_first_name: null,
  owner_last_name: null,
  owner_email: null,
  total_members: 1,
  total_invites: 0,
  total_admins: 1,
  is_owner: true,
  can_leave: false,
});

export const formatCurrentPlanType = (type: PersonalPlanType) => {
  switch (type) {
    case 'free': {
      return 'Essentials';
    }
    case 'individual': {
      return 'Individual';
    }
    case 'team': {
      return 'Pro';
    }
    case 'enterprise': {
      return 'Enterprise';
    }
    case 'enterprise-member': {
      return 'Enterprise';
    }
    default: {
      return 'Free';
    }
  }
};
