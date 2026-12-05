-- Skema Nook POS (satu barbershop). Harga disimpan dalam rupiah (integer).
create schema if not exists private;

create table public.app_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create function private.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.app_users where user_id = (select auth.uid())) $$;

create table public.shop (
  id int primary key default 1 check (id = 1),
  name text not null default 'Nook Barbershop',
  address text not null default '',
  footer text not null default 'Terima kasih, sampai jumpa lagi!'
);
insert into public.shop (id) values (1);

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  commission_pct numeric(5,2) not null default 40 check (commission_pct between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  price int not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  price int not null check (price >= 0),
  stock int not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.queue (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (length(trim(customer_name)) > 0),
  phone text not null default '',
  barber_id uuid references public.barbers(id),
  service_id uuid references public.services(id),
  scheduled_at timestamptz,
  status text not null default 'waiting' check (status in ('waiting','serving','done','cancelled')),
  created_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key,
  created_at timestamptz not null default now(),
  barber_id uuid references public.barbers(id),
  barber_name text,
  customer_name text not null default '',
  customer_phone text not null default '',
  payment_method text not null check (payment_method in ('tunai','qris','transfer')),
  total int not null check (total >= 0),
  commission int not null default 0 check (commission >= 0),
  queue_id uuid references public.queue(id),
  voided_at timestamptz
);
create index sales_created_at_idx on public.sales (created_at);

create table public.sale_items (
  id bigint generated always as identity primary key,
  sale_id uuid not null references public.sales(id) on delete cascade,
  kind text not null check (kind in ('service','product')),
  ref_id uuid not null,
  name text not null,
  price int not null,
  qty int not null check (qty > 0)
);
create index sale_items_sale_id_idx on public.sale_items (sale_id);

-- Akses: hanya akun yang terdaftar di app_users.
alter table public.app_users enable row level security;
create policy own_row on public.app_users for select to authenticated using (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['shop','barbers','services','products','queue','sales','sale_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;
  foreach t in array array['shop','barbers','services','products','queue'] loop
    execute format('grant insert, update on public.%I to authenticated', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check ((select private.is_staff()))', t);
    execute format('create policy staff_update on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;
end $$;
revoke all on public.app_users from anon, authenticated;
grant select on public.app_users to authenticated;
grant usage on schema private to authenticated;
revoke all on function private.is_staff() from public;
grant execute on function private.is_staff() to authenticated;

-- Transaksi: harga, komisi, dan stok dihitung di server dalam satu transaksi.
-- Komisi hanya dari layanan. p_id dari aplikasi mencegah dobel simpan.
create function public.create_sale(
  p_id uuid, p_barber_id uuid, p_customer_name text, p_customer_phone text,
  p_payment_method text, p_items jsonb, p_queue_id uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  it jsonb; v_qty int; v_ref uuid; v_kind text; v_name text; v_price int;
  v_total int := 0; v_service_total int := 0; v_pct numeric := 0; v_barber text;
begin
  if not private.is_staff() then raise exception 'Akses ditolak'; end if;
  if exists (select 1 from public.sales where id = p_id) then return p_id; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Keranjang kosong'; end if;

  if p_barber_id is not null then
    select name, commission_pct into v_barber, v_pct from public.barbers where id = p_barber_id;
    if not found then raise exception 'Barber tidak ditemukan'; end if;
  end if;

  insert into public.sales (id, barber_id, barber_name, customer_name, customer_phone, payment_method, total, queue_id)
  values (p_id, p_barber_id, v_barber, coalesce(p_customer_name,''), coalesce(p_customer_phone,''), p_payment_method, 0, p_queue_id);

  for it in select * from jsonb_array_elements(p_items) loop
    v_kind := it->>'kind'; v_ref := (it->>'id')::uuid; v_qty := (it->>'qty')::int;
    if v_qty is null or v_qty < 1 then raise exception 'Jumlah tidak valid'; end if;
    if v_kind = 'service' then
      if p_barber_id is null then raise exception 'Pilih barber untuk layanan'; end if;
      select name, price into v_name, v_price from public.services where id = v_ref and active;
      if not found then raise exception 'Layanan tidak tersedia'; end if;
      v_service_total := v_service_total + v_price * v_qty;
    elsif v_kind = 'product' then
      update public.products set stock = stock - v_qty
        where id = v_ref and active and stock >= v_qty returning name, price into v_name, v_price;
      if not found then raise exception 'Stok produk tidak cukup'; end if;
    else
      raise exception 'Jenis item tidak valid';
    end if;
    v_total := v_total + v_price * v_qty;
    insert into public.sale_items (sale_id, kind, ref_id, name, price, qty)
    values (p_id, v_kind, v_ref, v_name, v_price, v_qty);
  end loop;

  update public.sales set total = v_total, commission = round(v_service_total * v_pct / 100) where id = p_id;
  if p_queue_id is not null then update public.queue set status = 'done' where id = p_queue_id; end if;
  return p_id;
end $$;

-- Batalkan transaksi: ditandai batal (tidak dihapus) dan stok dikembalikan.
create function public.void_sale(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_staff() then raise exception 'Akses ditolak'; end if;
  update public.sales set voided_at = now() where id = p_id and voided_at is null;
  if not found then return; end if;
  update public.products p set stock = p.stock + i.qty
    from (select ref_id, sum(qty)::int as qty from public.sale_items where sale_id = p_id and kind = 'product' group by ref_id) i
    where p.id = i.ref_id;
end $$;

revoke all on function public.create_sale(uuid,uuid,text,text,text,jsonb,uuid) from public, anon;
revoke all on function public.void_sale(uuid) from public, anon;
grant execute on function public.create_sale(uuid,uuid,text,text,text,jsonb,uuid) to authenticated;
grant execute on function public.void_sale(uuid) to authenticated;
