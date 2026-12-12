import { useCallback, useEffect, useState } from 'react';
import { Button, Heading } from 'react-aria-components';

import { Icon } from '~/basic-components/icon';
import type { LegacyGitCredentialInfo } from '~/main/git/migrations';
import { showModal } from '~/ui/components/modals';
import { AlertModal } from '~/ui/components/modals/alert-modal';
import { CloudServiceCredentialList } from '~/ui/components/settings/cloud-service-credentials';

const PROVIDER_LABEL: Record<string, string> = {
  github: 'GitHub',
  githubapp: 'GitHub',
  gitlab: 'GitLab',
  custom: 'Access Token',
};

const LegacyGitCredentialsNotice = ({
  credentials,
  onMigrated,
}: {
  credentials: LegacyGitCredentialInfo[];
  onMigrated: () => void;
}) => {
  const [error, setError] = useState('');
  const [isMigrating, setIsMigrating] = useState(false);
  const repositoryCount = new Set(credentials.flatMap(credential => credential.repositoryUris)).size;

  const migrate = async () => {
    setIsMigrating(true);
    setError('');
    try {
      await window.main.git.migrateLegacyGitCredentials();
      onMigrated();
    } catch (migrationError) {
      setError(migrationError instanceof Error ? migrationError.message : 'Failed to migrate Git credentials.');
    } finally {
      setIsMigrating(false);
    }
  };

  return (
    <div
      data-testid="legacy-git-credentials-notice"
      className="flex flex-col gap-3 rounded-md border border-solid border-(--color-warning) bg-(--hl-xs) p-4"
    >
      <div className="flex items-center gap-2 font-semibold">
        <Icon icon="exclamation-triangle" className="text-(--color-warning)" />
        <span>Old Git credentials will be removed</span>
      </div>
      <p className="text-sm">
        GitHub, GitLab and access token credentials are no longer supported. Git Sync now uses only the credentials
        configured in your system git (credential manager, SSH agent or <code>.gitconfig</code>).
      </p>
      <ul className="flex flex-col gap-1 text-sm">
        {credentials.map(credential => (
          <li key={credential._id} className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{credential.name}</span>
            <span className="text-(--color-font-muted)">
              ({PROVIDER_LABEL[credential.provider] ?? credential.provider})
            </span>
            <span className="text-(--color-font-muted)">
              {credential.repositoryUris.length === 0
                ? 'not used by any repository'
                : `used by ${credential.repositoryUris.length} repositor${credential.repositoryUris.length === 1 ? 'y' : 'ies'}`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Before migrating, make sure <code>git fetch</code> works for your repositories in a terminal.
        {repositoryCount > 0
          ? ` The ${repositoryCount} connected repositor${repositoryCount === 1 ? 'y' : 'ies'} will switch to System Git Credentials; local clones and history are kept.`
          : ''}{' '}
        The old credentials and their stored tokens will then be deleted from this app.
      </p>
      {error && <p className="text-sm text-(--color-danger)">{error}</p>}
      <div>
        <Button
          isDisabled={isMigrating}
          onPress={() =>
            showModal(AlertModal, {
              title: 'Migrate to System Git Credentials',
              message:
                'The old Git credentials and their stored tokens will be permanently deleted and the connected repositories will use your system git credentials. Continue?',
              okLabel: 'Migrate and delete old credentials',
              addCancel: true,
              onConfirm: migrate,
            })
          }
          className="rounded-xs bg-(--color-surprise) px-4 py-2 text-sm font-semibold text-(--color-font-surprise) transition-all hover:bg-(--color-surprise)/80 disabled:opacity-50"
        >
          {isMigrating ? 'Migrating...' : 'Migrate to System Git Credentials'}
        </Button>
      </div>
    </div>
  );
};

const GitCredentialsList = () => {
  const [legacyCredentials, setLegacyCredentials] = useState<LegacyGitCredentialInfo[]>([]);

  const loadLegacyCredentials = useCallback(async () => {
    try {
      setLegacyCredentials(await window.main.git.getLegacyGitCredentialsInfo());
    } catch (error) {
      console.error('Failed to load legacy git credentials', error);
    }
  }, []);

  useEffect(() => {
    loadLegacyCredentials();
  }, [loadLegacyCredentials]);

  return (
    <div className="mb-4 flex flex-col gap-4 py-4">
      <Heading className="text-lg font-bold">Git Credentials</Heading>
      <div className="flex items-center gap-2 rounded-md border border-solid border-(--hl-sm) p-2">
        <Icon icon={['fab', 'git-alt']} className="size-5" />
        <span className="font-semibold text-nowrap">System Git Credentials</span>
        <span className="text-xs text-(--color-font-muted)">
          Uses the credential manager and identity from your system git config. Nothing is stored by this app.
        </span>
      </div>
      {legacyCredentials.length > 0 && (
        <LegacyGitCredentialsNotice credentials={legacyCredentials} onMigrated={loadLegacyCredentials} />
      )}
    </div>
  );
};

export const CredentialsSettings = () => {
  return (
    <div data-testid="credentials-settings-tab">
      <GitCredentialsList />
      <CloudServiceCredentialList />
    </div>
  );
};
