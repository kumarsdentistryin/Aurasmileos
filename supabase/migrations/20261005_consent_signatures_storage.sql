-- AuraSmile OS — Consent Signature Storage Migration
-- Move signatures from localStorage Data URLs to Supabase Storage
-- 2026-10-05

-- Create bucket for consent signatures (if not exists)
insert into storage.buckets (id, name, public)
values ('consent-signatures', 'consent-signatures', false)
on conflict (id) do nothing;

-- Extend clinical_consents table to track signature storage
alter table if exists public.clinical_consents
add column if not exists signature_file_id text,
add column if not exists signature_storage_bucket varchar(100) default 'consent-signatures',
add column if not exists signature_hash varchar(64), -- SHA-256 for tamper detection
add column if not exists legacy_data_url_migrated boolean default false;

-- RLS: Access signatures only within your clinic
create policy "members read consent signatures"
  on storage.objects for select
  using (
    bucket_id = 'consent-signatures'
    and (auth.uid() is not null)
    and exists (
      select 1
      from public.clinical_consents cc
      where cc.signature_file_id = name
      and cc.clinic_id in (select public.user_clinic_ids())
    )
  );

create policy "members upload consent signatures"
  on storage.objects for insert
  with check (
    bucket_id = 'consent-signatures'
    and (auth.uid() is not null)
    and (select count(*) from public.clinic_members where user_id = auth.uid() and invite_status = 'ACTIVE') > 0
  );

-- Audit trail for signature changes
create table if not exists public.consent_signature_audit (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id),
  consent_id uuid not null references public.clinical_consents(id),
  
  action varchar(50), -- 'SIGNED', 'REVOKED', 'MIGRATED_FROM_DATAURL'
  signature_file_id text,
  signature_hash varchar(64),
  performed_by_member_id uuid references public.clinic_members(id),
  
  created_at timestamp with time zone default now()
);

alter table public.consent_signature_audit enable row level security;

create policy "members read signature audit"
  on public.consent_signature_audit for select
  using (clinic_id in (select public.user_clinic_ids()));

create policy "members insert signature audit"
  on public.consent_signature_audit for insert
  with check (clinic_id in (select public.user_clinic_ids()));

-- Index for consent signature lookup
create index if not exists idx_clinical_consents_signature_file_id
  on public.clinical_consents(clinic_id, signature_file_id)
  where signature_file_id is not null;
