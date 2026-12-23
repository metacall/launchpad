import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import LogsViewerPage from '@/features/logs/pages/LogsViewerPage';
import { api } from '@/lib/api-client';
import type { Deployment, LogEntry } from '@/shared/types';

vi.mock('@/lib/api-client', () => ({
  api: { inspectByName: vi.fn(), logs: vi.fn() },
  isAbortError: () => false,
  isApiError: () => false,
}));

vi.mock('@/features/logs/components/LogsViewer', () => ({
  LogsViewer: ({ logs }: { logs: LogEntry[] }) => <div>{logs.map(log => log.message)}</div>,
}));

afterEach(cleanup);

it('keeps deployment log requests and displayed lines scoped to the current route', async () => {
  const user = userEvent.setup();
  let resolveBeta!: (deployment: Deployment) => void;
  const beta = new Promise<Deployment>(resolve => {
    resolveBeta = resolve;
  });
  vi.mocked(api.inspectByName).mockImplementation(async suffix =>
    suffix === 'beta' ? beta : ({ suffix, prefix: 'first', status: 'running' } as Deployment),
  );
  vi.mocked(api.logs)
    .mockResolvedValueOnce('2026-10-24T12:00:00Z [INFO] - app | alpha started')
    .mockRejectedValue(new Error('Beta logs unavailable'));

  render(
    <MemoryRouter initialEntries={['/alpha/logs']}>
      <Link to="/beta/logs">Open beta</Link>
      <Routes>
        <Route path="/:suffix/logs" element={<LogsViewerPage />} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByText(/alpha started/);
  await user.click(screen.getByText('Open beta'));
  expect(api.logs).toHaveBeenCalledTimes(1);

  resolveBeta({ suffix: 'beta', prefix: 'second', status: 'stopped' } as Deployment);
  await screen.findByText('second');
  expect(api.logs).toHaveBeenLastCalledWith('beta', 'second', 'deploy', expect.any(AbortSignal));
  expect(screen.queryByText(/alpha started/)).not.toBeInTheDocument();
});
