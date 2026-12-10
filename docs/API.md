# Route dan API aplikasi

## Cakupan

Aplikasi tidak menyediakan REST API CRUD untuk koleksi media. UI menggunakan Supabase client secara langsung untuk Auth dan operasi tabel, sedangkan pencarian/rekomendasi metadata disediakan sebagai Next.js Server Actions. Karena Server Actions bukan route HTTP publik yang dirancang di repository ini, fungsi tersebut tidak memiliki `Method`/`Path` REST stabil untuk dipanggil oleh klien eksternal.

Route Handler HTTP aplikasi yang terdefinisi adalah `GET /auth/callback`.

## Autentikasi

Dashboard diproteksi oleh `src/proxy.js` dan Supabase Auth. Server Actions katalog tidak memeriksa session secara eksplisit di fungsi `apiService.js`; variabel secret penyedia eksternal digunakan di sisi server bila diperlukan. Operasi data koleksi melalui Supabase tunduk pada autentikasi dan RLS database.

## Autentikasi OAuth

### Menukar authorization code

- **Method:** `GET`
- **Path:** `/auth/callback`
- **Autentikasi:** Memerlukan query `code` yang diberikan oleh alur OAuth Supabase; tidak memerlukan session aplikasi yang sudah aktif.
- **Request:**

  ```http
  GET /auth/callback?code=<authorization-code>&next=/dashboard
  ```

  `next` bersifat opsional dan default-nya `/dashboard`.

- **Respons sukses:** Redirect HTTP ke `{origin}{next}` setelah `exchangeCodeForSession` berhasil. Contoh:

  ```http
  HTTP/1.1 307 Temporary Redirect
  Location: https://app.example/dashboard
  ```

- **Respons error:** Jika `code` tidak ada atau pertukaran gagal, redirect ke halaman login:

  ```http
  HTTP/1.1 307 Temporary Redirect
  Location: https://app.example/login?error=auth-failed
  ```

Status redirect ditentukan oleh `NextResponse.redirect`; aplikasi tidak mengembalikan JSON untuk route ini.

## Server Actions pencarian media

Semua fungsi berikut diekspor dari `src/services/apiService.js` yang ditandai `'use server'`. UI memanggilnya sebagai Server Actions Next.js. Argumen di bawah adalah input fungsi, bukan HTTP body/path yang dapat dipanggil langsung dari REST client.

### Pencarian katalog

| Fungsi | Katalog | Input |
| --- | --- | --- |
| `searchMovieOrTV(query)` | TMDB: film dan serial TV | `query: string` |
| `searchAnime(query)` | AniList: anime | `query: string` |
| `searchGame(query)` | RAWG: game | `query: string` |
| `searchBooks(query)` | Google Books: buku | `query: string` |
| `searchBook(query)` | Alias kompatibilitas untuk `searchBooks` | `query: string` |
| `searchComics(query)` | MangaDex: komik/manga | `query: string` |
| `searchComic(query)` | Alias kompatibilitas untuk `searchComics` | `query: string` |

- **Method / Path:** Tidak berlaku sebagai REST endpoint; pemanggilan dilakukan sebagai Server Action.
- **Autentikasi:** Tidak ada pemeriksaan user/session di fungsi pencarian.
- **Request function:**

  ```js
  await searchAnime('Cowboy Bebop');
  ```

- **Response sukses:** Array hasil yang telah dinormalisasi. Field dapat bervariasi menurut penyedia; bentuk umum yang digunakan mencakup `id`, `external_id`, `title`, `type`, `coverUrl`, `authorOrStudio`, `totalLength`, `progressType`, dan `description`. Beberapa provider juga mengisi `score` atau `year`.

  ```json
  [
    {
      "id": "1",
      "external_id": "1",
      "title": "Contoh Judul",
      "type": "anime",
      "coverUrl": "https://example.invalid/cover.jpg",
      "authorOrStudio": "Contoh Studio",
      "totalLength": 12,
      "progressType": "episodes",
      "description": "Deskripsi dari katalog."
    }
  ]
  ```

  Nilai di atas hanya contoh format, bukan hasil tetap dari layanan katalog.

- **Input kosong atau error:** Fungsi mengembalikan `[]`. Error provider dicatat di server (`console.error`); tidak ada objek error JSON atau HTTP status aplikasi yang didefinisikan.

### Rekomendasi

- **Fungsi:** `getRecommendations(type, id, title)`
- **Method / Path:** Tidak berlaku sebagai REST endpoint; pemanggilan dilakukan sebagai Server Action.
- **Autentikasi:** Tidak ada pemeriksaan user/session dalam fungsi.
- **Input:**
  - `type`: salah satu tipe media yang didukung oleh cabang kode, seperti `movie`, `tv`, `game`, `anime`, `comic`, atau `book`.
  - `id`: ID media pada katalog/penyedia (dapat berupa UUID item database).
  - `title`: judul; dapat digunakan untuk pencarian fallback saat ID berbentuk UUID dan untuk fallback Google Books.
- **Request function:**

  ```js
  await getRecommendations('game', '3498', 'Grand Theft Auto V');
  ```

- **Response sukses:** Array rekomendasi. Setiap objek memuat `id`, `title`, `type`, `coverUrl`, `authorOrStudio`, `progressType`, `description`, dan dapat memuat `rating`.
- **Response kosong/error:** `[]` jika judul dan ID sama-sama kosong, penyedia mengembalikan error, atau tidak ada rekomendasi. Fungsi menangkap error dan mencatatnya di server; tidak mengembalikan error JSON.

## Operasi data yang bukan endpoint aplikasi

Form dan dashboard menggunakan Supabase client untuk autentikasi dan tabel. Operasi yang terlihat di kode mencakup sign-in/sign-up/OAuth, baca/tambah/perbarui/hapus `media_items`, serta baca/tambah `session_logs`. Request HTTP di belakangnya ditangani Supabase (`/auth/v1/*` dan `/rest/v1/*`), bukan Route Handler yang didefinisikan oleh aplikasi.

Perhatikan bahwa `supabase/schema.sql` tidak mendefinisikan `session_logs` dan tidak mencakup sejumlah kolom `media_items` yang dipakai UI. Lihat [arsitektur dan catatan skema](ARCHITECTURE.md#kesenjangan-antara-skema-dan-kode-aplikasi) sebelum mengandalkan operasi tersebut.
