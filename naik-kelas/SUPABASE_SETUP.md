# Menyiapkan database Supabase Naik Kelas

Workspace ini belum terhubung ke project Supabase: Supabase CLI dan `supabase/config.toml` belum tersedia. Buat project Supabase dari akunmu sendiri, lalu jalankan migration yang sudah ada di repository.

## 1. Buat project

Di Supabase Dashboard, buat project baru pada organisasi yang kamu pilih. Simpan password database di tempat aman. Kalau project temanmu masih bisa dipulihkan atau datanya masih dibutuhkan, cek backup terlebih dahulu sebelum meninggalkannya.

## 2. Buat schema aplikasi

Di project baru, buka **SQL Editor**. Jalankan isi file berikut satu per satu, sesuai urutan, dan tunggu setiap query selesai sebelum lanjut:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_auth_and_security.sql`
3. `supabase/migrations/0003_rls_policies.sql`
4. `supabase/migrations/0004_seed_subjects.sql`
5. `supabase/migrations/0005_seed_demo_tutors.sql` (data tutor demo agar alur booking bisa dicoba)
6. `supabase/migrations/0006_chat_and_notifications.sql`
7. `supabase/migrations/0007_booking_chat_flow.sql`
8. `supabase/migrations/0008_program_marketplace.sql` (workshop, pelatihan, dan program pengembangan karier)
9. `supabase/migrations/0009_program_registration_progress.sql` (form pendaftaran peserta dan pelacakan progres program)

Jalankan tiap file secara utuh. Jangan jalankan ulang `0001` atau `0003` pada database yang sudah berisi schema/policies, karena beberapa perintahnya tidak dirancang untuk diulang.

Migration 0007 menambahkan fungsi ketersediaan jadwal dan pembuatan booking, mengisi jadwal untuk tutor demo, serta membatasi chat kepada peserta booking yang sudah diterima tutor.

Migration 0008 menambahkan penyelenggara program, program dengan satu atau beberapa sesi, pendaftaran peserta, dan pembayaran simulasi. Calon penyedia dapat memilih peran **Learning Provider** saat mendaftar; profil penyelenggara dibuat otomatis dan dapat dilengkapi di Workspace Program. Penyelenggara tetap memakai akun Naik Kelas yang sama, tetapi data program terpisah dari layanan tutor. Workshop, pelatihan, bootcamp, dan program karier ditemukan melalui bagian Pengembangan Karier. Program langsung diterbitkan setelah jadwal valid disimpan. Pembayaran program saat ini adalah simulasi untuk prototype, bukan payment gateway sungguhan.

Migration 0009 menambahkan formulir pendaftaran dengan nama peserta, kontak opsional, dan tujuan mengikuti program. Learning Provider dapat melihat jumlah pendaftar, memperbarui progres 0–100%, dan menulis catatan perkembangan yang dapat dilihat peserta di Program Saya. Jalankan migration ini setelah 0008.

Jalankan pencarian program dan booking setelah semua migration selesai. Jika Workspace Program menampilkan pesan bahwa database marketplace belum siap, jalankan migration 0008 dan 0009 pada project Supabase yang sama lalu muat ulang halaman. Data demo tutor tetap merupakan pratinjau; untuk booking nyata, gunakan tutor yang tersimpan dan sudah diverifikasi di Supabase.

## 3. Hubungkan aplikasi lokal

Di **Project Settings → API** (atau halaman API Keys di dashboard), salin Project URL dan publishable key. Isi nilai tersebut pada `.env.local`:

```text
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
OPENAI_API_KEY=<secret-openai-api-key>
```

`OPENAI_API_KEY` diperlukan agar asisten AI dapat menjawab. Simpan sebagai
secret server-side saja; jangan gunakan prefix `NEXT_PUBLIC_`. Jangan menaruh
database password atau `service_role` key ke variabel `NEXT_PUBLIC_*`, source
code, atau chat. Restart `npm run dev` setelah mengubah `.env.local`.

## 4. Catatan data

Migration ini membuat struktur tabel, fungsi, trigger, kebijakan Row Level Security, dan data mata pelajaran awal. Migration tidak mengembalikan akun pengguna, profil, booking, chat, atau data transaksi dari database lama. Data tersebut hanya dapat dipulihkan dari backup/export database lama.
