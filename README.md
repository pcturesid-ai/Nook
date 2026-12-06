# Nook POS

POS barbershop untuk dipakai dari HP: kasir, antrian/booking, komisi barber, laporan omzet, stok produk, struk WhatsApp.

HTML/CSS/JavaScript tanpa proses build. Data di Supabase, hosting di Vercel.

## Pemakai dan toko
- Pemilik buka aplikasi, pilih **Daftar**, lalu **Buat toko baru**. Dia jadi owner toko itu.
- Kasir daftar, pilih **Gabung ke toko**, dan memasukkan kode undangan dari owner (Atur, Kasir).
- Data tiap toko terpisah penuh lewat `shop_id` dan aturan akses (RLS) di database.
- Di Supabase, Authentication, Sign In / Providers: **Allow new users to sign up** harus aktif. Matikan **Confirm email** supaya pendaftaran langsung masuk, atau pasang SMTP sendiri karena email bawaan Supabase terbatas jumlahnya.
- Menonaktifkan toko: `update public.shops set status = 'suspended' where id = '...';`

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

Database: `supabase/schema.sql`, lalu `supabase/002_diskon_kembalian.sql` lalu `supabase/003_pengeluaran_tutup_kasir.sql`, `supabase/004_buka_kasir.sql`, `supabase/005_peran_owner_kasir.sql`, `006_kunci_transaksi.sql`, `007_koreksi_kasir_owner.sql`, `008_data_pelanggan.sql`, `009_multi_toko.sql` (semuanya sudah diterapkan).

Komisi dihitung dari layanan saja, tidak dari penjualan produk. Perlu internet.
