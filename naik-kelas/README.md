# Naik Kelas

Naik Kelas adalah integrated learning marketplace yang menghubungkan learner,
tutor individu, praktisi, instruktur, dan lembaga penyedia pembelajaran dalam
satu platform.

## Fokus Produk

- Bimbingan belajar akademik.
- Kursus dan pengembangan keterampilan.
- Workshop dan pelatihan profesional.
- Program sertifikasi dan pengembangan karier.
- Pembelajaran online, luring, dan hybrid.

## Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- Supabase
- PostgreSQL
- Leaflet

## Menjalankan Lokal

```bash
npm install
npm run dev
```

Aplikasi tersedia di `http://localhost:3000`.

## Environment

Gunakan environment Supabase yang aman:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
OPENAI_API_KEY
```

`OPENAI_API_KEY` dipakai server-side oleh endpoint AI. Simpan di `.env.local`
untuk pengembangan lokal atau di secret environment pada hosting. Jangan
menaruh service role key atau secret API di source code atau variabel publik
Next.js.

## Pengujian

```bash
npm run lint
npm run build
```
