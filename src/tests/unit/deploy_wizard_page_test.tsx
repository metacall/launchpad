import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, act, screen, fireEvent } from '@testing-library/react';
import DeployWizardPage from '@/features/deployments/components/DeployWizard/index';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import JSZip from 'jszip';
import { api } from '@/lib/api-client';

// Mock dependencies
vi.mock('@/lib/api-client', () => ({
  api: {
    upload: vi.fn(),
    deploy: vi.fn(),
    listSubscriptions: vi.fn().mockResolvedValue({}),
    inspect: vi.fn().mockResolvedValue([]),
  },
  isApiError: (error: unknown) => error instanceof Error && 'status' in error,
}));

let mockOnReady: ((d: unknown) => void) | undefined;
let mockOnFailed: ((m: string) => void) | undefined;

vi.mock('@/features/deployments/hooks/useDeploymentMonitor', () => ({
  useDeploymentMonitor: ({
    onReady,
    onFailed,
  }: {
    onReady?: (d: unknown) => void;
    onFailed?: (m: string) => void;
  }) => {
    mockOnReady = onReady;
    mockOnFailed = onFailed;
    return { status: 'create' };
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const suppliedConfig = '{"language_id":"node","path":".","scripts":["index.js"]}';

/**
 * The wizard parses the uploaded file with JSZip on mount. Handing it an empty
 * `File` makes that parse reject, and the component's catch block then logs via
 * console.error from a promise that settles *after* the test body returns.
 * Vitest tries to forward that late log over an RPC channel that is already
 * closing, which surfaces as:
 *   EnvironmentTeardownError: Closing rpc while "onUserConsoleLog" was pending
 * Build a real (tiny) zip so the parse resolves and nothing logs late.
 */
async function makeZipFile(configPath?: string): Promise<File> {
  const zip = new JSZip();
  zip.file('index.js', 'module.exports = () => {};');
  if (configPath) zip.file(configPath, suppliedConfig);
  const blob = await zip.generateAsync({ type: 'blob' });
  return new File([blob], 'test.zip', { type: 'application/zip' });
}

describe('DeployWizardPage Toast Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOnReady = undefined;
    mockOnFailed = undefined;
    vi.mocked(api.upload).mockResolvedValue('resource-id');
    vi.mocked(api.deploy).mockResolvedValue({
      suffix: 'test-dep',
      prefix: 'test-prefix',
      version: 'v1',
    });
  });

  it('calls toast.success on successful deploy', async () => {
    const file = await makeZipFile();

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const onReady = mockOnReady;
    if (onReady) {
      await act(async () => {
        onReady({ suffix: 'test-dep' });
      });
    }

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Deployed successfully!');
    });
  });

  it('uploads and deploys successfully before showing progress', async () => {
    const file = await makeZipFile();

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(deployButton);

    await waitFor(() => {
      expect(api.upload).toHaveBeenCalledTimes(1);
      expect(api.deploy).toHaveBeenCalledWith('test', [], expect.any(String), 'Package');
      expect(screen.getByText('Deploying')).toBeInTheDocument();
    });
  });

  it.each([
    { configPath: 'metacall.json', selected: true },
    { configPath: 'metacall-0.json', selected: true },
    { configPath: 'metacall.json', selected: false },
  ])('packages $configPath when selected is $selected', async ({ configPath, selected }) => {
    const file = await makeZipFile(configPath);
    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const config = await screen.findByText(configPath, { exact: true });
    if (!selected) fireEvent.click(config);
    fireEvent.click(screen.getByRole('button', { name: 'Deploy' }));

    await waitFor(() => expect(api.deploy).toHaveBeenCalledTimes(1));
    const [[, uploadedFile]] = vi.mocked(api.upload).mock.calls;
    const uploadedZip = await JSZip.loadAsync(uploadedFile);
    const uploadedConfigPath = selected ? configPath : 'metacall-0.json';
    expect(Object.keys(uploadedZip.files).sort()).toEqual(['index.js', uploadedConfigPath]);
    const uploadedConfig = await uploadedZip.file(uploadedConfigPath)?.async('string');
    if (selected) {
      expect(uploadedConfig).toBe(suppliedConfig);
    } else {
      expect(uploadedConfig).toContain('"index.js"');
    }
  });

  it('calls toast.error on failed deploy', async () => {
    const file = await makeZipFile();

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const onFailed = mockOnFailed;
    if (onFailed) {
      await act(async () => {
        onFailed('Build crashed');
      });
    }

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Deploy failed: Build crashed');
    });
  });

  it('shows package validation errors inline and does not upload invalid archives', async () => {
    const invalidFile = new File(['not a zip'], 'invalid.zip', { type: 'application/zip' });

    render(
      <MemoryRouter initialEntries={[{ state: { file: invalidFile, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to read this ZIP package');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Deploy' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Deploy' }));

    await waitFor(() => {
      expect(vi.mocked(api.upload)).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('Select at least one file');
    });
  });

  it('shows upload failures inline, stays on the wizard, and permits a retry', async () => {
    const file = await makeZipFile();
    vi.mocked(api.upload)
      .mockRejectedValueOnce(new Error('upload unavailable: super-secret-value'))
      .mockResolvedValueOnce('resource-id');

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: /Environment Variables/ }));
    fireEvent.change(screen.getByPlaceholderText('VALUE'), {
      target: { value: 'super-secret-value' },
    });
    fireEvent.click(deployButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Upload failed: upload unavailable: [redacted]',
    );
    expect(screen.queryByText('super-secret-value')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Deploy' })).toBeInTheDocument();
    expect(vi.mocked(api.deploy)).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Deploy' }));
    await waitFor(() => {
      expect(vi.mocked(api.upload)).toHaveBeenCalledTimes(2);
      expect(vi.mocked(api.deploy)).toHaveBeenCalledTimes(1);
    });
  });

  it('shows deployment request failures inline without advancing to progress', async () => {
    const file = await makeZipFile();
    vi.mocked(api.deploy).mockRejectedValueOnce(new Error('deployment rejected'));

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(deployButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Deployment request failed: deployment rejected',
    );
    expect(screen.getByRole('button', { name: 'Deploy' })).toBeInTheDocument();
    expect(screen.queryByText('Deployment in Progress')).not.toBeInTheDocument();
  });

  it('uses a safe message for API errors instead of exposing server paths', async () => {
    const file = await makeZipFile();
    vi.mocked(api.upload).mockRejectedValueOnce(
      Object.assign(new Error('HTTP 500: /srv/metacall/private/runtime.log'), { status: 500 }),
    );

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(deployButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Upload failed: The FaaS server encountered an error. Try again shortly.',
    );
    expect(screen.queryByText('/srv/metacall/private/runtime.log')).not.toBeInTheDocument();
  });

  it('preserves and redacts backend error messages for 400/422 API errors', async () => {
    const file = await makeZipFile();
    vi.mocked(api.upload).mockRejectedValueOnce(
      Object.assign(
        new Error(
          'HTTP 400: Bad Request - Missing runner for nodejs in /home/user/app with token bearer secret-tok',
        ),
        { status: 400 },
      ),
    );

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(deployButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Upload failed: HTTP 400: Bad Request - Missing runner for nodejs in [path] with token bearer [redacted]',
    );
    expect(screen.queryByText('/home/user/app')).not.toBeInTheDocument();
    expect(screen.queryByText('secret-tok')).not.toBeInTheDocument();
  });

  it('falls back to generic text if 400/422 API error message is blank', async () => {
    const file = await makeZipFile();
    vi.mocked(api.upload).mockRejectedValueOnce(Object.assign(new Error('   '), { status: 422 }));

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(deployButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Upload failed: The FaaS server rejected the request. Check the package configuration and try again.',
    );
  });

  it('prevents concurrent submissions while the upload request is pending', async () => {
    const file = await makeZipFile();
    let resolveUpload!: (resourceId: string) => void;
    vi.mocked(api.upload).mockReturnValue(
      new Promise(resolve => {
        resolveUpload = resolve;
      }),
    );

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    await act(async () => {
      fireEvent.click(deployButton);
      fireEvent.click(deployButton);
      await Promise.resolve();
    });

    await waitFor(() => expect(vi.mocked(api.upload)).toHaveBeenCalledTimes(1));
    await act(async () => {
      resolveUpload('resource-id');
    });
    await waitFor(() => expect(vi.mocked(api.deploy)).toHaveBeenCalledTimes(1));
  });

  it('displays slot occupied warning when plan slot is already in use', async () => {
    const file = await makeZipFile();
    vi.mocked(api.listSubscriptions).mockResolvedValueOnce({ Essential: 1 });
    vi.mocked(api.inspect).mockResolvedValueOnce([
      {
        prefix: 'metacall',
        suffix: 'existing-app',
        version: 'v1',
        packages: {},
        ports: [],
        status: 'ready',
      } as never,
    ]);
    localStorage.setItem(
      'faas_deployment_plan_map',
      JSON.stringify({ 'existing-app': 'Essential' }),
    );

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Essential' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Launchpad Slot Occupied')).toBeInTheDocument();
    });
  });

  it('shows the server error as a toast and inline alert when upload is rejected', async () => {
    const file = await makeZipFile();
    const message =
      "HTTP 400: Bad Request - There is an application with name 'test' already deployed, delete it first.";
    vi.mocked(api.upload).mockRejectedValueOnce(new Error(message));

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    fireEvent.click(deployButton);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('shows an error when the selected file is not a valid zip', async () => {
    const file = new File(['not a zip'], 'bad.zip', { type: 'application/zip' });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('not a valid .zip archive');
  });

  it('does not nest buttons inside the environment variables header', async () => {
    const file = await makeZipFile();

    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );

    const toggle = await screen.findByRole('button', { name: /Environment Variables/ });
    fireEvent.click(toggle);
    expect(await screen.findByTitle('Add environment variable')).toBeInTheDocument();
    expect(document.querySelector('button button')).toBeNull();
  });
});

