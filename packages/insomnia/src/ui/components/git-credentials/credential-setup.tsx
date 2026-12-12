import React from 'react';

import { Card } from '~/basic-components/card';
import type { GitProviderOption } from '~/sync/git/providers/types';

interface Props {
  providers: GitProviderOption[];
}

export const GitCredentialSetup = (_props: Props) => {
  return (
    <Card className="flex flex-col items-center justify-center gap-4 text-center font-semibold">
      <div>Git credentials</div>
      <div className="w-[330px] text-xs font-normal">
        Git Sync uses the credentials configured in your system git (credential manager, SSH agent or .gitconfig). Make
        sure <code>git fetch</code> works for the repository in a terminal.
      </div>
    </Card>
  );
};
