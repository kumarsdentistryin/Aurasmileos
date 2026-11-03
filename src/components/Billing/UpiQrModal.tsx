import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Check, Copy, ShieldCheck } from 'lucide-react';
import { formatPaiseToInr } from '../../domain/financials';

interface UpiQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  upiUrl: string;
  amountPaise: number;
  payeeName: string;
  vpa: string;
  receiptNo: string;
}

export const UpiQrModal: React.FC<UpiQrModalProps> = ({
  isOpen,
  onClose,
  upiUrl,
  amountPaise,
  payeeName,
  vpa,
  receiptNo,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!upiUrl || !isOpen) return;

    let isMounted = true;
    QRCode.toDataURL(upiUrl, {
      width: 280,
      margin: 1,
      color: {
        dark: '#0A141D', // Deep Surgical Obsidian
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (isMounted) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('[AuraSmile] Failed to generate UPI QR code:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [upiUrl, isOpen]);

  if (!isOpen) return null;

  const handleCopyVpa = () => {
    navigator.clipboard.writeText(vpa);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upi-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close UPI QR Code"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center pb-4 border-b border-slate-100">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Instant UPI Desk Collection</span>
          </div>
          <h3 id="upi-qr-title" className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">
            {formatPaiseToInr(amountPaise, true)}
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            Invoice: <span className="font-mono font-semibold text-slate-700">{receiptNo}</span>
          </p>
        </div>

        {/* QR Code Presentation Frame */}
        <div className="my-5 flex flex-col items-center justify-center">
          <div className="rounded-xl border-2 border-slate-900/10 bg-white p-3 shadow-sm">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Scan to pay ${formatPaiseToInr(amountPaise)} via UPI`}
                className="h-56 w-56 object-contain"
              />
            ) : (
              <div className="flex h-56 w-56 items-center justify-center bg-slate-50 text-xs text-slate-400">
                Generating QR...
              </div>
            )}
          </div>
          <p className="mt-3 text-center text-xs font-semibold text-slate-700">
            Scan with any UPI App
          </p>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-bold text-slate-400 font-mono tracking-wide">
            <span>GPay</span> · <span>PhonePe</span> · <span>Paytm</span> · <span>BHIM</span>
          </div>
        </div>

        {/* Payee Details & VPA Copy */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1.5">
          <div className="flex justify-between items-center text-slate-600">
            <span className="text-[11px]">Payee:</span>
            <span className="font-semibold text-slate-900 truncate max-w-[180px]">{payeeName}</span>
          </div>
          <div className="flex justify-between items-center text-slate-600">
            <span className="text-[11px]">UPI ID:</span>
            <div className="flex items-center gap-1 font-mono font-bold text-slate-800">
              <span>{vpa}</span>
              <button
                type="button"
                onClick={handleCopyVpa}
                title="Copy VPA"
                className="rounded p-0.5 hover:bg-slate-200 text-slate-500 transition-colors"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors shadow-xs"
          >
            Done · Payment Received
          </button>
        </div>
      </div>
    </div>
  );
};
