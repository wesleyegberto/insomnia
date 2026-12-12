import { queryOptions } from '@tanstack/react-query';
import type { Project, Workspace } from 'insomnia-data';
import { models, services } from 'insomnia-data';

import { untrackedProjectsKeys } from '~/common/app-data';
import { useDBQuery } from '~/ui/hooks/use-query';

export interface UntrackedProjectsData {
  untrackedProjects: (Project & { workspacesCount: number })[];
  untrackedWorkspaces: Workspace[];
}

// Projects whose parent is none of the tracked organizations, and workspaces with no project.
// Invalidated by `updateAppDataOnDbChanges` on any project / workspace change.
export const untrackedProjectsQuery = (trackedOrganizationIds: string[]) =>
  queryOptions({
    queryKey: untrackedProjectsKeys.byTrackedOrganizationIds(trackedOrganizationIds),
    queryFn: async (): Promise<UntrackedProjectsData> => {
      const [projects, untrackedWorkspaces] = await Promise.all([
        services.project.list({ parentId: { $nin: trackedOrganizationIds } }),
        services.workspace.list({ parentId: null }),
      ]);
      const untrackedProjects = await Promise.all(
        projects.map(async project => ({
          ...project,
          workspacesCount: await services.workspace.count({ parentId: project._id }),
        })),
      );
      return { untrackedProjects, untrackedWorkspaces };
    },
  });

const emptyData: UntrackedProjectsData = { untrackedProjects: [], untrackedWorkspaces: [] };

const TRACKED_ORGANIZATION_IDS = [
  models.organization.LOCAL_ORGANIZATION_ID,
  models.organization.SCRATCHPAD_ORGANIZATION_ID,
].sort();

/**
 * Offline-only: projects that belong to neither the local nor the scratch pad organization,
 * and workspaces that belong to no project.
 */
export function useUntrackedProjects(): UntrackedProjectsData {
  const { data } = useDBQuery(untrackedProjectsQuery(TRACKED_ORGANIZATION_IDS));
  return data ?? emptyData;
}
