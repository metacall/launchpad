import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDeploymentMonitor } from '@/features/deployments/hooks/useDeploymentMonitor';
import { api } from '@/lib/api-client';
import type { Deployment } from '@/shared/types';

vi.mock('@/lib/api-client', () => ({
  api: { inspectByName: vi.fn() },
}));

const inspect = vi.mocked(api.inspectByName);

function monitorDeployment(elapsedMs = 0) {
  const target = {
    suffix: 'sample-app',
    startedAt: new Date(Date.now() - elapsedMs).toISOString(),
  };
  const onReady = vi.fn();
  const onFailed = vi.fn();
  const hook = renderHook(() => useDeploymentMonitor({ target, onReady, onFailed }));
  return { target, onReady, onFailed, ...hook };
}

function pendingInspection() {
  let resolve!: (deployment: Deployment) => void;
  let reject!: (error: Error) => void;
  inspect.mockReturnValueOnce(
    new Promise<Deployment>((resolveRequest, rejectRequest) => {
      resolve = resolveRequest;
      reject = rejectRequest;
    }),
  );
  return { resolve, reject };
}

const deployment = (status: Deployment['status']) =>
  ({ suffix: 'sample-app', status }) as Deployment;

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe('useDeploymentMonitor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    inspect.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['ready', 'fail'] as const)('ignores a late %s status after unmount', async status => {
    const inspection = pendingInspection();
    const { target, onReady, onFailed, unmount } = monitorDeployment();

    await advance(900);
    expect(inspect).toHaveBeenCalledWith(target.suffix, expect.any(AbortSignal));
    const signal = inspect.mock.calls[0][1];

    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => inspection.resolve(deployment(status)));

    expect(onReady).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
  });

  it('does not retry when an inspection rejects after unmount', async () => {
    const inspection = pendingInspection();
    const { onFailed, unmount } = monitorDeployment();

    await advance(900);
    unmount();
    await act(async () => inspection.reject(new Error('FaaS unavailable')));

    expect(vi.getTimerCount()).toBe(0);
    expect(onFailed).not.toHaveBeenCalled();
  });

  it('reports readiness while still monitoring the deployment', async () => {
    const ready = deployment('ready');
    inspect.mockResolvedValueOnce(ready);
    const { onReady, onFailed, result } = monitorDeployment();

    await advance(900);

    expect(onReady).toHaveBeenCalledExactlyOnceWith(ready);
    expect(result.current.status).toBe('ready');

    await advance(10 * 60_000);
    expect(onFailed).not.toHaveBeenCalled();
    expect(inspect).toHaveBeenCalledTimes(1);
  });

  it('times out a pending inspection at the deployment deadline and ignores its late result', async () => {
    const inspection = pendingInspection();
    const { onReady, onFailed } = monitorDeployment(5 * 60_000);

    await advance(5 * 60_000 - 1);
    expect(inspect).toHaveBeenCalledTimes(1);
    expect(onFailed).not.toHaveBeenCalled();
    const signal = inspect.mock.calls[0][1];

    await advance(1);
    expect(onFailed).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('10 minutes'));
    expect(signal?.aborted).toBe(true);

    await act(async () => inspection.resolve(deployment('ready')));
    await advance(1_500);
    expect(onReady).not.toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(inspect).toHaveBeenCalledTimes(1);
  });

  it('reports an expired deployment without starting a new inspection', async () => {
    const { onFailed } = monitorDeployment(10 * 60_000);

    await advance(0);
    expect(onFailed).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('10 minutes'));
    expect(inspect).not.toHaveBeenCalled();
  });
});
