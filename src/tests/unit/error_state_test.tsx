import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBanner, ErrorState } from '@/shared/ui';

describe('ErrorBanner', () => {
  it('announces the error and shows its message', () => {
    render(<ErrorBanner message="Deploy failed: server unavailable" />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Deploy failed: server unavailable');
  });

  it('does not render a dismiss button without onDismiss', () => {
    render(<ErrorBanner message="Something went wrong" />);

    expect(screen.queryByRole('button', { name: /clear error/i })).toBeNull();
  });

  it('calls onDismiss when the dismiss button is clicked', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<ErrorBanner message="Something went wrong" onDismiss={onDismiss} />);

    await user.click(screen.getByRole('button', { name: /clear error/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('ErrorState', () => {
  it('renders the title, description and action', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <ErrorState
        title="Deployment Not Found"
        description="It may have been deleted."
        action={<button onClick={onClick}>Go back</button>}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Deployment Not Found');
    expect(screen.getByText(/it may have been deleted/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /go back/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('uses a default icon and omits the description when absent', () => {
    const { container } = render(<ErrorState title="Server Unreachable" />);

    expect(screen.queryByText(/could not be found/i)).toBeNull();
    expect(container.querySelector('svg')).toBeTruthy();
  });
});
