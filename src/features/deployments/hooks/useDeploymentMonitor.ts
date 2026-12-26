import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import type { Deployment } from '@/shared/types';
import type { ProgressStatusValue } from '@/shared/ui/ProgressBar';

interface DeploymentTarget {
  suffix: string;
  startedAt: string;
}

interface UseDeploymentMonitorOptions {
  target: DeploymentTarget | null;
  onReady: (deployment: Deployment) => void;
  onFailed: (message: string) => void;
}

export function useDeploymentMonitor({ target, onReady, onFailed }: UseDeploymentMonitorOptions) {
  const [status, setStatus] = useState<ProgressStatusValue>('create');
  const [prevTargetKey, setPrevTargetKey] = useState(() =>
    target ? `${target.suffix}-${target.startedAt}` : '',
  );

  const currentKey = target ? `${target.suffix}-${target.startedAt}` : '';
  if (currentKey !== prevTargetKey) {
    setPrevTargetKey(currentKey);
    setStatus('create');
  }

  useEffect(() => {
    if (!target) {
      return;
    }

    let stopped = false;
    let pollTimerId: number;
    let activeController: AbortController | null = null;
    const parsedStartedAt = Date.parse(target.startedAt);
    const startedAt = Number.isFinite(parsedStartedAt) ? parsedStartedAt : Date.now();
    const maxMonitorDurationMs = 10 * 60 * 1000;

    const stopMonitoring = () => {
      stopped = true;
      window.clearTimeout(pollTimerId);
      window.clearTimeout(deadlineTimerId);
      activeController?.abort();
    };

    const poll = async () => {
      if (stopped) return;

      activeController = new AbortController();

      try {
        const deployment = await api.inspectByName(target.suffix, activeController.signal);
        if (stopped) return;
        const nextStatus = deployment.status as ProgressStatusValue;
        setStatus(nextStatus);

        if (nextStatus === 'ready') {
          stopMonitoring();
          onReady(deployment);
          return;
        }

        if (nextStatus === 'error' || nextStatus === 'failed' || nextStatus === 'fail') {
          stopMonitoring();
          onFailed(`Deployment "${target.suffix}" failed while building.`);
          return;
        }
      } catch {
        // The deployment can take a moment to appear in the inspect list.
      }

      if (stopped) return;
      pollTimerId = window.setTimeout(poll, 1500);
    };

    const remainingMs = Math.max(0, startedAt + maxMonitorDurationMs - Date.now());
    const deadlineTimerId = window.setTimeout(() => {
      stopMonitoring();
      onFailed(
        `Deployment "${target.suffix}" did not finish within 10 minutes. Check its status and retry.`,
      );
    }, remainingMs);
    pollTimerId = window.setTimeout(poll, 900);

    return stopMonitoring;
  }, [onFailed, onReady, target]);

  return {
    status,
    startedAt: target?.startedAt,
  };
}
