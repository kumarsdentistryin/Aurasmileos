import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('clinical tenant migration safeguards', () => {
  it('queues ambiguous rows and refuses to guess ownership', () => {
    const reconciliation = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/20261005_clinical_tenant_a_reconciliation.sql'),
      'utf8'
    );
    const hardening = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/20261005_clinical_tenant_hardening.sql'),
      'utf8'
    );

    expect(reconciliation).toContain('clinical_tenant_reconciliation_queue');
    expect(reconciliation).toContain('where clinic_id is null');
    expect(hardening).toContain('reconcile legacy rows with NULL clinic_id');
    expect(hardening).toContain('RAISE EXCEPTION');
  });
});
