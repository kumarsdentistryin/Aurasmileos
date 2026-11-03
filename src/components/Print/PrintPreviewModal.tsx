import React, { useEffect, useRef } from 'react';
import { ExternalLink, Printer, X } from 'lucide-react';

export type BrowserPrintResult =
  | { ok: true }
  | { ok: false; error: string };

export function requestBrowserPrint(): BrowserPrintResult {
  if (typeof window === 'undefined' || typeof window.print !== 'function') {
    return {
      ok: false,
      error: 'Browser printing is unavailable. Open this clinic document in Chrome or Edge and try again.',
    };
  }

  try {
    window.print();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `The browser could not open print preview: ${error.message}`
          : 'The browser could not open print preview. Try Chrome or Edge again.',
    };
  }
}

/** Open clean printable document in new window for iOS/Safari PDF reliability */
export function openPrintableDocument(sheetElement: HTMLElement, title: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const printWin = window.open('', '_blank');
    if (!printWin) return false;
    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((el) => el.outerHTML)
      .join('\n');
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${title}</title>
          ${styles}
          <style>
            body { background: #ffffff !important; color: #0f172a; margin: 0; padding: 24px; font-family: system-ui, -apple-system, sans-serif; }
            .print-sheet { max-width: 800px; margin: 0 auto; box-shadow: none !important; border: none !important; padding: 0 !important; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="print-sheet">${sheetElement.innerHTML}</div>
          <script>
            window.onload = function() {
              setTimeout(function() { window.print(); }, 350);
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
    return true;
  } catch (e) {
    console.warn('[AuraSmile] failed opening printable window:', e);
    return false;
  }
}

interface PrintPreviewModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Preview → Print for Rx, Consent, and any clinic document.
 * Uses `.print-sheet` + `@media print` so only the sheet prints.
 */
export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
}) => {
  const [printError, setPrintError] = React.useState<string | null>(null);
  const [printStarting, setPrintStarting] = React.useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handlePrint = () => {
    setPrintError(null);
    setPrintStarting(true);
    const result = requestBrowserPrint();
    if (!result.ok) {
      if (sheetRef.current && openPrintableDocument(sheetRef.current, title)) {
        setPrintStarting(false);
        return;
      }
      setPrintError(result.error);
    }
    setPrintStarting(false);
  };

  const handleOpenWindow = () => {
    if (sheetRef.current) {
      const opened = openPrintableDocument(sheetRef.current, title);
      if (!opened) {
        setPrintError('Popup was blocked by browser. Please allow popups to open printable PDF sheet.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 print:p-0 print:static print:inset-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50 print:hidden"
        aria-label="Close print preview"
        onClick={onClose}
      />

      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden print:max-w-none print:max-h-none print:rounded-none print:border-0 print:shadow-none">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">{title}</h2>
            {subtitle && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {printError && (
              <span role="alert" className="max-w-[16rem] text-[11px] font-medium text-rose-700">
                {printError}
              </span>
            )}
            <button
              type="button"
              onClick={handleOpenWindow}
              className="tactile-btn hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-2 rounded-[4px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-2xs"
              title="Open dedicated print tab (recommended for iOS Safari / Mobile)"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Dedicated Sheet</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={printStarting}
              className="tactile-btn inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-tight px-3.5 py-2 rounded-[2px] bg-[#0D7377] text-white hover:bg-[#0A5C5F] shadow-xs disabled:cursor-wait disabled:opacity-60"
              title="Print document or select Save as PDF in the browser dialog"
            >
              <Printer className="w-3.5 h-3.5" />
              {printStarting ? 'Opening print preview…' : 'Preview & print'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tactile-btn p-2 rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 bg-slate-100/80 print:p-0 print:bg-white print:overflow-visible">
          <div ref={sheetRef} className="print-sheet mx-auto bg-white border border-slate-200 rounded-lg shadow-sm p-6 md:p-8 print:border-0 print:shadow-none print:rounded-none print:p-0">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
