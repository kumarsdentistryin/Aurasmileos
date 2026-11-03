import { describe, expect, it, vi } from 'vitest';
import { requestBrowserPrint } from './PrintPreviewModal';

describe('requestBrowserPrint', () => {
  it('invokes the browser print dialog from a supported browser context', () => {
    const print = vi.fn();
    vi.stubGlobal('window', { print });

    expect(requestBrowserPrint()).toEqual({ ok: true });
    expect(print).toHaveBeenCalledOnce();

    vi.unstubAllGlobals();
  });

  it('returns a useful error when browser printing is unavailable', () => {
    vi.stubGlobal('window', {});

    const result = requestBrowserPrint();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Chrome or Edge/i);

    vi.unstubAllGlobals();
  });
});
