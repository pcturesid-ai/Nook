-- Tahap 3b: buka kasir (modal awal laci). Tutup kasir memakai modal ini bila ada.
create table public.cash_openings (
  business_date date primary key,
  amount int not null check (amount >= 0),
  created_at timestamptz not null default now()
);
alter table public.cash_openings enable row level security;
revoke all on public.cash_openings from anon, authenticated;
grant select, insert on public.cash_openings to authenticated;
create policy staff_read on public.cash_openings for select to authenticated using ((select private.is_staff()));
create policy staff_insert on public.cash_openings for insert to authenticated with check ((select private.is_staff()));
-- close_day diperbarui: memakai cash_openings.amount, atau p_opening bila belum buka kasir.
