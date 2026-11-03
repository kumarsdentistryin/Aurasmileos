import React, { useState } from 'react';
import { Activity, Plus, ChevronDown, ChevronUp } from 'lucide-react';

export type BpeScore = '0' | '1' | '2' | '3' | '4' | '*';

export interface SextantBpe {
  ur: BpeScore; // Sextant 1 (17-14)
  ua: BpeScore; // Sextant 2 (13-23)
  ul: BpeScore; // Sextant 3 (24-27)
  ll: BpeScore; // Sextant 4 (37-34)
  la: BpeScore; // Sextant 5 (33-43)
  lr: BpeScore; // Sextant 6 (44-47)
}

export interface PerioPlanSuggestion {
  id: string;
  label: string;
  minutes: number;
  typicalFeePaise: number;
  diagnosis: string;
  plan: string;
}

interface PeriodontalBpeMatrixProps {
  onAddPerioPlan?: (suggestion: PerioPlanSuggestion) => void;
  readOnly?: boolean;
}

const SCORE_LABELS: Record<BpeScore, { label: string; desc: string; color: string; badgeBg: string }> = {
  '0': { label: '0', desc: 'Healthy (<3.5mm, no bleeding/calculus)', color: 'text-emerald-700', badgeBg: 'bg-emerald-100' },
  '1': { label: '1', desc: 'Bleeding on Probing (BOP, pockets <3.5mm)', color: 'text-amber-700', badgeBg: 'bg-amber-100' },
  '2': { label: '2', desc: 'Supra/subgingival Calculus / overhangs', color: 'text-amber-800', badgeBg: 'bg-amber-200' },
  '3': { label: '3', desc: 'Pocket 3.5mm – 5.5mm (Probe black band partially visible)', color: 'text-orange-800', badgeBg: 'bg-orange-200' },
  '4': { label: '4', desc: 'Deep pocket >5.5mm (Probe black band completely submerged)', color: 'text-rose-800', badgeBg: 'bg-rose-200' },
  '*': { label: '*', desc: 'Furcation involvement or pathological mobility (Grade II/III)', color: 'text-purple-800', badgeBg: 'bg-purple-200' },
};

const BPE_SCORES: BpeScore[] = ['0', '1', '2', '3', '4', '*'];

