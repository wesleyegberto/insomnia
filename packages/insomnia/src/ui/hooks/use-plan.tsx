import { models } from 'insomnia-data';

/**
 * Offline-only: there is no account or subscription, so every plan-gated capability is available
 * and the local user owns their (local) organization.
 */
export const usePlanData = () => {
  return {
    isOwner: true,
    currentPlan: undefined,
    planDisplayName: models.organization.formatCurrentPlanType('enterprise'),
    isFreePlan: false,
    isTeamPlan: false,
    isEnterprisePlan: true,
  };
};
