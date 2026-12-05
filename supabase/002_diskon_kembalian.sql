-- Tahap 2: diskon dan uang diterima.
alter table public.sales add column discount int not null default 0 check (discount >= 0);
alter table public.sales add column cash_received int check (cash_received >= 0);
drop function public.create_sale(uuid,uuid,text,text,text,jsonb,uuid);

create function public.create_sale(
  p_id uuid, p_barber_id uuid, p_customer_name text, p_customer_phone text,
  p_payment_method text, p_items jsonb, p_queue_id uuid default null,
  p_discount int default 0, p_cash_received int default null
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

  -- Diskon ditanggung toko: komisi tetap dari harga layanan sebelum diskon.
  if coalesce(p_discount,0) < 0 or coalesce(p_discount,0) > v_total then raise exception 'Diskon tidak valid'; end if;
  v_total := v_total - coalesce(p_discount,0);
  if p_payment_method = 'tunai' and p_cash_received < v_total then raise exception 'Uang diterima kurang'; end if;

  update public.sales set total = v_total, discount = coalesce(p_discount,0),
    cash_received = case when p_payment_method = 'tunai' then p_cash_received end,
    commission = round(v_service_total * v_pct / 100) where id = p_id;
  if p_queue_id is not null then update public.queue set status = 'done' where id = p_queue_id; end if;
  return p_id;
end $$;

revoke all on function public.create_sale(uuid,uuid,text,text,text,jsonb,uuid,int,int) from public, anon;
grant execute on function public.create_sale(uuid,uuid,text,text,text,jsonb,uuid,int,int) to authenticated;
