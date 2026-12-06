-- Tahap 3: pengeluaran dan tutup kasir harian.
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  category text not null check (category in ('listrik','sewa','perlengkapan','gaji','lainnya')),
  note text not null default '',
  amount int not null check (amount > 0),
  from_drawer boolean not null default true,
  voided_at timestamptz
);
create index expenses_created_at_idx on public.expenses (created_at);

create table public.cash_closings (
  id uuid primary key default gen_random_uuid(),
  business_date date not null unique,
  opening int not null check (opening >= 0),
  expected int not null,
  counted int not null check (counted >= 0),
  difference int not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.expenses enable row level security;
alter table public.cash_closings enable row level security;
revoke all on public.expenses, public.cash_closings from anon, authenticated;
grant select, insert, update on public.expenses to authenticated;
grant select on public.cash_closings to authenticated;
create policy staff_read on public.expenses for select to authenticated using ((select private.is_staff()));
create policy staff_insert on public.expenses for insert to authenticated with check ((select private.is_staff()));
create policy staff_update on public.expenses for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_read on public.cash_closings for select to authenticated using ((select private.is_staff()));

-- Hitungan kas dihitung di server (hari menurut WIB): modal + penjualan tunai - pengeluaran dari laci.
create function public.cash_summary(p_date date) returns table (cash_sales int, drawer_expenses int)
language sql stable security definer set search_path = ''
as $$
  select
    coalesce((select sum(total) from public.sales where voided_at is null and payment_method = 'tunai'
      and (created_at at time zone 'Asia/Jakarta')::date = p_date), 0)::int,
    coalesce((select sum(amount) from public.expenses where voided_at is null and from_drawer
      and (created_at at time zone 'Asia/Jakarta')::date = p_date), 0)::int
  where private.is_staff();
$$;

create function public.close_day(p_date date, p_opening int, p_counted int, p_note text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare s record; v_expected int; v_id uuid;
begin
  if not private.is_staff() then raise exception 'Akses ditolak'; end if;
  if exists (select 1 from public.cash_closings where business_date = p_date) then
    raise exception 'Kasir tanggal ini sudah ditutup';
  end if;
  select * into s from public.cash_summary(p_date);
  v_expected := p_opening + s.cash_sales - s.drawer_expenses;
  insert into public.cash_closings (business_date, opening, expected, counted, difference, note)
  values (p_date, p_opening, v_expected, p_counted, p_counted - v_expected, coalesce(p_note,''))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.cash_summary(date), public.close_day(date,int,int,text) from public, anon;
grant execute on function public.cash_summary(date), public.close_day(date,int,int,text) to authenticated;
