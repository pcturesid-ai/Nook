# Nook POS

POS barbershop untuk dipakai dari HP: kasir, antrian/booking, komisi barber, laporan omzet, stok produk, struk WhatsApp.

HTML/CSS/JavaScript tanpa proses build. Data di Supabase, hosting di Vercel.

## Menambah akun kasir
1. Supabase → Authentication → Users → Add user (centang Auto Confirm User).
2. SQL Editor, ganti emailnya:

```sql
insert into public.app_users (user_id) select id from auth.users where email = 'EMAIL_KAMU';
```

Akun yang tidak terdaftar di `app_users` tidak bisa membaca data apa pun.

## File
- `app.js` tampilan dan alur, `api.js` koneksi Supabase, `config.js` URL + publishable key
- `supabase/schema.sql` struktur awal database, lalu `supabase/002_diskon_kembalian.sql` (keduanya sudah diterapkan)

Komisi dihitung dari layanan saja, tidak dari penjualan produk. Perlu internet.
