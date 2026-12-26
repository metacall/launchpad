import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type Mock,
  type MockInstance,
} from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import DeployRepositoryPage from '@/features/deployments/pages/DeployRepositoryPage';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';
import userEvent from '@testing-library/user-event';

let mockOnReady: ((d: unknown) => void) | undefined;
let mockOnFailed: ((m: string) => void) | undefined;

vi.mock('@/lib/api-client', () => ({
  api: {
    add: vi.fn(),
    deploy: vi.fn(),
    branchList: vi.fn().mockResolvedValue(['main']),
    listSubscriptions: vi.fn().mockResolvedValue({}),
    inspect: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/features/deployments/hooks/useDeploymentMonitor', () => ({
  useDeploymentMonitor: ({
    onReady,
    onFailed,
  }: {
    onReady?: (d: unknown) => void;
    onFailed?: (m: string) => void;
  }) => {
    if (onReady) mockOnReady = onReady;
    if (onFailed) mockOnFailed = onFailed;
    return { status: 'create' };
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('DeployRepositoryPage Toast Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOnReady = undefined;
    mockOnFailed = undefined;
  });

  it('calls toast.success on successful deploy', async () => {
    render(
      <MemoryRouter>
        <DeployRepositoryPage />
      </MemoryRouter>,
    );

    // Simulate the monitor calling onReady
    if (mockOnReady) {
      act(() => {
        mockOnReady!({ suffix: 'test-dep' });
      });
    }

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Repository deployed successfully!');
    });
  });

  it('calls toast.error on failed deploy', async () => {
    render(
      <MemoryRouter>
        <DeployRepositoryPage />
      </MemoryRouter>,
    );

    if (mockOnFailed) {
      act(() => {
        mockOnFailed!('Build failed');
      });
    }

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Deploy failed: Build failed');
    });
  });

  it('shows an error by the repository URL and skips deployment for malformed input', async () => {
    render(
      <MemoryRouter>
        <DeployRepositoryPage />
      </MemoryRouter>,
    );

    const urlInput = screen.getByPlaceholderText('https://github.com/user/repo');
    const user = userEvent.setup();
    await user.type(urlInput, 'this is not a URL');
    await user.click(screen.getByRole('button', { name: 'Deploy Repository' }));

    expect(api.add).not.toHaveBeenCalled();
    expect(api.deploy).not.toHaveBeenCalled();
    expect(urlInput).toHaveValue('this is not a URL');
    expect(urlInput).toHaveAccessibleDescription('Enter a valid repository URL.');
    expect(urlInput).toHaveFocus();

    await user.clear(urlInput);
    expect(screen.queryByText('Enter a valid repository URL.')).not.toBeInTheDocument();
  });

  it('returns to the form and displays the error when monitoring fails after submit', async () => {
    (api.add as Mock).mockResolvedValueOnce({ id: 'repo-1' });
    (api.deploy as Mock).mockResolvedValueOnce({
      prefix: 'metacall',
      suffix: 'my-repo',
      version: 'v1',
    });

    render(
      <MemoryRouter>
        <DeployRepositoryPage />
      </MemoryRouter>,
    );

    const urlInput = screen.getByPlaceholderText('https://github.com/user/repo');
    await userEvent.type(urlInput, 'https://github.com/user/my-repo');

    await userEvent.click(screen.getByRole('button', { name: 'Deploy Repository' }));

    expect(await screen.findByText('Deploying')).toBeInTheDocument();

    act(() => {
      mockOnFailed?.('Deployment "my-repo" failed while building.');
    });

    expect(
      await screen.findByText('Deployment "my-repo" failed while building.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Deploying')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Deploy Repository' })).toBeEnabled();
  });
});

