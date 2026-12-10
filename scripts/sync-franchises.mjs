#!/usr/bin/env node
/**
 * @file sync-franchises.mjs
 * @description Script CLI untuk menyinkronkan katalog franchise dari TMDB ke Supabase.
 *
 * Contoh penggunaan:
 *   node scripts/sync-franchises.mjs
 *   node scripts/sync-franchises.mjs marvel
 *   node scripts/sync-franchises.mjs --dry-run
 *   node scripts/sync-franchises.mjs marvel --delay=300
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncAllFranchises } from '../src/services/franchiseSync.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Memuat file environment lokal (.env.local lalu .env) jika fitur loadEnvFile tersedia di Node.js,
 * tanpa pernah mencetak isi variabel rahasia ke konsol.
 */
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

function parseCliArgs(argv) {
  let slug = null;
  let dryRun = false;
  let delayMs = 250;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--delay=')) {
      const parsed = Number(arg.split('=')[1]);
      if (Number.isFinite(parsed) && parsed >= 0) {
        delayMs = parsed;
      }
    } else if (!arg.startsWith('--') && !slug) {
      if (!/^[a-z0-9-]+$/i.test(arg)) {
        throw new Error(`Slug franchise tidak valid: "${arg}"`);
      }
      slug = arg.toLowerCase();
    }
  }

  return { slug, dryRun, delayMs };
}

async function main() {
  loadLocalEnvFiles();
  const { slug, dryRun, delayMs } = parseCliArgs(process.argv.slice(2));

  console.log('=== NowPlaying Franchise Catalog Sync ===');
  console.log(
    `Target: ${slug || 'semua franchise'} | Mode: ${dryRun ? 'DRY-RUN (tanpa tulis DB)' : 'UPSERT SUPABASE'} | Jeda TMDB: ${delayMs}ms`
  );

  const results = await syncAllFranchises({
    slug,
    dryRun,
    delayMs,
    logger: (msg) => console.log(msg),
  });

  for (const res of results) {
    console.log(`\nRingkasan "${res.name}" (${res.slug}):`);
    console.log(`  - Discover Movie TMDB : ${res.stats.discoveredMovies}`);
    console.log(`  - Discover TV TMDB    : ${res.stats.discoveredTv}`);
    console.log(`  - Dikecualikan        : ${res.stats.excludedFiltered}`);
    console.log(`  - Include Manual      : ${res.stats.manualIncluded}`);
    console.log(`  - Total Katalog Akhir : ${res.stats.finalTotal}`);

    if (res.dryRun && Array.isArray(res.entries)) {
      const groupCounts = res.entries.reduce((acc, item) => {
        const g = item.group_name || 'Lainnya';
        acc[g] = (acc[g] || 0) + 1;
        return acc;
      }, {});
      console.log('  - Distribusi Grup:');
      for (const [groupName, count] of Object.entries(groupCounts)) {
        console.log(`      * ${groupName}: ${count} judul`);
      }
    } else {
      console.log(`  - Di-upsert ke DB     : ${res.upsertedCount}`);
      console.log(`  - Baris lama terjaga  : ${res.stalePreservedCount}`);
    }
  }

  console.log('\nSelesai.');
}

main().catch((err) => {
  console.error('\n[Franchise Sync Gagal]:', err.message);
  process.exit(1);
});
