import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  X,
  Clock,
  Check,
  MessageCircle,
  Copy,
  AlertCircle,
} from 'lucide-react';
import { Patient } from '../../domain/types';
import {
  TreatmentPlanLine,
  TreatmentAcceptanceStatus,
  setTreatmentAcceptance,
} from '../../domain/treatmentPlan';
import { formatPaiseToInr } from '../../domain/financials';

export interface TreatmentPresentationModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  doctorName: string;
  doctorSpecialty: string;
  lines: TreatmentPlanLine[];
  onUpdateLines: (next: TreatmentPlanLine[]) => void;
}

interface TierGroup {
  id: 'TIER_1_URGENT' | 'TIER_2_RESTORATIVE' | 'TIER_3_AESTHETIC';
  title: string;
  badge: string;
  tagline: string;
  accentColor: string;
  borderColor: string;
  bgLight: string;
  rationale: string;
  lines: TreatmentPlanLine[];
  totalPaise: number;
  estimatedVisits: number;
}

export const TreatmentPresentationModal: React.FC<TreatmentPresentationModalProps> = ({
  isOpen,
  onClose,
  patient,
  doctorName,
  doctorSpecialty,
  lines,
  onUpdateLines,
}) => {
  const [copied, setCopied] = useState(false);
  const patientLines = useMemo(
    () => lines.filter((l) => l.patientId === patient.id),
    [lines, patient.id]
  );

  // Categorize lines into 3 clinical tiers
  const tiers = useMemo<TierGroup[]>(() => {
    const tier1: TreatmentPlanLine[] = [];
    const tier2: TreatmentPlanLine[] = [];
    const tier3: TreatmentPlanLine[] = [];

    patientLines.forEach((line) => {
      const label = line.procedureLabel.toLowerCase();
      if (
        label.includes('pulpectomy') ||
        label.includes('root canal') ||
        label.includes('rct') ||
        label.includes('extract') ||
        label.includes('abscess') ||
        label.includes('pain') ||
        label.includes('emergency')
      ) {
        tier1.push(line);
      } else if (
        label.includes('crown') ||
        label.includes('post') ||
        label.includes('composite') ||
        label.includes('restoration') ||
        label.includes('filling') ||
        label.includes('bridge') ||
        label.includes('inlay') ||
        label.includes('onlay')
      ) {
        tier2.push(line);
      } else {
        tier3.push(line);
      }
    });

    // Fallback if everything fell into one or none
    if (tier1.length === 0 && tier2.length === 0 && tier3.length === 0 && patientLines.length > 0) {
      tier1.push(...patientLines);
    }

    const calcTotal = (items: TreatmentPlanLine[]) =>
      items.reduce((sum, item) => sum + item.feePaise, 0);

    const calcVisits = (items: TreatmentPlanLine[]) =>
      items.reduce((max, item) => Math.max(max, item.estimatedVisits || 1), items.length > 0 ? 1 : 0);

    const groups: TierGroup[] = [
      {
        id: 'TIER_1_URGENT',
        title: 'Tier 1: Infection & Pain Control',
        badge: 'Priority 1 · Essential',
        tagline: 'Stop biological damage, relieve acute pain, and eliminate bacterial infection.',
        accentColor: 'text-rose-700',
        borderColor: 'border-rose-200',
        bgLight: 'bg-rose-50/60',
        rationale: 'Active bacterial penetration into the pulp or bone will worsen rapidly if left unmanaged, risking severe swelling, bone resorption, or systemic spread.',
        lines: tier1,
        totalPaise: calcTotal(tier1),
        estimatedVisits: calcVisits(tier1),
      },
      {
        id: 'TIER_2_RESTORATIVE',
        title: 'Tier 2: Functional Rehabilitation',
        badge: 'Priority 2 · Recommended',
        tagline: 'Restore natural mastication, protect devitalized teeth, and prevent catastrophic vertical root fractures.',
        accentColor: 'text-teal-700',
        borderColor: 'border-teal-200',
        bgLight: 'bg-teal-50/60',
        rationale: 'Endodontically treated teeth become brittle due to moisture loss. A cuspal-coverage monolithic crown protects the investment and restores full bite force.',
        lines: tier2,
        totalPaise: calcTotal(tier2),
        estimatedVisits: calcVisits(tier2),
      },
      {
        id: 'TIER_3_AESTHETIC',
        title: 'Tier 3: Smile Aesthetics & Prophylaxis',
        badge: 'Priority 3 · Preventative',
        tagline: 'Deep periodontal debridement, stain elimination, and preventative enamel remineralization.',
        accentColor: 'text-cyan-700',
        borderColor: 'border-cyan-200',
        bgLight: 'bg-cyan-50/60',
        rationale: 'Subgingival tartar causes progressive periodontal pocket formation and bone loss. Professional ultrasonic prophylaxis preserves lifelong gum attachment.',
        lines: tier3,
        totalPaise: calcTotal(tier3),
        estimatedVisits: calcVisits(tier3),
      },
    ];

    return groups.filter((tier) => tier.lines.length > 0);
  }, [patientLines]);

  const grandTotalPaise = useMemo(
    () => patientLines.reduce((acc, l) => acc + l.feePaise, 0),
    [patientLines]
  );

  const acceptedTotalPaise = useMemo(
    () =>
      patientLines
        .filter((l) => l.acceptance === 'ACCEPTED')
        .reduce((acc, l) => acc + l.feePaise, 0),
    [patientLines]
  );

  const handleToggleTierAcceptance = (tierLines: TreatmentPlanLine[], accept: boolean) => {
    const ids = new Set(tierLines.map((l) => l.id));
    const nextStatus: TreatmentAcceptanceStatus = accept ? 'ACCEPTED' : 'PROPOSED';
    const updated = lines.map((l) => (ids.has(l.id) ? setTreatmentAcceptance(l, nextStatus) : l));
    onUpdateLines(updated);
  };

  const handleAcceptAll = () => {
    const updated = lines.map((l) =>
      l.patientId === patient.id ? setTreatmentAcceptance(l, 'ACCEPTED') : l
    );
    onUpdateLines(updated);
  };

  const generateWhatsAppMessage = () => {
    const header = `🦷 *AuraSmile Dental Care — Clinical Treatment Summary*\nPatient: *${patient.fullName}* (MRN: ${patient.mrn || patient.id})\nDoctor: *${doctorName}* (${doctorSpecialty})\nDate: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}\n\n`;

    let body = `📋 *Recommended Care Options:*\n\n`;

    tiers.forEach((t) => {
      body += `*${t.title}* (~${t.estimatedVisits} visit${t.estimatedVisits > 1 ? 's' : ''})\n`;
      t.lines.forEach((item) => {
        const toothPart = item.toothId ? ` [Tooth #${item.toothId}]` : '';
        body += `  • ${item.procedureLabel}${toothPart} — ${formatPaiseToInr(item.feePaise, false)}\n`;
      });
      body += `  _Subtotal: ${formatPaiseToInr(t.totalPaise, false)}_\n\n`;
    });

    body += `━━━━━━━━━━━━━━━━━━━━━\n`;
    body += `💳 *Total Estimated Care:* ${formatPaiseToInr(grandTotalPaise, false)}\n`;
    body += `✅ *Accepted Care:* ${formatPaiseToInr(acceptedTotalPaise, false)}\n\n`;
    body += `📍 *AuraSmile Dental Suite*\n📞 Contact our care coordinator to reserve your chair appointment slot.`;

    return header + body;
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(generateWhatsAppMessage());
    const phone = patient.phoneNumber ? patient.phoneNumber.replace(/\D/g, '') : '';
    const cleanPhone = phone.startsWith('91') ? phone : `91${phone}`;
    const url = phone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(generateWhatsAppMessage());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // fallback
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white flex items-center justify-between border-b border-teal-800/40">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">Patient Consultation & Treatment Options</h2>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-300">
                  CareStack™ Visual Presenter
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Prepared for <strong className="text-white">{patient.fullName}</strong> · Attending: {doctorName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Top Banner explaining the 3 Tiers */}
          <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div className="text-xs text-teal-950 leading-relaxed">
              <span className="font-bold">Transparent Dental Care Sequencing:</span> Your treatment is structured into chronological priorities so you can choose what to begin with immediately versus phase over subsequent visits.
            </div>
          </div>

          {/* Tiers Grid */}
          <div className="space-y-4">
            {tiers.map((tier) => {
              const allAccepted = tier.lines.length > 0 && tier.lines.every((l) => l.acceptance === 'ACCEPTED');

              return (
                <div
                  key={tier.id}
                  className={`rounded-xl border p-5 transition-all ${
                    allAccepted
                      ? 'border-emerald-300 bg-emerald-50/40 shadow-sm'
                      : `${tier.borderColor} ${tier.bgLight}`
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/70">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          allAccepted ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/80 text-slate-700'
                        }`}>
                          {tier.badge}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{tier.title}</h3>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 max-w-2xl">{tier.tagline}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-xs text-slate-500">Estimated Total</div>
                        <div className="text-base font-bold font-mono text-slate-900">
                          {formatPaiseToInr(tier.totalPaise, false)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleTierAcceptance(tier.lines, !allAccepted)}
                        className={`tactile-btn text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${
                          allAccepted
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm hover:bg-emerald-700'
                            : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        {allAccepted ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Accepted</span>
                          </>
                        ) : (
                          <>
                            <span>Accept Tier</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Clinical Rationale Box */}
                  <div className="mt-3 text-[11px] text-slate-600 flex items-start gap-1.5 bg-white/80 p-2.5 rounded-lg border border-slate-200/60">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span><strong className="text-slate-800">Doctor’s Note:</strong> {tier.rationale}</span>
                  </div>

                  {/* Procedures List */}
                  <div className="mt-3 space-y-2">
                    {tier.lines.map((line) => (
                      <div
                        key={line.id}
                        className="flex items-center justify-between text-xs bg-white rounded-lg p-3 border border-slate-200/70 shadow-2xs"
                      >
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${line.acceptance === 'ACCEPTED' ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          <span className="font-semibold text-slate-800">{line.procedureLabel}</span>
                          {line.toothId != null && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                              Tooth #{line.toothId}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> ~{line.estimatedVisits} sitting(s)
                          </span>
                        </div>
                        <div className="font-mono font-semibold text-slate-900">
                          {formatPaiseToInr(line.feePaise, false)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grand Totals Summary Card */}
          <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400">Total Treatment Investment</div>
              <div className="text-xl font-bold font-mono text-teal-300">
                {formatPaiseToInr(grandTotalPaise, false)}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Currently accepted: <span className="font-mono font-bold text-emerald-400">{formatPaiseToInr(acceptedTotalPaise, false)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAcceptAll}
                className="tactile-btn px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Accept Full Treatment</span>
              </button>

              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="tactile-btn px-4 py-2 rounded-lg bg-teal-600 text-white font-bold text-xs hover:bg-teal-500 transition-colors flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send on WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="tactile-btn px-3 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
                title="Copy breakdown text"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>AuraSmile OS · Case Presentation Engine</span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-700 hover:text-slate-900 font-semibold px-3 py-1.5 rounded-md hover:bg-slate-200 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
