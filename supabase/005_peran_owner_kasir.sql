-- Tahap 4: peran owner dan kasir.
-- Owner: semua. Kasir: transaksi, antrian, kas, catat pengeluaran, hanya data hari ini.
-- Menambah akun kasir: buat user di Supabase Auth, lalu
--   insert into public.app_users (user_id, role) select id, 'kasir' from auth.users where email = 'EMAIL';
alter table public.app_users add column role text not null default 'kasir' check (role in ('owner','kasir'));
update public.app_users set role = 'owner';
-- Selanjutnya: private.is_owner(), policy owner_insert/owner_update pada shop, barbers, services, products,
-- read_sales / read_items / read_expenses (kasir hanya hari ini), owner_update pada expenses,
-- dan void_sale khusus owner (semua sudah diterapkan di database).
