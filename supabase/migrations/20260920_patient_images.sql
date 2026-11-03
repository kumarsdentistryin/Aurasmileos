-- Migration: 20260920_patient_images.sql
-- Table and policies for clinical patient radiology/images (API-2, DB-3, F15)

create table if not exists public.clinical_patient_images (
  id text primary key,
  clinic_id uuid references public.clinics (id) on delete set null,
  patient_id text not null,
  patient_name text not null default '',
  target_tooth_id int,
  title text not null default '',
  image_url text not null,
  clinical_notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists clinical_patient_images_clinic_idx
  on public.clinical_patient_images (clinic_id, created_at desc);

create index if not exists clinical_patient_images_patient_idx
  on public.clinical_patient_images (patient_id, created_at desc);

alter table public.clinical_patient_images enable row level security;

drop policy if exists "members read patient images" on public.clinical_patient_images;
create policy "members read patient images"
  on public.clinical_patient_images for select
  using (
    clinic_id is null
    or clinic_id in (select public.user_clinic_ids())
  );

drop policy if exists "members insert patient images" on public.clinical_patient_images;
create policy "members insert patient images"
  on public.clinical_patient_images for insert
  with check (
    clinic_id is null
    or clinic_id in (select public.user_clinic_ids())
  );
