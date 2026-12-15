# HnT — Ruang Kecil Kita Berdua 🌸

Web PWA khusus berdua dengan tema **Soft Pink Lily** (background bunga lily yang mekar dari kuncup mengikuti alur scroll & daun lily sebagai nuansa dasar), maskot pixel-art interaktif, login PIN khusus berdua, update *realtime*, galeri ber-folder dengan **persetujuan hapus bersama**, serta **kirim emoji efek kangen + notifikasi HP (Web Push / WebAPK)**.

## Cara Menjalankan Lokal (Langsung Jalan!)

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`:
- PIN default Partner A (`H`): `1234`
- PIN default Partner B (`T`): `5678`

*(Tanpa Supabase, aplikasi otomatis berjalan di **Mode Preview Lokal** sehingga semua fitur tetap bisa langsung dicoba!)*

## Setup Realtime & Simpan Permanen (Supabase Gratis)

1. Buat proyek gratis di [supabase.com](https://supabase.com).
2. Buka **SQL Editor** di Supabase, *copy-paste* isi `supabase/schema.sql`, lalu klik **Run**.
3. Isi `.env.local` (atau Environment Variables di Vercel):
   - `PARTNER_A_NAME`, `PARTNER_A_ROLE` (`him`/`her`), `PARTNER_A_PIN`
   - `PARTNER_B_NAME`, `PARTNER_B_ROLE` (`him`/`her`), `PARTNER_B_PIN`
   - `RELATIONSHIP_START_DATE` (format ISO, misal `2024-05-12T00:00:00+07:00`)
   - `SESSION_SECRET` (string acak panjang)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

## Setup Notifikasi HP (Web Push VAPID — Gratis)

Generate pasangan kunci VAPID sekali saja:

```bash
npx web-push generate-vapid-keys
```

Masukkan hasilnya ke `.env.local`:
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`

## Install sebagai Aplikasi di HP (PWA / WebAPK)

1. Deploy ke **Vercel** (gratis, HTTPS otomatis).
2. **Android (Chrome):** Buka URL -> ketuk menu 3 titik -> **Install app / Tambah ke layar utama** (otomatis terpasang sebagai WebAPK).
3. **iPhone (Safari iOS 16.4+):** Buka URL -> ketuk tombol **Share** -> **Add to Home Screen**, lalu buka dari ikon di layar utama & ketuk **Aktifkan Notif**.
