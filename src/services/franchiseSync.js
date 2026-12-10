/**
 * @file franchiseSync.js
 * @description Modul server-only untuk sinkronisasi katalog film & serial TV dari TMDB
 * ke tabel Supabase `franchises` dan `franchise_entries` menggunakan SUPABASE_SERVICE_ROLE_KEY.
 *
 * Keamanan:
 * - Hanya boleh dijalankan di lingkungan server / Node.js CLI.
 * - Tidak pernah menggunakan kunci service role dengan prefix NEXT_PUBLIC_.
 * - Tidak pernah menghapus baris lama di franchise_entries (baris lama tetap memiliki synced_at sebelumnya).
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { assignGroupAndSortOrder, buildMediaKey } from '../utils/franchise.js';

if (typeof window !== 'undefined') {
  throw new Error('Keamanan: franchiseSync.js hanya boleh dijalankan di sisi server.');
}

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const DEFAULT_REQUEST_DELAY_MS = 250;
const MAX_TMDB_PAGES = 500;
const UPSERT_BATCH_SIZE = 100;
const CONFIG_FILENAME_ALLOWLIST = /^[a-z0-9-]+\.config\.js$/;
const SLUG_ALLOWLIST = /^[a-z0-9-]+$/;

/**
 * Jeda asinkron antarpermintaan ke TMDB agar tidak terkena rate limit.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Membaca Bearer token TMDB dari environment server dengan pola yang konsisten dengan apiService.js.
 * @returns {string}
 */
function getTmdbBearerToken() {
  const token =
    process.env.TMDB_ACCESS_TOKEN_KEY ||
    process.env.VITE_TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY;

  if (!token) {
    throw new Error(
      'Variabel environment TMDB_ACCESS_TOKEN_KEY belum diatur. Tambahkan token Bearer TMDB pada .env.local.'
    );
  }
  return token;
}

/**
 * Membuat Supabase admin client menggunakan SUPABASE_SERVICE_ROLE_KEY (khusus server).
 * @returns {import('@supabase/supabase-js').SupabaseClient}
 */
function createServiceRoleClient() {
  if (process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'Keamanan: Jangan pernah menyimpan service role key dengan prefix NEXT_PUBLIC_. Gunakan SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new Error('Variabel environment NEXT_PUBLIC_SUPABASE_URL belum diatur.');
  }
  if (!serviceRoleKey) {
    throw new Error(
      'Variabel environment SUPABASE_SERVICE_ROLE_KEY belum diatur. Kunci ini wajib untuk menulis katalog franchise dari sisi server.'
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Melakukan HTTP GET ke TMDB dengan header Bearer standar dan penanganan retry saat HTTP 429.
 *
 * @param {string} endpointPath - Path relatif TMDB (misal '/company/420')
 * @param {string} bearerToken
 * @param {number} delayMs
 * @returns {Promise<Object>}
 */
async function fetchTmdbJson(endpointPath, bearerToken, delayMs = DEFAULT_REQUEST_DELAY_MS) {
  const url = `${TMDB_BASE_URL}${endpointPath}`;
  let attempt = 0;
  const maxAttempts = 3;

  while (attempt < maxAttempts) {
    attempt += 1;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        Authorization: `Bearer ${bearerToken}`,
      },
    });

    if (response.status === 429 && attempt < maxAttempts) {
      const retryAfterHeader = Number(response.headers.get('retry-after'));
      const waitMs = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
        ? retryAfterHeader * 1000
        : delayMs * attempt * 4;
      await sleep(waitMs);
      continue;
    }

    if (!response.ok) {
      throw new Error(`TMDB HTTP ${response.status} saat mengakses ${endpointPath}`);
    }

    const json = await response.json();
    await sleep(delayMs);
    return json;
  }

  throw new Error(`Melebihi batas percobaan request TMDB untuk ${endpointPath}`);
}

/**
 * Memverifikasi ID company pada endpoint resmi TMDB (/3/company/{company_id}).
 *
 * @param {number} companyId
 * @param {string} bearerToken
 * @param {number} delayMs
 * @returns {Promise<{ id: number, name: string, origin_country: string }>}
 */
export async function verifyTmdbCompany(companyId, bearerToken, delayMs = DEFAULT_REQUEST_DELAY_MS) {
  const numericId = Number(companyId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error(`tmdb_company_id tidak valid: ${companyId}`);
  }

  const data = await fetchTmdbJson(`/company/${numericId}`, bearerToken, delayMs);
  if (!data || Number(data.id) !== numericId) {
    throw new Error(`Verifikasi TMDB gagal untuk company ID ${numericId}`);
  }

  return {
    id: Number(data.id),
    name: data.name || `Company ${numericId}`,
    origin_country: data.origin_country || '',
  };
}