describe('DeployRepositoryPage', () => {
  let fetchMock: MockInstance;

  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: vi.fn(() => null),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      },
      writable: true,
    });

    (api.listSubscriptions as Mock).mockResolvedValue({ Free: 1, Pro: 1 });
    (api.inspect as Mock).mockResolvedValue([]);
    fetchMock = vi.spyOn(global, 'fetch').mockImplementation(() => new Promise(() => {}));
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const renderComponent = () => {
    render(
      <MemoryRouter initialEntries={['/deploy?plan=Pro']}>
        <DeployRepositoryPage />
      </MemoryRouter>,
    );
  };

  it('LP-0005: handles GitHub URLs correctly', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('api.github.com/repos/metacall/core/branches')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([{ name: 'main' }]),
        });
      }
      if (url.includes('api.github.com/repos/metacall/core')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ default_branch: 'main' }),
        });
      }
      if (url.includes('metacall.json')) {
        return Promise.resolve({ ok: false });
      }
      return Promise.reject(new Error('unhandled'));
    });

    renderComponent();

    const input = screen.getByPlaceholderText('https://github.com/user/repo');
    await userEvent.type(input, 'https://github.com/metacall/core');

    act(() => {
      vi.advanceTimersByTime(800);
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('https://api.github.com/repos/metacall/core');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.github.com/repos/metacall/core/branches?per_page=100',
      );
    });
  });

  it('LP-0006: handles GitLab URLs correctly', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('gitlab.com/api/v4/projects/metacall%2Fcore/repository/branches')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([{ name: 'main' }]),
        });
      }
      if (url.includes('gitlab.com/api/v4/projects/metacall%2Fcore')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ default_branch: 'main' }),
        });
      }
      if (url.includes('metacall.json')) {
        return Promise.resolve({ ok: false });
      }
      return Promise.reject(new Error('unhandled'));
    });

    renderComponent();

    const input = screen.getByPlaceholderText('https://github.com/user/repo');
    await userEvent.type(input, 'https://gitlab.com/metacall/core');

    act(() => {
      vi.advanceTimersByTime(800);
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('https://gitlab.com/api/v4/projects/metacall%2Fcore');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://gitlab.com/api/v4/projects/metacall%2Fcore/repository/branches?per_page=100',
      );
    });
  });

  it('LP-0007: switches branches and detects languages accordingly', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('api.github.com/repos/metacall/core/branches')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([{ name: 'dev' }, { name: 'main' }]),
        });
      }
      if (url.includes('api.github.com/repos/metacall/core')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ default_branch: 'main' }),
        });
      }
      if (url.includes('main/metacall.json')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ language: 'node' }),
        });
      }
      if (url.includes('dev/metacall.json')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ language: 'python' }),
        });
      }
      return Promise.reject(new Error('unhandled: ' + url));
    });

    renderComponent();

    const input = screen.getByPlaceholderText('https://github.com/user/repo');
    await userEvent.type(input, 'https://github.com/metacall/core');

    act(() => {
      vi.advanceTimersByTime(800);
    });

    await waitFor(() => {
      expect(screen.getByText('Node.js')).toBeInTheDocument();
    });

    const branchSelect = await screen.findByDisplayValue('main');
    await userEvent.selectOptions(branchSelect, 'dev');

    act(() => {
      vi.advanceTimersByTime(100);
    });

    await waitFor(() => {
      expect(screen.getByText('Python')).toBeInTheDocument();
    });
  });

  it('LP-0008: ensures stale requests do not overwrite language state', async () => {
    let resolveMain: () => void;
    let resolveDev: () => void;

    fetchMock.mockImplementation((url: string) => {
      if (url.includes('api.github.com/repos/metacall/core/branches')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([{ name: 'dev' }, { name: 'main' }]),
        });
      }
      if (url.includes('api.github.com/repos/metacall/core')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ default_branch: 'main' }),
        });
      }
      if (url.includes('main/metacall.json')) {
        return new Promise(res => {
          resolveMain = () =>
            res({
              ok: true,
              json: () => Promise.resolve({ language: 'node' }),
            });
        });
      }
      if (url.includes('dev/metacall.json')) {
        return new Promise(res => {
          resolveDev = () =>
            res({
              ok: true,
              json: () => Promise.resolve({ language: 'python' }),
            });
        });
      }
      return Promise.reject(new Error('unhandled: ' + url));
    });

    renderComponent();

    const input = screen.getByPlaceholderText('https://github.com/user/repo');
    await userEvent.type(input, 'https://github.com/metacall/core');

    act(() => {
      vi.advanceTimersByTime(800);
    });

    const branchSelect = await screen.findByDisplayValue('main');

    await userEvent.selectOptions(branchSelect, 'dev');

    act(() => {
      vi.advanceTimersByTime(100);
    });

    await act(async () => {
      resolveDev();
    });

    await waitFor(() => {
      expect(screen.getByText('Python')).toBeInTheDocument();
    });

    await act(async () => {
      resolveMain();
    });

    await new Promise(r => setTimeout(r, 50));
    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(screen.queryByText('Node.js')).not.toBeInTheDocument();
  }, 15000);

  const errorResponse = (status: number, headers: Record<string, string> = {}) =>
    Promise.resolve({
      ok: false,
      status,
      headers: new Headers(headers),
      json: () => Promise.resolve({ message: 'error' }),
    });

  const typeRepoUrl = async (url: string) => {
    renderComponent();
    const input = screen.getByPlaceholderText('https://github.com/user/repo');
    await userEvent.type(input, url);
    act(() => {
      vi.advanceTimersByTime(800);
    });
  };

  it.each(['github.com', 'gitlab.com'])(
    'blocks deployment when %s confirms the repository has no branches',
    async provider => {
      fetchMock.mockImplementation((url: string) => {
        if (url.includes('/branches?')) return Promise.resolve(Response.json([]));
        return Promise.resolve(Response.json({ default_branch: 'main' }));
      });
      vi.mocked(api.add).mockClear();

      await typeRepoUrl(`https://${provider}/metacall/empty`);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'This repository has no branches yet.',
      );
      expect(screen.queryByPlaceholderText('main')).not.toBeInTheDocument();
      const deployButton = screen.getByRole('button', { name: 'Deploy Repository' });
      expect(deployButton).toBeDisabled();
      await userEvent.click(deployButton);
      expect(api.add).not.toHaveBeenCalled();

      const urlInput = screen.getByPlaceholderText('https://github.com/user/repo');
      await userEvent.clear(urlInput);
      await userEvent.type(urlInput, 'https://bitbucket.org/metacall/another-repo');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByPlaceholderText('main')).toBeEnabled();
      expect(deployButton).toBeEnabled();
    },
  );

  it('allows manual branch entry when the branch lookup fails', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('/branches?')) return errorResponse(503);
      return Promise.resolve(Response.json({ default_branch: 'main' }));
    });

    await typeRepoUrl('https://github.com/metacall/core');

    const branchInput = screen.getByPlaceholderText('main');
    expect(await screen.findByText(/enter branch manually/i)).toBeInTheDocument();
    expect(branchInput).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Deploy Repository' })).toBeEnabled();
    expect(screen.queryByText(/this repository has no branches/i)).not.toBeInTheDocument();
  });

  it('LP-0009: shows a rate limit message when GitHub returns 403 with no requests remaining', async () => {
    fetchMock.mockImplementation(() =>
      errorResponse(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1700000000' }),
    );

    await typeRepoUrl('https://github.com/metacall/core');

    expect(
      await screen.findByText(/GitHub API rate limit reached\. Try again after .+\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/GitHub API error/)).not.toBeInTheDocument();
  }, 15000);

  it('LP-0010: shows a rate limit message when only the GitHub branches request is limited', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('api.github.com/repos/metacall/core/branches')) {
        return errorResponse(403, { 'x-ratelimit-remaining': '0' });
      }
      if (url.includes('api.github.com/repos/metacall/core')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ default_branch: 'main' }),
        });
      }
      return Promise.resolve({ ok: false });
    });

    await typeRepoUrl('https://github.com/metacall/core');

    expect(
      await screen.findByText(/GitHub API rate limit reached\. Try again later\./),
    ).toBeInTheDocument();
  });

  it('LP-0011: keeps the generic error for a GitHub 403 that is not a rate limit', async () => {
    fetchMock.mockImplementation(() => errorResponse(403, { 'x-ratelimit-remaining': '42' }));

    await typeRepoUrl('https://github.com/metacall/core');

    expect(await screen.findByText(/GitHub API error\./)).toBeInTheDocument();
  });

  it('LP-0012: shows a rate limit message when GitLab returns 429', async () => {
    fetchMock.mockImplementation(() => errorResponse(429, { 'retry-after': '60' }));

    await typeRepoUrl('https://gitlab.com/metacall/core');

    expect(
      await screen.findByText(/GitLab API rate limit reached\. Try again after .+\./),
    ).toBeInTheDocument();
  });

  it('LP-0013: still reports a missing repository as not found', async () => {
    fetchMock.mockImplementation(() => errorResponse(404));

    await typeRepoUrl('https://github.com/metacall/missing');

    expect(await screen.findByText(/Repository not found\./)).toBeInTheDocument();
  });

  it.each([
    ['GitHub', 'github.com'],
    ['GitLab', 'gitlab.com'],
  ])(
    'shows a warning when %s finds the repository but cannot load branches',
    async (provider, host) => {
      fetchMock.mockImplementation((url: string) => {
        if (url.includes('/branches?')) return errorResponse(503);
        return Promise.resolve(Response.json({ default_branch: 'master' }));
      });

      await typeRepoUrl(`https://${host}/metacall/core`);

      expect(
        await screen.findByText(
          `Could not load branches from ${provider} — enter branch manually.`,
        ),
      ).toBeInTheDocument();
      const branchInput = screen.getByPlaceholderText('main');
      expect(branchInput).toHaveValue('');
      await userEvent.type(branchInput, 'release');
      expect(branchInput).toHaveValue('release');
      expect(screen.getByRole('button', { name: 'Deploy Repository' })).toBeEnabled();
    },
  );
});
