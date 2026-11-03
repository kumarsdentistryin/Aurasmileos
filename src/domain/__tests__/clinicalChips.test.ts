import { describe, expect, it } from 'vitest';
import {
  appendClinicalSuggestion,
  removeClinicalSuggestion,
  buildComplaintNarrative,
  buildFindingsNarrative,
  macrosForCondition,
  collapseRepeatedNarrative,
  macrosForTooth,
  mergeOwnedNarrative,
  replaceComplaintDuration,
  suggestFeePaiseForPlan,
} from '../clinicalChips';
import { applyRxBundle, buildPostCareWhatsAppMessage } from '../rxBundles';

describe('clinicalChips', () => {
  it('preserves manual narrative when adding a suggestion', () => {
    expect(appendClinicalSuggestion('Doctor-authored note', 'Warm saline rinses')).toBe(
      'Doctor-authored note. Warm saline rinses'
    );
    expect(appendClinicalSuggestion('Warm saline rinses', 'Warm saline rinses')).toBe(
      'Warm saline rinses'
    );
  });
  it('removes only an exact suggestion and keeps manual edits', () => {
    expect(
      removeClinicalSuggestion(
        'Doctor-authored note. Warm saline rinses starting tomorrow.',
        'Warm saline rinses starting tomorrow.'
      )
    ).toBe('Doctor-authored note.');
  });
  it('builds complaint narrative from pain + duration chips', () => {
    const text = buildComplaintNarrative(['night-pain', 'temp-sens'], '1w', 16);
    expect(text).toContain('nocturnal');
    expect(text).toContain('#16');
    expect(text).toContain('one week');
  });

  it('prices an RCT and crown plan from the chart wording', () => {
    expect(
      suggestFeePaiseForPlan(
        'Single-Visit Endodontic Therapy (RCT) + Monolithic Zirconia Crown'
      )
    ).toBe(1800000);
  });

  it('suggests macros for caries', () => {
    const macros = macrosForCondition('CARIES');
    expect(macros.some((m) => m.id === 'composite')).toBe(true);
    expect(macros.some((m) => m.id === 'ssrct-crown')).toBe(true);
  });

  it('offers simple extraction on a first molar and disimpaction only on a third molar', () => {
    const firstMolar = macrosForTooth('EXTRACTION_INDICATED', 16).map((macro) => macro.id);
    const thirdMolar = macrosForTooth('EXTRACTION_INDICATED', 38).map((macro) => macro.id);
    expect(firstMolar).toContain('extraction');
    expect(firstMolar).not.toContain('surgical-disimpact');
    expect(thirdMolar).toContain('surgical-disimpact');
  });

  it('replaces an earlier chip sentence instead of repeating it', () => {
    const first = 'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16.';
    const next = 'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 for approximately one week.';
    expect(mergeOwnedNarrative(first, '', next)).toBe(next);
    expect(mergeOwnedNarrative('Doctor note', '', 'Patient reports pain.')).toBe(
      'Doctor note Patient reports pain.'
    );
    expect(
      collapseRepeatedNarrative(
        'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16. Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 with intermittent / recurrent episodes.'
      )
    ).toBe(
      'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 with intermittent / recurrent episodes.'
    );
    expect(
      collapseRepeatedNarrative(
        'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 with intermittent / recurrent episodes. Patient reports dental discomfort in relation to tooth #16 for approximately one week.'
      )
    ).toBe(
      'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 with intermittent / recurrent episodes.'
    );
    expect(
      replaceComplaintDuration(
        'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 with intermittent / recurrent episodes.',
        'for approximately one week',
        16
      )
    ).toBe(
      'Patient reports sensitivity to cold and hot stimuli in relation to tooth #16 for approximately one week.'
    );
  });

  it('builds findings from chips', () => {
    expect(buildFindingsNarrative(['deep-dentinal'], 36)).toMatch(/#36/);
  });
});

describe('rxBundles', () => {
  it('applies adult pulpitis pack', () => {
    const result = applyRxBundle('adult-pulpitis', []);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.drugs.length).toBeGreaterThanOrEqual(2);
      expect(result.diagnosis.toLowerCase()).toContain('pulpitis');
    }
  });

  it('builds WhatsApp post-care without requiring typing', () => {
    const result = applyRxBundle('post-extraction', []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const msg = buildPostCareWhatsAppMessage({
      patientFirstName: 'Priya',
      clinicName: 'Aura Smile Dental',
      diagnosis: result.diagnosis,
      drugs: result.drugs,
      advice: result.advice,
    });
    expect(msg).toContain('Priya');
    expect(msg).toContain('Prescription:');
  });

  it('builds Hindi WhatsApp post-care from locale chip', () => {
    const result = applyRxBundle('adult-pulpitis', []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const msg = buildPostCareWhatsAppMessage({
      patientFirstName: 'Rajesh',
      clinicName: 'AuraSmile',
      diagnosis: result.diagnosis,
      drugs: result.drugs,
      advice: result.advice,
      locale: 'hi',
    });
    expect(msg).toContain('नमस्ते');
    expect(msg).toContain('Rajesh');
  });
});
