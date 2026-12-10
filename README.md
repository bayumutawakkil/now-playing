<div align="center">

# NowPlaying

**Track, discover, and review everything you're playing, watching, and reading — all in one place.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0F172A?style=for-the-badge&logo=tailwind-css&logoColor=38BDF8)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_PostgreSQL-181818?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](https://supabase.com/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E_Tested-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

[![Live Demo](https://img.shields.io/badge/Live_Demo-nowplaying--capstone.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://nowplaying-capstone.vercel.app)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fbayumutawakkil%2Fnow-playing&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,TMDB_ACCESS_TOKEN_KEY,RAWG_API)

[Features](#features) · [Tech Stack](#tech-stack) · [Project Structure](#project-structure) · [Getting Started](#getting-started) · [Environment Variables](#environment-variables) · [Database Setup](#database-setup-and-schema-notes) · [Documentation](#documentation) · [License](#license)

</div>

---

NowPlaying is a unified media tracking web application built for keeping tabs on everything in your entertainment backlog—spanning **video games, anime, movies, TV series, books, and comics**. Search rich metadata from external catalogs, manage collection status and progress, visualize your habits with analytics, and archive finished titles with personal ratings and reviews.

## Features

- **Unified Multi-Media Library** — Organize and track games, anime, movies, TV series, books, and comics from a single dashboard.
- **Multi-Source Search & Discovery** — Fetch metadata, cover art, and recommendations through Next.js Server Actions integrated with **TMDB**, **RAWG**, **Google Books**, **AniList GraphQL**, and **MangaDex**.
- **Status, Progress & Reviews** — Move items across your backlog, log ongoing progress, and archive completed titles with ratings and written reviews.
- **Activity Analytics & Wrapped** — Explore collection breakdowns and activity summaries powered by interactive **Recharts** visualizations.
- **Secure Authentication** — Sign in with email/password or Google/GitHub OAuth via **Supabase Auth**, protected by PostgreSQL Row Level Security (RLS).

## Tech Stack

| Category | Technologies |
| --- | --- |
| **Frontend & Runtime** | Next.js 16 (App Router), React 19, JavaScript (ES Modules) |
| **Styling** | Tailwind CSS 4 via PostCSS ([`src/app/globals.css`](src/app/globals.css)) |
| **Auth & Database** | Supabase Auth & PostgreSQL (`@supabase/ssr`, `@supabase/supabase-js`) |
| **Charts & Icons** | Recharts, Lucide React |
| **External Metadata APIs** | TMDB, RAWG, Google Books, AniList GraphQL, MangaDex |
| **End-to-End Testing** | Playwright |

## Project Structure

```text
src/
  app/                 Next.js App Router pages and Route Handlers
  components/          UI components and dashboard feature modules
  contexts/            Shared dashboard state (DashboardProvider)
  services/            Server Actions for media search and recommendations
  utils/               Analytics helpers and Supabase browser/server clients
supabase/
  schema.sql           Initial SQL schema for core tables and RLS policies
  migrations/          Incremental SQL migrations (franchise tracker & full schema alignment)
scripts/               Supabase migration runner and franchise catalog sync scripts
tests/                 Playwright end-to-end test suite
public/                Static assets served directly
docs/                  Application architecture and API documentation
```

The `src/app` directory defines application routes by folder structure, including `/login`, `/register`, `/dashboard`, `/dashboard/analytics`, `/dashboard/discovery`, `/dashboard/history`, `/profile`, `/media/[id]`, and `/about`, along with the OAuth callback Route Handler at `/auth/callback`.

## Getting Started

### Prerequisites

- **Node.js 20.9 or later** (required by Next.js 16)
- **npm**
- A **Supabase** project with its Project URL and anon key
- API credentials for the external metadata providers you plan to use: **TMDB** and **RAWG** (a Google Books API key is optional; AniList and MangaDex are queried without an API key in the current codebase)

> [!NOTE]
> Initial table provisioning (`supabase/schema.sql`) is run in the Supabase SQL Editor, followed by the SQL migrations in `supabase/migrations/` (either manually in the SQL Editor or automatically via `npm run db:migrate`).

### Local Installation

1. **Clone the repository and enter the project directory:**

   ```bash
   git clone https://github.com/bayumutawakkil/now-playing.git
   cd now-playing
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment variables:**

   Copy [`.env.example`](.env.example) to `.env.local` in the project root and populate the variables described in [Environment Variables](#environment-variables):

   ```bash
   cp .env.example .env.local
   ```

4. **Initialize the database schema and migrations:**

   Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor, then apply the migrations in [`supabase/migrations/`](supabase/migrations/) (`001_franchise.sql` followed by `002_align_full_schema.sql`), or run `npm run db:migrate`. See [Database Setup and Schema Notes](#database-setup-and-schema-notes) for details.

5. **Configure OAuth *(optional)*:**

   If you want to enable social login, activate the Google and/or GitHub providers in your Supabase Authentication settings and configure the redirect URL to point back to `/auth/callback`.

6. **Start the development server:**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000` in your browser.

### Scripts & Testing

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Next.js development server |
| `npm run build` | Build the application for production |
| `npm run start` | Start the local production server (after building) |
| `npm run lint` | Run ESLint across the project |
| `npm run db:migrate` | Apply all SQL migrations in `supabase/migrations/` and verify schema alignment |
| `npm run db:sync-franchises` | Sync configured franchise catalogs from TMDB into Supabase (server-side) |
| `npx playwright test` | Execute Playwright end-to-end tests |

The Playwright configuration automatically launches `npm run dev` as its test web server. Note that several test scenarios issue live requests against external metadata APIs.

## Environment Variables

All variable names below reflect direct `process.env` references in the codebase. Never commit secrets to the repository—only `NEXT_PUBLIC_*` variables are intended for client-side Supabase configuration.

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL for browser and server clients. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/public key; data access remains enforced by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | For franchise catalog sync | Server-only Supabase service role key used by `scripts/sync-franchises.mjs` to upsert `franchises` and `franchise_entries`. **Never** expose with `NEXT_PUBLIC_`. |
| `TMDB_ACCESS_TOKEN_KEY` | For movie & TV search/recommendations & franchise sync | TMDB Bearer token. Also falls back to `VITE_TMDB_API_KEY` or `NEXT_PUBLIC_TMDB_API_KEY`. |
| `RAWG_API` | For game search/recommendations | RAWG API key. Also falls back to `VITE_RAWG_API_KEY` or `NEXT_PUBLIC_RAWG_API_KEY`. |
| `GOOGLE_BOOK_API` | Optional | Google Books API key; book searches still issue requests without a key if omitted. |

Example `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
TMDB_ACCESS_TOKEN_KEY=your-tmdb-bearer-token
RAWG_API=your-rawg-api-key
GOOGLE_BOOK_API=your-google-books-api-key
```

> [!TIP]
> The `VITE_*` and `NEXT_PUBLIC_*` variants for TMDB and RAWG keys exist strictly as compatibility fallbacks in the codebase and are not recommended for storing server-side secrets.

## Database Setup and Schema Notes

Set up your Supabase database in two steps:

1. **Core Schema — [`supabase/schema.sql`](supabase/schema.sql)**
   Run this first in the Supabase SQL Editor to provision:
   - `public.profiles` — Linked to `auth.users`, including an `on_auth_user_created` trigger that automatically creates a profile when a new user signs up.
   - `public.media_items` — Stores core media collection items.
   - **Row Level Security (RLS)** — Policies restricting media access to rows matching `auth.uid() = user_id`.

2. **Incremental Migrations — `supabase/migrations/`**
   Run in order via the Supabase SQL Editor, or automatically via `npm run db:migrate` (requires `SUPABASE_ACCESS_TOKEN` or an active `npx supabase login` session):
   - [`supabase/migrations/001_franchise.sql`](supabase/migrations/001_franchise.sql) — Adds `franchises` and `franchise_entries` tables, RLS policies, and `external_id` matching index on `media_items`.
   - [`supabase/migrations/002_align_full_schema.sql`](supabase/migrations/002_align_full_schema.sql) — Aligns all extended columns on `media_items` (`units_completed`, `time_invested`, `genre`, `review_text`, `start_date`, `end_date`), enables the `dropped` status, creates `session_logs` with RLS, and hardens `handle_new_user()`.

You can verify schema alignment at any time with:

```bash
node scripts/migrate-supabase.mjs --check-only
```

For a complete breakdown of the currently defined columns and relationships, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentation

- [Application Architecture](docs/ARCHITECTURE.md) — System overview, application flows, code patterns, and database schema breakdown.
- [Routes and Server Actions](docs/API.md) — Reference for App Router routes and external metadata Server Actions.

## License

This project is licensed under the [MIT License](LICENSE).
