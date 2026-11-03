-- AuraSmile OS — Consultant Commission Clawback Mechanism
-- Allows clinics to adjust specialist payouts if treatment fails or is cancelled
-- 2026-10-05

create table if not exists public.consultant_payout_adjustments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id),
  consultant_id uuid not null,
  original_payout_id uuid not null,
  
  -- Adjustment reason (PATIENT_CANCELLED, TREATMENT_FAILED, CASE_REOPENED, REFERRAL_DISPUTE, ADMIN_ERROR)
  reason varchar(50) not null,
  adjustment_paise integer not null, -- Negative = clawback; Positive = bonus
  
  -- Audit trail
  adjusted_by_member_id uuid not null references public.clinic_members(id),
  adjusted_at timestamp with time zone default now(),
  notes text,
  
  created_at timestamp with time zone default now()
);

-- Index for clinic + consultant lookup
create index if not exists idx_payout_adjustments_clinic_consultant
  on public.consultant_payout_adjustments(clinic_id, consultant_id);

-- RLS: Clinic members can view/insert adjustments for their clinic
alter table public.consultant_payout_adjustments enable row level security;

create policy "members read adjustments"
  on public.consultant_payout_adjustments for select
  using (clinic_id in (select public.user_clinic_ids()));

create policy "members insert adjustments"
  on public.consultant_payout_adjustments for insert
  with check (
    clinic_id in (select public.user_clinic_ids())
    and public.is_clinic_owner(clinic_id) -- Only OWNER can adjust payouts
  );

-- Computed view: net payout after adjustments
create or replace view consultant_payout_summary as
select
  cp.id,
  cp.consultant_id,
  cp.clinic_id,
  cp.gross_payout_paise,
  cp.tds_withholding_paise,
  coalesce(sum(cpa.adjustment_paise), 0) as total_adjustments_paise,
  cp.gross_payout_paise - cp.tds_withholding_paise + coalesce(sum(cpa.adjustment_paise), 0) as net_payable_paise,
  cp.payment_status
from public.consultant_payouts cp
left join public.consultant_payout_adjustments cpa on cpa.original_payout_id = cp.id
group by cp.id, cp.consultant_id, cp.clinic_id, cp.gross_payout_paise, cp.tds_withholding_paise, cp.payment_status;

grant select on consultant_payout_summary to authenticated;
