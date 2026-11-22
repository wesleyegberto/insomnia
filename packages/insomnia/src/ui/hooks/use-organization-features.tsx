import { type Billing, type FeatureList } from 'insomnia-api';
import { models, services } from 'insomnia-data';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';

import { useServerQuery } from '~/ui/hooks/use-query';
import { useRootLoaderData } from '~/ui/hooks/use-root-loader-data';

export const fallbackFeatures = Object.freeze<FeatureList>({
  bulkImport: { enabled: false, reason: 'Insomnia API unreachable' },
  gitSync: { enabled: false, reason: 'Insomnia API unreachable' },
  orgBasicRbac: { enabled: false, reason: 'Insomnia API unreachable' },
  aiMockServers: { enabled: false, reason: 'Insomnia API unreachable' },
  aiCommitMessages: { enabled: false, reason: 'Insomnia API unreachable' },
  aiMcpClient: { enabled: false, reason: 'Insomnia API unreachable' },
  hideSecretValuesInPreviewAndConsole: { enabled: false, reason: 'Insomnia API unreachable' },
});

// If network unreachable assume user has paid for the current period
export const fallbackBilling = Object.freeze<Billing>({
  isActive: true,
  expirationWarningMessage: '',
  expirationErrorMessage: '',
  accessDenied: false,
});

// Offline-only: every feature is available in the local organization. Admin enforcements
// (RBAC, hiding confidential values) do not apply since there is no organization admin.
export const offlineFeatures = Object.freeze<FeatureList>({
  bulkImport: { enabled: true, reason: '' },
  gitSync: { enabled: true, reason: '' },
  orgBasicRbac: { enabled: false, reason: 'Not available offline' },
  aiMockServers: { enabled: true, reason: '' },
  aiCommitMessages: { enabled: true, reason: '' },
  aiMcpClient: { enabled: true, reason: '' },
  hideSecretValuesInPreviewAndConsole: { enabled: false, reason: 'Not available offline' },
});

/**
 * Resolves the organization's features and billing locally. The local organization gets every
 * feature; any other organization (e.g. the Scratch Pad) keeps the restricted fallback.
 *
 * @param organizationIdParam optional explicit organization ID; defaults to the
 * `organizationId` route param.
 */
export function useOrganizationPermissions(organizationIdParam?: string) {
  const params = useParams() as { organizationId?: string };
  const organizationId = organizationIdParam ?? params.organizationId ?? '';

  return {
    features: models.organization.isOfflineOrganizationId(organizationId) ? offlineFeatures : fallbackFeatures,
    billing: fallbackBilling,
  };
}

/**
 * Hook to check if AI features are fully enabled at both organization and user level
 * A feature is considered fully enabled only if:
 * 1. Organization has enabled the feature
 * 2. User has enabled the feature in their settings
 * 3. User has an active LLM configured
 */
interface AIFeatureStatus {
  isGenerateMockServersWithAIEnabled: boolean;
  isGenerateCommitMessagesWithAIEnabled: boolean;
  isMCPWithAIEnabled: boolean;
}

export function useAIFeatureStatus(): AIFeatureStatus {
  const { features } = useOrganizationPermissions();
  const [generateMockServersWithAIEnabledByUser, setGenerateMockServersWithAIEnabledByUser] = useState(false);
  const [generateCommitMessagesWithAIEnabledByUser, setGenerateCommitMessagesWithAIEnabledByUser] = useState(false);
  const [mcpIntegrationWithAIEnabledByUser, setMCPIntegrationWithAIEnabledByUser] = useState(false);
  const [hasActiveLLM, setHasActiveLLM] = useState(false);

  const loadFeatureStatus = useCallback(async () => {
    const userEnabledGenerateMockServersWithAI = await window.main.llm.getAIFeatureEnabled('aiMockServers');
    const userEnabledGenerateCommitMessagesWithAI = await window.main.llm.getAIFeatureEnabled('aiCommitMessages');
    const userEnabledMcpClientWithAI = await window.main.llm.getAIFeatureEnabled('aiMcpClient');

    const currentLLM = await window.main.llm.getCurrentConfig();

    setGenerateMockServersWithAIEnabledByUser(userEnabledGenerateMockServersWithAI);
    setGenerateCommitMessagesWithAIEnabledByUser(userEnabledGenerateCommitMessagesWithAI);
    setMCPIntegrationWithAIEnabledByUser(userEnabledMcpClientWithAI);
    setHasActiveLLM(currentLLM !== null);
  }, []);

  useEffect(() => {
    loadFeatureStatus();
  }, [loadFeatureStatus]);

  // Re-read the status when the AI settings change in the main process (the
  // source of truth), since this hook would otherwise keep a stale snapshot
  // taken at mount time. Main broadcasts to every window, so all consumers stay
  // consistent regardless of which window performed the change.
  useEffect(() => {
    const unsubscribe = window.main.on('llm.changed', loadFeatureStatus);
    return unsubscribe;
  }, [loadFeatureStatus]);

  const generateMockServersWithAIAllowedByOrg = features.aiMockServers ? features.aiMockServers.enabled : true;
  const generateCommitMessagesWithAIAllowedByOrg = features.aiCommitMessages ? features.aiCommitMessages.enabled : true;
  const mcpClientWithAIAllowedByOrg = features.aiMcpClient ? features.aiMcpClient.enabled : true;

  return {
    isGenerateMockServersWithAIEnabled:
      generateMockServersWithAIAllowedByOrg && generateMockServersWithAIEnabledByUser && hasActiveLLM,
    isGenerateCommitMessagesWithAIEnabled:
      generateCommitMessagesWithAIAllowedByOrg && generateCommitMessagesWithAIEnabledByUser && hasActiveLLM,
    isMCPWithAIEnabled: mcpClientWithAIAllowedByOrg && mcpIntegrationWithAIEnabledByUser && hasActiveLLM,
  };
}

/**
 * Effective "hide confidential values in Preview/Console" for the current organization:
 * the user's setting OR the organization's enforcement. Mirrors services.organization.resolveHideSecretValues,
 * which the render/send code path uses.
 */
export function useHideSecretValues(organizationIdParam?: string) {
  const params = useParams() as { organizationId?: string };
  const organizationId = organizationIdParam ?? params.organizationId ?? '';
  const { settings } = useRootLoaderData()!;

  // Only the organization's enforcement comes from the main process. The user's preference is read
  // from the root loader so toggling it takes effect immediately; this query would not refetch on its own.
  const { data: isEnforcedByOrganization = false } = useServerQuery({
    queryKey: ['organization-hide-secret-values', organizationId],
    queryFn: async () =>
      (await services.organization.resolveHideSecretValuesAndOrgEnforced(organizationId)).orgEnforced,
  });

  return {
    hideSecretValues: (settings.hideSecretValuesInPreviewAndConsole ?? true) || isEnforcedByOrganization,
    isEnforcedByOrganization,
  };
}

export function useIsGitSyncEnabled(organizationId: string) {
  const { features } = useOrganizationPermissions(organizationId);
  return features.gitSync.enabled;
}
