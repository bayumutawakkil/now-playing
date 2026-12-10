/**
 * @file index.js
 * @description Registri konfigurasi franchise bawaan untuk referensi UI dan fallback metadata.
 * Pada sisi server, franchiseSync juga memindai seluruh file *.config.js di folder ini secara otomatis
 * sehingga franchise baru cukup ditambahkan sebagai file konfigurasi baru.
 */

import marvelConfig from './marvel.config.js';

export const FRANCHISE_CONFIGS = [marvelConfig];

export const DEFAULT_FRANCHISE_SLUG = marvelConfig.slug;

/**
 * Mengambil konfigurasi statis berdasarkan slug jika terdaftar di kode.
 * @param {string} slug
 * @returns {Object|null}
 */
export function getStaticFranchiseConfig(slug) {
  if (!slug || typeof slug !== 'string') return null;
  const normalized = slug.trim().toLowerCase();
  return FRANCHISE_CONFIGS.find((cfg) => cfg.slug === normalized) || null;
}
