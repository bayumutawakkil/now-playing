/**
 * @file discovery.js
 * @description Utilitas murni untuk pencocokan koleksi, penyaringan, pengurutan, dan pemilihan seed Discovery.
 */

/**
 * Mencari apakah sebuah rekomendasi sudah ada di koleksi user.
 * @param {Object} rec - Item rekomendasi dari API
 * @param {Array<Object>} allItems - Daftar seluruh media milik user
 * @returns {Object|null} Item koleksi yang cocok, atau null jika belum dimiliki
 */
export function findExistingMediaItem(rec, allItems = []) {
  if (!rec || !Array.isArray(allItems) || allItems.length === 0) return null;

  const recExternalId = String(rec.external_id || rec.id || '').trim();
  const recTitleLower = (rec.title || '').trim().toLowerCase();

  return (
    allItems.find((item) => {
      if (!item || item.type !== rec.type) return false;
      if (item.external_id && recExternalId) {
        return String(item.external_id).trim() === recExternalId;
      }
      return (item.title || '').trim().toLowerCase() === recTitleLower;
    }) || null
  );
}

/**
 * Menyaring dan mengurutkan daftar rekomendasi untuk tampilan Discovery.
 * @param {Array<Object>} recommendations
 * @param {Array<Object>} allItems
 * @param {Object} [options]
 * @param {boolean} [options.hideOwned=false] - Sembunyikan item yang sudah ada di koleksi
 * @param {'relevance'|'rating'|'year'} [options.sortBy='relevance']
 * @returns {Array<Object>}
 */
export function filterAndSortRecommendations(recommendations = [], allItems = [], options = {}) {
  if (!Array.isArray(recommendations)) return [];
  const { hideOwned = false, sortBy = 'relevance' } = options;

  let list = recommendations.slice();

  if (hideOwned) {
    list = list.filter((rec) => !findExistingMediaItem(rec, allItems));
  }

  if (sortBy === 'rating') {
    list.sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0));
  } else if (sortBy === 'year') {
    list.sort((a, b) => (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0));
  }

  return list;
}

/**
 * Memilih 1 item acak dari koleksi user sebagai seed "Acak Favorit" (Surprise Me).
 * Memprioritaskan item dengan rating >= 4 (dan menghindari item yang sedang aktif dipilih).
 * @param {Array<Object>} allItems
 * @param {string|null} currentId
 * @param {Function} [randomFn=Math.random]
 * @returns {Object|null}
 */
export function pickSurpriseMedia(allItems = [], currentId = null, randomFn = Math.random) {
  if (!Array.isArray(allItems) || allItems.length === 0) return null;
  if (allItems.length === 1) return allItems[0];

  const candidates = allItems.filter((item) => item.id !== currentId);
  const favorites = candidates.filter((item) => Number(item.rating) >= 4);
  const pool = favorites.length > 0 ? favorites : candidates;

  const index = Math.floor(randomFn() * pool.length);
  return pool[Math.max(0, Math.min(pool.length - 1, index))] || pool[0];
}