describe('DeployWizardPage generated metacall configs', () => {
  async function zipOf(files: Record<string, string>): Promise<File> {
    const zip = new JSZip();
    for (const [path, content] of Object.entries(files)) zip.file(path, content);
    const blob = await zip.generateAsync({ type: 'blob' });
    return new File([blob], 'test.zip', { type: 'application/zip' });
  }

  async function uploadedZip(): Promise<JSZip> {
    const uploaded = vi.mocked(api.upload).mock.calls[0][1] as File;
    return new JSZip().loadAsync(await uploaded.arrayBuffer());
  }

  async function renderWizard(file: File) {
    render(
      <MemoryRouter initialEntries={[{ state: { file, plan: 'Free' } }]}>
        <DeployWizardPage />
      </MemoryRouter>,
    );
    const deployButton = await screen.findByRole('button', { name: 'Deploy' });
    await waitFor(() => expect(deployButton).toBeEnabled());
    return deployButton;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.upload).mockResolvedValue('resource-id');
    vi.mocked(api.deploy).mockResolvedValue({ suffix: 'test', prefix: 'p', version: 'v1' });
  });

  it('blocks a deploy that has no scripts or root config, without uploading', async () => {
    const deployButton = await renderWizard(await zipOf({ 'README.md': '# Hello' }));
    fireEvent.click(deployButton);

    expect(await screen.findByRole('alert')).toHaveTextContent('Select at least one script to run');
    expect(api.upload).not.toHaveBeenCalled();
    expect(api.deploy).not.toHaveBeenCalled();
  });

  it('uploads assets with a root metacall.json and adds no empty generated config', async () => {
    const userConfig = '{"language_id":"node","path":".","scripts":["app.cjs"]}';
    const deployButton = await renderWizard(
      await zipOf({ 'README.md': '# Hello', 'metacall.json': userConfig }),
    );
    fireEvent.click(deployButton);

    await waitFor(() => expect(api.deploy).toHaveBeenCalledTimes(1));
    const zip = await uploadedZip();
    expect(Object.keys(zip.files).sort()).toEqual(['README.md', 'metacall.json']);
    expect(await zip.file('metacall.json')!.async('string')).toBe(userConfig);
  });

  it('skips an added config tab that has no scripts', async () => {
    const deployButton = await renderWizard(
      await zipOf({ 'index.js': 'module.exports = () => {};', 'README.md': '# Hello' }),
    );
    await screen.findByText('1 script');
    fireEvent.click(screen.getByTitle('Add new metacall config'));
    await screen.findByText('MC-0');
    fireEvent.click(deployButton);

    await waitFor(() => expect(api.deploy).toHaveBeenCalledTimes(1));
    const zip = await uploadedZip();
    expect(zip.file('metacall-1.json')).toBeNull();
    expect(JSON.parse(await zip.file('metacall-0.json')!.async('string'))).toEqual({
      language_id: 'node',
      path: '.',
      scripts: ['index.js'],
    });
  });
});
