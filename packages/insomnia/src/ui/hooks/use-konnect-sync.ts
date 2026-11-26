import { useRef, useState } from 'react';
import { useRevalidator } from 'react-router';

import type { SyncResult } from '../../konnect/sync';
import { syncKonnect, zeroCounts } from '../../konnect/sync';

const REVALIDATE_DEBOUNCE_MS = 500;

interface KonnectSyncState {
  syncing: boolean;
  progress: string;
}

export interface UseKonnectSyncResult {
  syncing: boolean;
  progress: string;
  startSync: (organizationId: string, konnectOrganizationId?: string | null) => Promise<SyncResult>;
  cancelSync: () => void;
}

export function useKonnectSync(): UseKonnectSyncResult {
  const [state, setState] = useState<KonnectSyncState>({ syncing: false, progress: '' });
  const abortRef = useRef<AbortController | null>(null);
  const revalidateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { revalidate } = useRevalidator();

  const startSync = async (organizationId: string, _konnectOrganizationId?: string | null): Promise<SyncResult> => {
    if (abortRef.current) {
      return {
        success: false,
        error: 'Sync already in progress.',
        controlPlanes: zeroCounts(),
        services: zeroCounts(),
        routes: zeroCounts(),
        skippedRoutes: [],
        skippedRegions: [],
        durationMs: 0,
      };
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const pat = await window.main.secretStorage.getSecret('konnectPat');
    if (!pat) {
      abortRef.current = null;
      setState({ syncing: false, progress: '' });
      return {
        success: false,
        error: 'No Konnect PAT found.',
        controlPlanes: zeroCounts(),
        services: zeroCounts(),
        routes: zeroCounts(),
        skippedRoutes: [],
        skippedRegions: [],
        durationMs: 0,
      };
    }
    setState({ syncing: true, progress: 'Starting sync...' });

    const result = await syncKonnect({
      pat,
      organizationId,
      signal: controller.signal,
      onProgress: message => {
        setState(s => ({ ...s, progress: message }));
        if (revalidateTimerRef.current) {
          clearTimeout(revalidateTimerRef.current);
        }
        revalidateTimerRef.current = setTimeout(revalidate, REVALIDATE_DEBOUNCE_MS);
      },
    });

    abortRef.current = null;
    if (revalidateTimerRef.current) {
      clearTimeout(revalidateTimerRef.current);
      revalidateTimerRef.current = null;
    }
    revalidate();

    const cancelled = controller.signal.aborted;
    setState({
      syncing: false,
      progress: '',
    });

    if (cancelled) {
      result.error = 'Sync cancelled by user.';
    }

    return result;
  };

  const cancelSync = () => {
    abortRef.current?.abort();
  };

  return { syncing: state.syncing, progress: state.progress, startSync, cancelSync };
}
