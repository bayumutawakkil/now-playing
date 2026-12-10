# Arsitektur NowPlaying

## Gambaran sistem

NowPlaying adalah aplikasi Next.js App Router. Halaman dirender melalui route di `src/app`; komponen interaktif menggunakan React Client Components. Client Supabase browser digunakan oleh UI untuk autentikasi dan operasi PostgreSQL, sedangkan Supabase server client digunakan oleh OAuth callback dan middleware proxy.

```text
Browser
  ├─ Halaman dan komponen Next.js (src/app, src/components)
  ├─ Supabase browser client (@supabase/ssr)
  │    ├─ Supabase Auth
  │    └─ Supabase PostgREST → PostgreSQL
  └─ Next.js Server Actions (src/services/apiService.js)
       ├─ TMDB
       ├─ RAWG
       ├─ Google Books
       ├─ AniList GraphQL
       └─ MangaDex
```

Data katalog dan sesi autentikasi berasal dari Supabase. Server Actions mencari katalog atau rekomendasi pada penyedia metadata eksternal; hasil pencarian dinormalisasi menjadi bentuk data yang digunakan form UI. Pembuatan, pembaruan, dan penghapusan koleksi dilakukan melalui Supabase client, bukan melalui REST API aplikasi buatan sendiri.

## Alur utama

1. Pengguna membuka halaman; `src/proxy.js` memeriksa Supabase user untuk melindungi `/dashboard*`, mengarahkan user tanpa sesi ke `/login`, dan mengarahkan user yang sudah login dari `/login` atau `/register` ke dashboard.
2. Login email/password dan OAuth menggunakan Supabase Auth. OAuth kembali melalui `GET /auth/callback`, yang menukar authorization code menjadi session.
3. `DashboardProvider` di `src/contexts/DashboardContext.jsx` mengambil user, `media_items`, dan data `session_logs`, lalu menyiapkan state koleksi serta ringkasan.
4. `AddMediaForm` memanggil Server Actions di `src/services/apiService.js` untuk pencarian, kemudian menyimpan pilihan ke `media_items` melalui Supabase.
5. Aksi dashboard memperbarui media atau mencatat sesi/progres ke Supabase; fungsi di `src/utils/analytics.js` menghitung statistik lokal untuk kartu, grafik, dan modal Wrapped.

## Pola kode

- **App Router dan modularitas komponen:** folder `src/app` memetakan URL ke page/layout; komponen fitur dashboard dipisahkan dalam `src/components/dashboard`.
- **Context untuk state fitur:** `DashboardProvider` berbagi user, koleksi, statistik, dan handler lintas tab dashboard.
- **Lapisan integrasi eksternal:** `src/services/apiService.js` berisi fungsi `use server` untuk search/recommendation. Kode UI tidak membuat endpoint REST untuk layanan tersebut.
- **Client factory Supabase:** `src/utils/supabase/client.js` membuat browser client; `src/utils/supabase/server.js` membuat server client dengan cookie Next.js.
- **Utilitas analitik murni:** `src/utils/analytics.js` memisahkan agregasi Wrapped dan distribusi koleksi dari komponen UI.

Repository tidak menunjukkan implementasi Service-Repository atau MVC tradisional. Akses database dilakukan langsung oleh Context dan komponen melalui Supabase client.

## Skema database yang tersedia

Skema sumber adalah `supabase/schema.sql`; tabel berikut merupakan struktur yang benar-benar dibuat oleh file itu.

### `public.profiles`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | UUID | Primary key dan foreign key ke `auth.users(id)`; cascade saat user dihapus. |
| `full_name` | TEXT | Nama profil. |
| `avatar_url` | TEXT | URL avatar. |
| `updated_at` | TIMESTAMPTZ | Default waktu UTC saat ini. |

Trigger `on_auth_user_created` menjalankan `handle_new_user()` setelah insert ke `auth.users`, mengisi `full_name` dari metadata atau email dan `avatar_url` dari metadata.

### `public.media_items`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | UUID | Primary key, default `gen_random_uuid()`. |
| `user_id` | UUID | Foreign key ke `auth.users(id)`, wajib, cascade saat user dihapus. |
| `title` | TEXT | Judul wajib. |
| `type` | TEXT | Check constraint: `game`, `anime`, `movie`, `tv`, `book`, `comic`, `lifestyle`. |
| `status` | TEXT | Check constraint: `playing`, `backlog`, `completed`. |
| `progress` | TEXT | Progres bebas. |
| `rating` | INTEGER | Rating opsional, dibatasi 1–5. |
| `cover_url` | TEXT | URL cover. |
| `created_at` | TIMESTAMPTZ | Waktu pembuatan, default UTC saat ini. |

### Relasi dan akses

- `profiles.id` dan `media_items.user_id` mengacu pada `auth.users.id`.
- RLS aktif pada `profiles` dan `media_items`.
- Policy `media_items` membatasi SELECT, INSERT, UPDATE, dan DELETE pada user yang `auth.uid()`-nya sama dengan `user_id`.
- Policy `profiles` mengizinkan SELECT dan UPDATE hanya untuk profil dengan `id` sama dengan `auth.uid()`. Trigger pembuatan profil berjalan sebagai `SECURITY DEFINER`.

## Kesenjangan antara skema dan kode aplikasi

`schema.sql` hanya mendefinisikan tabel dan kolom di atas. Kode aplikasi juga menggunakan:

- kolom `media_items`: `external_id`, `units_completed`, `time_invested`, `genre`, `review_text`, `start_date`, dan `end_date`;
- tabel `session_logs`, dengan akses ke `user_id`, `media_id`, `units_added`, `time_added_seconds`, dan `created_at`.
- status `dropped`, yang dipakai UI untuk pengarsipan tetapi tidak termasuk nilai yang diizinkan check constraint `media_items.status` (`playing`, `backlog`, `completed`).

Kolom/tabel tersebut tidak didefinisikan dalam SQL yang tersedia. Penyimpanan status `dropped` juga ditolak oleh check constraint saat ini. Dengan demikian, skema saat ini bukan setup database lengkap untuk seluruh operasi dashboard; query terkait dapat mengembalikan error sampai database dilengkapi. Dokumentasi ini tidak mengasumsikan tipe, constraint, atau policy tambahan yang belum ada di repository.
