import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LS_EMAIL_KEY } from '@/shared/constants';
import { downloadInvoicePDF } from '@/features/settings/utils/invoice';

const mockText = vi.fn();
const mockSave = vi.fn();

vi.mock('jspdf', () => ({
  jsPDF: class {
    setFont = vi.fn();
    setFontSize = vi.fn();
    setTextColor = vi.fn();
    setDrawColor = vi.fn();
    setLineWidth = vi.fn();
    text = mockText;
    getTextWidth = vi.fn(() => 40);
    line = vi.fn();
    addImage = vi.fn();
    save = mockSave;
  },
}));

describe('downloadInvoicePDF', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses LS_EMAIL_KEY (faas_user_email) for the Bill to section', async () => {
    localStorage.setItem(LS_EMAIL_KEY, 'alice@example.com');
    localStorage.setItem('faas_email', 'stale@example.com');

    await downloadInvoicePDF('inv-1', 'Jun 20, 2026', '€0.00');

    const renderedText = mockText.mock.calls.map(call => call[0]);
    expect(renderedText).toContain('alice@example.com');
    expect(renderedText).toContain('MetaCall Customer');
    expect(renderedText).not.toContain('jose@metacall.io');
    expect(renderedText).not.toContain('José Antonio Dominguez');
    expect(renderedText).not.toContain('stale@example.com');
    expect(renderedText).toContain('€29.99');
    expect(mockSave).toHaveBeenCalledWith('invoice_inv-1.pdf');
  });

  it('falls back to the default email when LS_EMAIL_KEY is missing', async () => {
    localStorage.setItem('faas_email', 'stale@example.com');

    await downloadInvoicePDF('inv-2', 'Jun 20, 2026', '€0.00');

    const renderedText = mockText.mock.calls.map(call => call[0]);
    expect(renderedText).toContain('jose@metacall.io');
    expect(renderedText).not.toContain('stale@example.com');
    expect(mockSave).toHaveBeenCalledWith('invoice_inv-2.pdf');
  });
});