export const PeriodontalBpeMatrix: React.FC<PeriodontalBpeMatrixProps> = ({
  onAddPerioPlan,
  readOnly = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scores, setScores] = useState<SextantBpe>({
    ur: '0',
    ua: '0',
    ul: '0',
    lr: '0',
    la: '0',
    ll: '0',
  });

  const handleScoreChange = (sextant: keyof SextantBpe, score: BpeScore) => {
    if (readOnly) return;
    setScores((prev) => ({ ...prev, [sextant]: score }));
  };

  // Calculate highest score
  const scoreValues: number[] = Object.values(scores).map((s) => {
    if (s === '*') return 4;
    return parseInt(s, 10);
  });
  const maxScore = Math.max(...scoreValues);
  const hasFurcation = Object.values(scores).includes('*');

  let recommendation = 'Periodontally Healthy · Annual routine prophylaxis';
  let badgeColor = 'bg-emerald-100 text-emerald-800 border-emerald-200';
  let macroToSuggest: PerioPlanSuggestion | null = null;

  if (maxScore === 1) {
    recommendation = 'Gingivitis (BOP) · Oral hygiene coaching & gentle prophylaxis';
    badgeColor = 'bg-amber-100 text-amber-800 border-amber-200';
    macroToSuggest = {
      id: 'macro-scaling-polish',
      label: 'Ultrasonic Scaling & Polishing',
      diagnosis: 'Marginal gingivitis with bleeding on probing',
      plan: 'Full mouth supragingival ultrasonic scaling and polishing',
      minutes: 30,
      typicalFeePaise: 150000,
    };
  } else if (maxScore === 2) {
    recommendation = 'Calculus & Plaque Retentive Margins · Ultrasonic Scaling & Polishing';
    badgeColor = 'bg-amber-100 text-amber-900 border-amber-300';
    macroToSuggest = {
      id: 'macro-scaling-curettage',
      label: 'Ultrasonic Scaling + Subgingival Curettage',
      diagnosis: 'Gingivitis with calculus deposits and mild pocketing',
      plan: 'Ultrasonic scaling + subgingival curettage',
      minutes: 45,
      typicalFeePaise: 250000,
    };
  } else if (maxScore === 3) {
    recommendation = 'Moderate Periodontitis (3.5–5.5mm) · Subgingival Root Debridement required';
    badgeColor = 'bg-orange-100 text-orange-900 border-orange-300';
    macroToSuggest = {
      id: 'macro-perio-debridement',
      label: 'Full Mouth Subgingival Root Debridement & Curettage',
      diagnosis: 'Moderate chronic periodontitis with 3.5-5.5mm pocket depths',
      plan: 'Quadrant-wise subgingival ultrasonic debridement and root planing',
      minutes: 45,
      typicalFeePaise: 350000,
    };
  } else if (maxScore >= 4 || hasFurcation) {
    recommendation = 'Severe Periodontitis (>5.5mm / Furcation) · Comprehensive Periodontal Therapy';
    badgeColor = 'bg-rose-100 text-rose-900 border-rose-300';
    macroToSuggest = {
      id: 'macro-perio-surgery',
      label: 'Complex Periodontal Therapy / Flap Evaluation',
      diagnosis: 'Advanced generalized periodontitis with severe bone loss and furcation',
      plan: 'Comprehensive periodontal therapy, flap debridement and regenerative evaluation',
      minutes: 60,
      typicalFeePaise: 600000,
    };
  }

  const renderSextantCell = (
    label: string,
    key: keyof SextantBpe,
    subteeth: string
  ) => {
    const currentScore = scores[key];
    const info = SCORE_LABELS[currentScore];

    return (
      <div className="bg-white rounded-lg border border-slate-200 p-2.5 flex flex-col justify-between shadow-2xs">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className="font-bold text-slate-700">{label}</span>
          <span className="font-mono text-[10px] text-slate-400">{subteeth}</span>
        </div>

        <div className="flex items-center gap-1 justify-between">
          {BPE_SCORES.map((s) => (
            <button
              key={s}
              type="button"
              disabled={readOnly}
              onClick={() => handleScoreChange(key, s)}
              className={`w-6 h-6 rounded text-xs font-mono font-bold transition-all ${
                currentScore === s
                  ? 'bg-slate-900 text-white shadow-xs scale-105 ring-1 ring-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="mt-1.5 text-[10px] truncate text-slate-500 font-medium">
          Score <strong className={info.color}>{currentScore}</strong>: {info.desc.split('(')[0]}
        </div>
      </div>
    );
  };

  return (
    <div className="surface-card rounded-xl border border-slate-200 overflow-hidden text-xs">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-4 py-2.5 flex items-center justify-between bg-gradient-to-r from-slate-50 to-white hover:bg-slate-100/70 transition-colors text-left"
      >
        <div className="flex items-center space-x-2.5">
          <Activity className="w-4 h-4 text-teal-600" />
          <span className="font-bold text-slate-900">Periodontal Screening (BPE Sextants)</span>
          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
            Clinicea™ Probing
          </span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeColor}`}>
            Max BPE: {maxScore} {hasFurcation ? '*' : ''}
          </span>
        </div>

        <div className="flex items-center space-x-2 text-slate-500 text-[11px]">
          <span>{recommendation.split('·')[0]}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded Matrix */}
      {isOpen && (
        <div className="p-4 space-y-3 bg-slate-50/50 border-t border-slate-200 animate-in fade-in duration-100">
          <div className="text-[11px] text-slate-500">
            Standard Basic Periodontal Examination across 6 sextants. Tap the highest probing score in each zone:
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Maxillary (Upper Arch) */}
            {renderSextantCell('Upper Right (UR)', 'ur', '17–14')}
            {renderSextantCell('Upper Anterior (UA)', 'ua', '13–23')}
            {renderSextantCell('Upper Left (UL)', 'ul', '24–27')}

            {/* Mandibular (Lower Arch) */}
            {renderSextantCell('Lower Right (LR)', 'lr', '47–44')}
            {renderSextantCell('Lower Anterior (LA)', 'la', '43–33')}
            {renderSextantCell('Lower Left (LL)', 'll', '34–37')}
          </div>

          {/* Diagnosis & Action Row */}
          <div className="mt-3 p-3 rounded-lg bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-slate-500 block text-[10px] font-semibold uppercase">Periodontal Diagnosis & Plan</span>
              <span className="font-semibold text-slate-800 text-xs">{recommendation}</span>
            </div>

            {macroToSuggest && onAddPerioPlan && (
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onAddPerioPlan(macroToSuggest!)}
                className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-brand)] text-white text-xs font-bold hover:bg-[var(--color-brand-hover)] shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add {macroToSuggest.label} to Plan</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