/**
 * Menormalisasi struktur include_tmdb_ids atau exclude_tmdb_ids dari konfigurasi
 * menjadi daftar pasangan [{ media_type: 'movie'|'tv', tmdb_id: number }].
 *
 * @param {Object|Array} idConfig
 * @returns {Array<{ media_type: 'movie'|'tv', tmdb_id: number }>}
 */
export function normalizeConfigIdList(idConfig) {
  if (!idConfig) return [];
  const pairs = [];

  if (Array.isArray(idConfig)) {
    for (const entry of idConfig) {
      if (
        entry &&
        (entry.media_type === 'movie' || entry.media_type === 'tv') &&
        Number.isInteger(Number(entry.tmdb_id)) &&
        Number(entry.tmdb_id) > 0
      ) {
        pairs.push({ media_type: entry.media_type, tmdb_id: Number(entry.tmdb_id) });
      }
    }
    return pairs;
  }

  for (const mediaType of ['movie', 'tv']) {
    const ids = Array.isArray(idConfig[mediaType]) ? idConfig[mediaType] : [];
    for (const rawId of ids) {
      const numericId = Number(rawId);
      if (Number.isInteger(numericId) && numericId > 0) {
        pairs.push({ media_type: mediaType, tmdb_id: numericId });
      }
    }
  }

  return pairs;
}

/**
 * Mengubah item mentah TMDB (movie atau tv) menjadi struktur entri katalog.
 *
 * @param {'movie'|'tv'} mediaType
 * @param {Object} item
 * @returns {Object|null}
 */
function mapTmdbItemToRawEntry(mediaType, item) {
  if (!item || !Number.isInteger(Number(item.id))) return null;
  const isMovie = mediaType === 'movie';
  const rawTitle = isMovie
    ? item.title || item.original_title
    : item.name || item.original_name;

  if (!rawTitle || typeof rawTitle !== 'string') return null;

  const rawDate = isMovie ? item.release_date : item.first_air_date;
  const releaseDate =
    typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())
      ? rawDate.trim()
      : null;

  const posterPath =
    typeof item.poster_path === 'string' && item.poster_path.startsWith('/')
      ? item.poster_path
      : null;

  return {
    tmdb_id: Number(item.id),
    media_type: mediaType,
    title: rawTitle.trim(),
    release_date: releaseDate,
    poster_path: posterPath,
  };
}

/**
 * Mengambil seluruh halaman discover/movie atau discover/tv berdasarkan with_companies.
 *
 * @param {'movie'|'tv'} mediaType
 * @param {number} companyId
 * @param {string} bearerToken
 * @param {number} delayMs
 * @returns {Promise<Array<Object>>}
 */
async function fetchAllDiscoverByCompany(mediaType, companyId, bearerToken, delayMs) {
  let currentPage = 1;
  let totalPages = 1;
  const entries = [];

  while (currentPage <= totalPages && currentPage <= MAX_TMDB_PAGES) {
    const endpoint = `/discover/${mediaType}?with_companies=${encodeURIComponent(
      String(companyId)
    )}&include_adult=false&page=${currentPage}`;

    const data = await fetchTmdbJson(endpoint, bearerToken, delayMs);
    totalPages = Math.min(Number(data?.total_pages) || 1, MAX_TMDB_PAGES);

    const results = Array.isArray(data?.results) ? data.results : [];
    for (const item of results) {
      const mapped = mapTmdbItemToRawEntry(mediaType, item);
      if (mapped) {
        entries.push(mapped);
      }
    }

    currentPage += 1;
  }

  return entries;
}

/**
 * Memuat seluruh file *.config.js di folder src/data/franchises secara dinamis.
 * Memungkinkan penambahan franchise baru hanya dengan menambah file konfigurasi baru.
 *
 * @returns {Promise<Array<Object>>}
 */
export async function loadAllFranchiseConfigs() {
  const franchisesDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../data/franchises'
  );

  const dirEntries = await fs.readdir(franchisesDir, { withFileTypes: true });
  const configs = [];

  for (const dirent of dirEntries) {
    if (!dirent.isFile() || !CONFIG_FILENAME_ALLOWLIST.test(dirent.name)) {
      continue;
    }

    const resolvedPath = path.resolve(franchisesDir, dirent.name);
    if (!resolvedPath.startsWith(franchisesDir + path.sep)) {
      continue;
    }

    const imported = await import(pathToFileURL(resolvedPath).href);
    const cfg = imported.default || Object.values(imported)[0];
    if (cfg && typeof cfg.slug === 'string' && SLUG_ALLOWLIST.test(cfg.slug)) {
      configs.push(cfg);
    }
  }

  configs.sort((a, b) => a.slug.localeCompare(b.slug));
  return configs;
}

