-- AuraSmile OS — Inventory Batch & Lot Tracking
-- Track individual batches/lots for compliance audits and expiry recall
-- 2026-10-05

alter table if exists public.inventory_items
add column if not exists batch_id varchar(100),
add column if not exists lot_number varchar(100),
add column if not exists manufacturer_name varchar(255);

-- Create index for batch lookups (e.g., recall by batch)
create index if not exists idx_inventory_batch_lot
  on public.inventory_items(clinic_id, batch_id, lot_number)
  where deleted_at is null;

-- Audit: Track batch/lot changes
create table if not exists public.inventory_batch_audit (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id),
  item_id uuid not null references public.inventory_items(id),
  
  -- Batch info
  batch_id varchar(100),
  lot_number varchar(100),
  manufacturer_name varchar(255),
  
  -- Quantity change
  quantity_change integer,
  reason varchar(100), -- 'STOCK_IN', 'CASE_CONSUMPTION', 'EXPIRED', 'DAMAGE', 'ADJUSTMENT'
  
  -- Who made the change
  performed_by_member_id uuid references public.clinic_members(id),
  
  created_at timestamp with time zone default now()
);

-- RLS for audit
alter table public.inventory_batch_audit enable row level security;

create policy "members read batch audit"
  on public.inventory_batch_audit for select
  using (clinic_id in (select public.user_clinic_ids()));

create policy "members insert batch audit"
  on public.inventory_batch_audit for insert
  with check (clinic_id in (select public.user_clinic_ids()));

-- Function to log batch changes
create or replace function log_inventory_batch_change(
  p_item_id uuid,
  p_batch_id varchar,
  p_lot_number varchar,
  p_quantity_change integer,
  p_reason varchar
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clinic_id uuid;
  v_member_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select clinic_id into v_clinic_id
  from public.inventory_items
  where id = p_item_id;

  if v_clinic_id is null then
    raise exception 'Item not found';
  end if;

  select my_clinic_member_id(v_clinic_id) into v_member_id;

  insert into public.inventory_batch_audit(
    clinic_id, item_id, batch_id, lot_number,
    quantity_change, reason, performed_by_member_id
  )
  values(
    v_clinic_id, p_item_id, p_batch_id, p_lot_number,
    p_quantity_change, p_reason, v_member_id
  );
end;
$$;

grant execute on function log_inventory_batch_change(uuid, varchar, varchar, integer, varchar) to authenticated;
