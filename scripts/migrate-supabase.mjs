#!/usr/bin/env node
/**
 * @file migrate-supabase.mjs
 * @description Menjalankan seluruh file migrasi di supabase/migrations/*.sql
 * ke proyek Supabase melalui Supabase Management API (menggunakan SUPABASE_ACCESS_TOKEN
 * atau sesi login `npx supabase login`), serta memeriksa kesesuaian tabel & kolom.
 *
 * Contoh penggunaan:
 *   npm run db:migrate
 *   node scripts/migrate-supabase.mjs --check-only
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'supabase', 'migrations');
const SQL_FILENAME_ALLOWLIST = /^[0-9a-zA-Z_-]+\.sql$/;

function loadLocalEnvFiles() {
  if (typeof process.loadEnvFile !== 'function') return;
  for (const filename of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(path.join(ROOT_DIR, filename));
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        console.warn(`Peringatan saat membaca ${filename}: ${err.message}`);
      }
    }
  }
}

function resolveProjectRef(supabaseUrl) {
  if (process.env.SUPABASE_PROJECT_REF) {
    return process.env.SUPABASE_PROJECT_REF.trim();
  }
  if (!supabaseUrl) return null;
  try {
    const hostname = new URL(supabaseUrl).hostname;
    const match = hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

async function resolveSupabaseAccessToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) {
    return process.env.SUPABASE_ACCESS_TOKEN.trim();
  }
  const cliTokenPath = path.join(os.homedir(), '.supabase', 'access-token');
  try {
    const raw = await fs.readFile(cliTokenPath, 'utf8');
    const trimmed = raw.trim();
    return trimmed || null;
  } catch {
    return null;
  }
}

async function inspectCurrentSchema(supabaseUrl, anonKey) {
  if (!supabaseUrl || !anonKey) {
    console.log('Variabel NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY belum diatur.');
    return false;
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const checks = [
    { label: 'profiles', table: 'profiles', select: 'id, full_name, avatar_url, updated_at' },
    {
      label: 'media_items (lengkap + external_id)',
      table: 'media_items',
      select:
        'id, user_id, title, type, status, progress, rating, cover_url, external_id, units_completed, time_invested, genre, review_text, start_date, end_date',
    },
    {
      label: 'session_logs',
      table: 'session_logs',
      select: 'id, user_id, media_id, units_added, time_added_seconds, created_at',
    },
    { label: 'franchises', table: 'franchises', select: 'id, slug, name, tmdb_company_id' },
    {
      label: 'franchise_entries',
      table: 'franchise_entries',
      select:
        'id, franchise_id, tmdb_id, media_type, title, group_name, sort_order, release_date, poster_path, synced_at',
    },
  ];

  console.log('\nStatus Skema Supabase Saat Ini:');
  let allMatch = true;

  for (const item of checks) {
    const { error } = await supabase.from(item.table).select(item.select).limit(1);
    if (error) {
      allMatch = false;
      console.log(`  [BELUM SESUAI] ${item.label} -> ${error.message}`);
    } else {
      console.log(`  [SESUAI]       ${item.label}`);
    }
  }

  return allMatch;
}

async function executeSqlViaManagementApi(projectRef, accessToken, sqlText) {
  const endpoint = `https://api.supabase.com/v1/projects/${encodeURIComponent(
    projectRef
  )}/database/query`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sqlText }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`HTTP ${response.status} dari Supabase Management API: ${detail}`);
  }
}

async function main() {
  loadLocalEnvFiles();
  const checkOnly = process.argv.includes('--check-only');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const projectRef = resolveProjectRef(supabaseUrl);

  console.log('=== NowPlaying Supabase Schema Migration ===');

  if (checkOnly) {
    const ok = await inspectCurrentSchema(supabaseUrl, anonKey);
    process.exit(ok ? 0 : 1);
  }

  const accessToken = await resolveSupabaseAccessToken();
  if (!accessToken || !projectRef) {
    await inspectCurrentSchema(supabaseUrl, anonKey);
    console.error('\n[Menunggu Otentikasi Admin Supabase]');
    console.error(
      'Kunci NEXT_PUBLIC_SUPABASE_ANON_KEY tidak memiliki izin DDL (CREATE/ALTER TABLE).'
    );
    console.error('Untuk mengeksekusi migrasi otomatis dari CLI, lakukan salah satu langkah berikut:');
    console.error('  1. Jalankan `npx supabase login`, lalu jalankan kembali `npm run db:migrate`; ATAU');
    console.error(
      '  2. Tambahkan `SUPABASE_ACCESS_TOKEN=<personal-access-token>` ke `.env.local`, lalu jalankan `npm run db:migrate`; ATAU'
    );
    console.error(
      '  3. Salin & jalankan file `supabase/migrations/002_align_full_schema.sql` langsung di Supabase Dashboard -> SQL Editor.'
    );
    process.exit(1);
  }

  const dirEntries = await fs.readdir(MIGRATIONS_DIR, { withFileTypes: true });
  const migrationFiles = dirEntries
    .filter((d) => d.isFile() && SQL_FILENAME_ALLOWLIST.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  for (const filename of migrationFiles) {
    const fullPath = path.resolve(MIGRATIONS_DIR, filename);
    if (!fullPath.startsWith(MIGRATIONS_DIR + path.sep)) continue;

    const sql = await fs.readFile(fullPath, 'utf8');
    console.log(`Menjalankan migrasi: ${filename} ...`);
    await executeSqlViaManagementApi(projectRef, accessToken, sql);
    console.log(`  -> Selesai: ${filename}`);
  }

  const ok = await inspectCurrentSchema(supabaseUrl, anonKey);
  if (ok) {
    console.log('\nSeluruh tabel dan kolom Supabase kini telah 100% sesuai!');
  }
}

main().catch((err) => {
  console.error('\n[Migrasi Gagal]:', err.message);
  process.exit(1);
});
