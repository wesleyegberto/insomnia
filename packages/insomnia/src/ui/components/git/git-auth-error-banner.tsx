import type { FC } from 'react';

import { Banner } from '~/basic-components/banner';

/**
 * Git load/sync errors often look like `HTTP Error: 401 ...` (isomorphic-git).
 */
export function isGitRepoLoadAuthHttp40Error(errors: string[] | undefined): boolean {
  return Boolean(errors?.length && errors[0].startsWith('HTTP Error: 40'));
}

/**
 * Shown when the remote rejected the credentials. Git Sync only uses the credentials of the
 * system git, so the fix always happens outside the app.
 */
export const GitAuthErrorBanner: FC = () => (
  <Banner
    type="warning"
    className="gap-2 bg-[rgba(var(--color-danger-rgb),0.5)] p-2 text-(--color-font-danger)"
    message={
      <span>
        The remote rejected the system git credentials. Check that <code>git fetch</code> works for this repository in a
        terminal (credential manager, SSH agent or token), then try again.
      </span>
    }
  />
);
