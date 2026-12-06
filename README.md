# Nook POS

POS barbershop untuk dipakai dari HP: kasir, antrian/booking, komisi barber, laporan omzet, stok produk, struk WhatsApp.

HTML/CSS/JavaScript tanpa proses build. Data di Supabase, hosting di Vercel.

## Menambah akun kasir
1. Supabase → Authentication → Users → Add user (centang Auto Confirm User).
2. SQL Editor, ganti emailnya:

```sql
insert into public.app_users (user_id, role) select id, 'kasir' from auth.users where email = 'EMAIL_KAMU';  -- atau 'owner'
```

Akun yang tidak terdaftar di `app_users` tidak bisa membaca data apa pun.

## Struktur (MVC)
```
js/
  main.js        titik masuk dan navigasi
  config.js      URL + publishable key Supabase
  models/        data dan hitungan, tidak menyentuh tampilan
  views/         HTML dan event, tidak memanggil database
  controllers/   menghubungkan model dan view
```
Menambah fitur baru: buat `models/x.js`, `views/x.js`, `controllers/x.js`, lalu daftarkan di `main.js`.

Database: `supabase/schema.sql`, lalu `supabase/002_diskon_kembalian.sql` lalu `supabase/003_pengeluaran_tutup_kasir.sql`, `supabase/004_buka_kasir.sql`, `supabase/005_peran_owner_kasir.sql`, `006_kunci_transaksi.sql`, `007_koreksi_kasir_owner.sql`, `008_data_pelanggan.sql` (semuanya sudah diterapkan).

Komisi dihitung dari layanan saja, tidak dari penjualan produk. Perlu internet.