/**
 * Mengumpulkan dan mengelompokkan seluruh katalog satu franchise dari TMDB
 * (tanpa menulis ke database, berguna untuk pratinjau/dry-run maupun langkah sebelum upsert).
 *
 * @param {Object} config - Konfigurasi franchise
 * @param {Object} [options]
 * @param {number} [options.delayMs=250]
 * @param {(msg: string) => void} [options.logger=console.log]
 * @returns {Promise<{
 *   company: Object|null,
 *   entries: Array<Object>,
 *   stats: Object
 * }>}
 */
export async function collectFranchiseCatalogFromTmdb(config, options = {}) {
  const { delayMs = DEFAULT_REQUEST_DELAY_MS, logger = console.log } = options;

  if (!config || !config.slug || !SLUG_ALLOWLIST.test(config.slug)) {
    throw new Error('Konfigurasi franchise tidak valid atau slug kosong.');
  }

  const bearerToken = getTmdbBearerToken();
  const excludedSet = new Set(
    normalizeConfigIdList(config.exclude_tmdb_ids)
      .map((p) => buildMediaKey(p.media_type, p.tmdb_id))
      .filter(Boolean)
  );
  const includeList = normalizeConfigIdList(config.include_tmdb_ids);

  let verifiedCompany = null;
  const entryMap = new Map();
  let discoveredMovieCount = 0;
  let discoveredTvCount = 0;
  let excludedHitCount = 0;

  if (config.tmdb_company_id) {
    verifiedCompany = await verifyTmdbCompany(config.tmdb_company_id, bearerToken, delayMs);
    logger(
      `[${config.slug}] Company TMDB terverifikasi: "${verifiedCompany.name}" (ID: ${verifiedCompany.id})`
    );

    const discoveredMovies = await fetchAllDiscoverByCompany(
      'movie',
      verifiedCompany.id,
      bearerToken,
      delayMs
    );
    discoveredMovieCount = discoveredMovies.length;

    const discoveredTv = await fetchAllDiscoverByCompany(
      'tv',
      verifiedCompany.id,
      bearerToken,
      delayMs
    );
    discoveredTvCount = discoveredTv.length;

    for (const rawEntry of [...discoveredMovies, ...discoveredTv]) {
      const key = buildMediaKey(rawEntry.media_type, rawEntry.tmdb_id);
      if (!key) continue;
      if (excludedSet.has(key)) {
        excludedHitCount += 1;
        continue;
      }
      entryMap.set(key, rawEntry);
    }
  }

  let manualIncludedCount = 0;
  for (const inc of includeList) {
    const key = buildMediaKey(inc.media_type, inc.tmdb_id);
    if (!key || excludedSet.has(key) || entryMap.has(key)) {
      continue;
    }

    try {
      const detail = await fetchTmdbJson(`/${inc.media_type}/${inc.tmdb_id}`, bearerToken, delayMs);
      const mapped = mapTmdbItemToRawEntry(inc.media_type, detail);
      if (mapped) {
        entryMap.set(key, mapped);
        manualIncludedCount += 1;
      }
    } catch (err) {
      logger(
        `[${config.slug}] Peringatan: Gagal mengambil include manual ${inc.media_type}:${inc.tmdb_id} (${err.message})`
      );
    }
  }

  const orderedEntries = assignGroupAndSortOrder(Array.from(entryMap.values()), config);

  return {
    company: verifiedCompany,
    entries: orderedEntries,
    stats: {
      discoveredMovies: discoveredMovieCount,
      discoveredTv: discoveredTvCount,
      excludedFiltered: excludedHitCount,
      manualIncluded: manualIncludedCount,
      finalTotal: orderedEntries.length,
    },
  };
}

/**
 * Menyinkronkan satu konfigurasi franchise dari TMDB ke Supabase menggunakan service role.
 *
 * @param {Object} config
 * @param {Object} [options]
 * @param {boolean} [options.dryRun=false]
 * @param {number} [options.delayMs=250]
 * @param {(msg: string) => void} [options.logger=console.log]
 * @returns {Promise<Object>}
 */
