import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LogsViewer } from '@/features/logs/components/LogsViewer';
import type { LogEntry } from '@/shared/types';

const SAMPLE_LOGS: LogEntry[] = [
  { timestamp: '12:00:00', level: 'info', message: '[app] started' },
];

describe('LogsViewer error handling', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView;

  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterAll(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
  });
  it('shows a dismissed empty-state error again after clearing and failing again', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LogsViewer logs={[]} error="logs unavailable" />);

    expect(screen.getByRole('alert')).toHaveTextContent('logs unavailable');

    await user.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Waiting for log output…')).toBeInTheDocument();

    // Simulates refetch() resetting error to null before the retry fails again
    rerender(<LogsViewer logs={[]} error={null} />);
    rerender(<LogsViewer logs={[]} error="logs unavailable" />);

    expect(screen.getByRole('alert')).toHaveTextContent('logs unavailable');
  });

  it('shows a new error message even if the previous error was dismissed', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LogsViewer logs={[]} error="first error" />);

    await user.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<LogsViewer logs={[]} error="HTTP 503: Service Unavailable" />);
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503: Service Unavailable');
  });

  it('shows a dismissible error banner while keeping existing logs visible', async () => {
    const user = userEvent.setup();
    render(<LogsViewer logs={SAMPLE_LOGS} error="Polling failed" />);

    expect(screen.getByText('[app] started')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Polling failed');

    await user.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('[app] started')).toBeInTheDocument();
  });
});

describe('LogsViewer scroll-to-bottom button', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView;

  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterAll(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
  });

  it('stays outside the scrolling log container with readable contrast and scrolls to latest', async () => {
    const user = userEvent.setup();
    const { container } = render(<LogsViewer logs={SAMPLE_LOGS} />);

    const scroller = container.querySelector('div.overflow-y-auto') as HTMLDivElement;
    Object.defineProperty(scroller, 'scrollHeight', { value: 1200, configurable: true });
    Object.defineProperty(scroller, 'clientHeight', { value: 400, configurable: true });
    Object.defineProperty(scroller, 'scrollTop', { value: 200, configurable: true });

    fireEvent.scroll(scroller);

    const latestBtn = screen.getByRole('button', { name: /latest/i });
    expect(scroller.contains(latestBtn)).toBe(false);
    expect(latestBtn).toHaveClass('bg-slate-800', 'text-slate-100');
    expect(latestBtn).not.toHaveClass('bg-slate-100', 'text-slate-300');

    vi.mocked(Element.prototype.scrollIntoView).mockClear();
    await user.click(latestBtn);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
  });
});
