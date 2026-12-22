import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeploymentsPage from '@/features/deployments/pages/DeploymentsPage';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useDeployments } from '@/features/deployments/hooks/useDeployments';
import { api } from '@/lib/api-client';
import { toast } from 'sonner';

// Mock dependencies
vi.mock('@/features/deployments/hooks/useDeployments');
vi.mock('@/lib/api-client', () => ({
  api: {
    deployDelete: vi.fn(),
  },
}));
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const mockUseDeployments = vi.mocked(useDeployments);
const mockApiDelete = vi.mocked(api.deployDelete);

describe('DeploymentsPage Toast Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseDeployments.mockReturnValue({
      deployments: [
        {
          suffix: 'test-dep',
          prefix: 'test-prefix',
          version: 'v1',
          status: 'ready',
          packages: {},
        } as never,
      ],
      loading: false,
      error: null,
      refetch: vi.fn(),
      clearError: vi.fn(),
    });
  });

  const renderPage = () =>
    render(
      <MemoryRouter>
        <DeploymentsPage />
      </MemoryRouter>,
    );

  it('calls toast.success on successful deployment deletion', async () => {
    mockApiDelete.mockResolvedValueOnce(undefined);
    renderPage();

    // Trigger delete flow
    // Find the trash button in DeploymentTable
    const deleteBtn = screen.getByTitle('Delete Deployment');
    fireEvent.click(deleteBtn);

    // Now DeleteModal should be visible. Click the confirm button.
    const confirmBtn = screen.getByRole('button', { name: 'Delete' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiDelete).toHaveBeenCalledWith('test-prefix', 'test-dep', 'v1');
      expect(toast.success).toHaveBeenCalledWith('Deployment deleted successfully!');
    });
  });

  it('renders action buttons with 44px touch targets', () => {
    renderPage();

    const viewButton = screen.getByTitle('View Details');
    const deleteButton = screen.getByTitle('Delete Deployment');

    expect(viewButton).toHaveClass('w-11', 'h-11');
    expect(deleteButton).toHaveClass('w-11', 'h-11');
  });

  it('calls toast.error, closes the modal, and shows a dismissible banner on failed deletion', async () => {
    const user = userEvent.setup();
    mockApiDelete.mockRejectedValueOnce(new Error('Network error'));
    renderPage();

    const deleteBtn = screen.getByTitle('Delete Deployment');
    fireEvent.click(deleteBtn);

    const confirmBtn = screen.getByRole('button', { name: 'Delete' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Delete failed, check server connection.');
    });
    expect(screen.queryByText('Delete deployment?')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Delete failed, check server connection.');

    await user.click(screen.getByRole('button', { name: /clear error/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('DeploymentsPage states', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function LocationDisplay() {
    const location = useLocation();
    return <div data-testid="location">{location.pathname}</div>;
  }

  function renderWithLocation() {
    return render(
      <MemoryRouter initialEntries={['/deployments']}>
        <DeploymentsPage />
        <LocationDisplay />
      </MemoryRouter>,
    );
  }

  it('shows the empty state and links to the valid deploy route', async () => {
    const user = userEvent.setup();
    mockUseDeployments.mockReturnValue({
      deployments: [],
      loading: false,
      error: null,
      refetch: vi.fn(),
      clearError: vi.fn(),
    });

    renderWithLocation();

    expect(screen.getByText('No deployments yet')).toBeTruthy();
    const newDeployButtons = screen.getAllByRole('button', { name: 'New Deploy' });
    await user.click(newDeployButtons[newDeployButtons.length - 1]);
    expect(screen.getByTestId('location')).toHaveTextContent('/deployments/new');
  });

  it('does not show the empty state while an error is displayed and clears poll error on dismiss', async () => {
    const user = userEvent.setup();
    const clearError = vi.fn();
    mockUseDeployments.mockReturnValue({
      deployments: [],
      loading: false,
      error: 'Failed to load deployments.',
      refetch: vi.fn(),
      clearError,
    });

    renderWithLocation();

    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load deployments.');
    expect(screen.queryByText('No deployments yet')).toBeNull();

    await user.click(screen.getByRole('button', { name: /clear error/i }));
    expect(clearError).toHaveBeenCalledTimes(1);
  });
});