export async function syncFranchiseConfig(config, options = {}) {
  const { dryRun = false, delayMs = DEFAULT_REQUEST_DELAY_MS, logger = console.log } = options;

  const syncTimestamp = new Date().toISOString();
  const { company, entries, stats } = await collectFranchiseCatalogFromTmdb(config, {
    delayMs,
    logger,
  });

  if (dryRun) {
    logger(
      `[${config.slug}] Mode dry-run selesai: ${entries.length} entri siap di-upsert (movie+tv). Tidak menulis ke database.`
    );
    return {
      slug: config.slug,
      name: config.name,
      company,
      dryRun: true,
      syncedAt: syncTimestamp,
      upsertedCount: 0,
      stalePreservedCount: 0,
      stats,
      entries,
    };
  }

  const supabaseAdmin = createServiceRoleClient();

  // 1. Upsert baris master pada tabel franchises
  const { data: franchiseRow, error: franchiseError } = await supabaseAdmin
    .from('franchises')
    .upsert(
      {
        slug: config.slug,
        name: config.name,
        tmdb_company_id: company ? company.id : config.tmdb_company_id || null,
      },
      { onConflict: 'slug' }
    )
    .select('id, slug, name')
    .single();

  if (franchiseError || !franchiseRow) {
    throw new Error(
      `Gagal upsert franchise "${config.slug}": ${franchiseError?.message || 'Data kosong'}`
    );
  }

  // 2. Upsert katalog ke franchise_entries secara bertahap tanpa menghapus baris lama
  const rowsToUpsert = entries.map((entry) => ({
    franchise_id: franchiseRow.id,
    tmdb_id: entry.tmdb_id,
    media_type: entry.media_type,
    title: entry.title,
    group_name: entry.group_name,
    sort_order: entry.sort_order,
    release_date: entry.release_date,
    poster_path: entry.poster_path,
    synced_at: syncTimestamp,
  }));

  for (let offset = 0; offset < rowsToUpsert.length; offset += UPSERT_BATCH_SIZE) {
    const batch = rowsToUpsert.slice(offset, offset + UPSERT_BATCH_SIZE);
    const { error: entriesError } = await supabaseAdmin
      .from('franchise_entries')
      .upsert(batch, { onConflict: 'franchise_id,media_type,tmdb_id' });

    if (entriesError) {
      throw new Error(
        `Gagal upsert franchise_entries batch ${offset} untuk "${config.slug}": ${entriesError.message}`
      );
    }
  }

  // 3. Periksa baris lama yang tidak muncul di sinkronisasi ini (tetap dipertahankan dengan synced_at lama)
  const { count: staleCount } = await supabaseAdmin
    .from('franchise_entries')
    .select('id', { count: 'exact', head: true })
    .eq('franchise_id', franchiseRow.id)
    .lt('synced_at', syncTimestamp);

  logger(
    `[${config.slug}] Sinkronisasi berhasil: ${rowsToUpsert.length} entri di-upsert, ${
      staleCount || 0
    } entri lama dipertahankan.`
  );

  return {
    slug: config.slug,
    name: config.name,
    franchiseId: franchiseRow.id,
    company,
    dryRun: false,
    syncedAt: syncTimestamp,
    upsertedCount: rowsToUpsert.length,
    stalePreservedCount: staleCount || 0,
    stats,
  };
}

/**
 * Menyinkronkan semua franchise terkonfigurasi (atau satu slug tertentu).
 *
 * @param {Object} [options]
 * @param {string|null} [options.slug=null]
 * @param {boolean} [options.dryRun=false]
 * @param {number} [options.delayMs=250]
 * @param {(msg: string) => void} [options.logger=console.log]
 * @returns {Promise<Array<Object>>}
 */
export async function syncAllFranchises(options = {}) {
  const { slug = null, dryRun = false, delayMs = DEFAULT_REQUEST_DELAY_MS, logger = console.log } = options;

  const allConfigs = await loadAllFranchiseConfigs();
  const targetConfigs = slug
    ? allConfigs.filter((cfg) => cfg.slug === slug.trim().toLowerCase())
    : allConfigs;

  if (targetConfigs.length === 0) {
    throw new Error(
      slug
        ? `Konfigurasi franchise dengan slug "${slug}" tidak ditemukan di src/data/franchises/.`
        : 'Tidak ada file *.config.js ditemukan di src/data/franchises/.'
    );
  }

  const results = [];
  for (const cfg of targetConfigs) {
    const summary = await syncFranchiseConfig(cfg, { dryRun, delayMs, logger });
    results.push(summary);
  }
  return results;
}
