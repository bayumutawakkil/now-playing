/**
 * @file franchise.js
 * @description Kumpulan fungsi murni (pure functions) untuk pencocokan koleksi user
 * terhadap katalog franchise, penghitungan progres keseluruhan & per grup, serta
 * penentuan group_name dan sort_order berbasis konfigurasi.
 */

const ALLOWED_FRANCHISE_MEDIA_TYPES = new Set(['movie', 'tv']);
const SAFE_TMDB_POSTER_REGEX = /^\/[A-Za-z0-9._-]+$/;

/**
 * Prioritas status ketika user memiliki lebih dari satu baris media_items
 * dengan pasangan (type, external_id) yang sama.
 */
const STATUS_PRIORITY = {
  completed: 4,
  playing: 3,
  backlog: 2,
  dropped: 1,
};

/**
 * Membangun kunci komposit unik berdasarkan media_type dan external_id / tmdb_id.
 * Mencegah tabrakan ID numerik antara movie dan tv di TMDB.
 *
 * @param {string} mediaType - 'movie' atau 'tv'
 * @param {string|number} externalId - ID TMDB
 * @returns {string|null}
 */
export function buildMediaKey(mediaType, externalId) {
  if (!mediaType || !ALLOWED_FRANCHISE_MEDIA_TYPES.has(mediaType)) {
    return null;
  }
  if (externalId === null || externalId === undefined) {
    return null;
  }
  const idStr = String(externalId).trim();
  if (!idStr) {
    return null;
  }
  return `${mediaType}:${idStr}`;
}

/**
 * Menghasilkan URL poster TMDB ukuran w500 yang telah divalidasi, atau gambar placeholder.
 *
 * @param {string|null|undefined} posterPath
 * @param {string} [title='No Poster']
 * @returns {string}
 */
export function getTmdbPosterUrl(posterPath, title = 'No Poster') {
  if (typeof posterPath === 'string' && SAFE_TMDB_POSTER_REGEX.test(posterPath.trim())) {
    return `https://image.tmdb.org/t/p/w500${posterPath.trim()}`;
  }
  return `https://placehold.co/500x750/0f172a/94a3b8?text=${encodeURIComponent(title || 'No Poster')}`;
}

/**
 * Menentukan nama grup dan indeks urutan grup dari sebuah release_date berdasarkan konfigurasi franchise.
 *
 * @param {string|null|undefined} releaseDate - Tanggal format YYYY-MM-DD
 * @param {Object} config - Konfigurasi franchise ({ groups, fallback_group })
 * @returns {{ groupName: string, groupIndex: number }}
 */
export function resolveFranchiseGroup(releaseDate, config = {}) {
  const groups = Array.isArray(config?.groups) ? config.groups : [];
  const fallbackGroup = config?.fallback_group || 'Lainnya';

  if (typeof releaseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) {
    for (let i = 0; i < groups.length; i += 1) {
      const group = groups[i];
      const afterStart = !group.start_date || releaseDate >= group.start_date;
      const beforeEnd = !group.end_date || releaseDate <= group.end_date;
      if (afterStart && beforeEnd) {
        return { groupName: group.name, groupIndex: i };
      }
    }
  }

  return { groupName: fallbackGroup, groupIndex: groups.length };
}

/**
 * Menghitung group_name dan sort_order untuk daftar entri mentah berdasarkan konfigurasi franchise.
 *
 * @param {Array<Object>} rawEntries - Daftar entri ({ tmdb_id, media_type, title, release_date, poster_path })
 * @param {Object} config - Konfigurasi franchise
 * @returns {Array<Object>} Daftar entri terurut lengkap dengan group_name dan sort_order (mulai dari 1)
 */
export function assignGroupAndSortOrder(rawEntries, config = {}) {
  if (!Array.isArray(rawEntries)) return [];

  const decorated = rawEntries
    .filter((entry) => entry && ALLOWED_FRANCHISE_MEDIA_TYPES.has(entry.media_type))
    .map((entry) => {
      const cleanDate =
        typeof entry.release_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.release_date)
          ? entry.release_date
          : null;
      const { groupName, groupIndex } = resolveFranchiseGroup(cleanDate, config);
      return {
        ...entry,
        release_date: cleanDate,
        group_name: groupName,
        _groupIndex: groupIndex,
      };
    });

  decorated.sort((a, b) => {
    if (a._groupIndex !== b._groupIndex) {
      return a._groupIndex - b._groupIndex;
    }
    if (a.release_date && b.release_date && a.release_date !== b.release_date) {
      return a.release_date.localeCompare(b.release_date);
    }
    if (a.release_date && !b.release_date) return -1;
    if (!a.release_date && b.release_date) return 1;

    const titleCompare = String(a.title || '').localeCompare(String(b.title || ''));
    if (titleCompare !== 0) return titleCompare;

    if (a.media_type !== b.media_type) {
      return a.media_type.localeCompare(b.media_type);
    }
    return Number(a.tmdb_id) - Number(b.tmdb_id);
  });

  return decorated.map(({ _groupIndex, ...entry }, index) => ({
    ...entry,
    sort_order: index + 1,
  }));
}

/**
 * Mencocokkan koleksi user (media_items) ke katalog entri franchise berdasarkan
 * pasangan (media_type + external_id). Hanya memproses media_type 'movie' dan 'tv'.
 *
 * @param {Array<Object>} entries - Entri katalog dari franchise_entries
 * @param {Array<Object>} mediaItems - Koleksi user dari media_items
 * @returns {Array<Object>} Entri katalog yang diperkaya status kepemilikan user
 */
export function matchCollection(entries, mediaItems) {
  if (!Array.isArray(entries)) return [];
  const safeMediaItems = Array.isArray(mediaItems) ? mediaItems : [];

  const userCollectionMap = new Map();

  for (const item of safeMediaItems) {
    if (!item) continue;
    const key = buildMediaKey(item.type, item.external_id);
    if (!key) continue;

    const existing = userCollectionMap.get(key);
    if (!existing) {
      userCollectionMap.set(key, item);
    } else {
      const existingPriority = STATUS_PRIORITY[existing.status] || 0;
      const currentPriority = STATUS_PRIORITY[item.status] || 0;
      if (currentPriority > existingPriority) {
        userCollectionMap.set(key, item);
      }
    }
  }

  return entries
    .filter((entry) => entry && ALLOWED_FRANCHISE_MEDIA_TYPES.has(entry.media_type))
    .map((entry) => {
      const key = buildMediaKey(entry.media_type, entry.tmdb_id);
      const matchedItem = key ? userCollectionMap.get(key) || null : null;
      const isOwned = Boolean(matchedItem);
      const isCompleted = matchedItem?.status === 'completed';

      let collectionStatus = 'unowned';
      if (isCompleted) {
        collectionStatus = 'completed';
      } else if (isOwned) {
        collectionStatus = 'owned';
      }

      return {
        ...entry,
        matchedItem,
        isOwned,
        isCompleted,
        collectionStatus,
      };
    });
}

/**
 * Menghitung progres koleksi franchise secara keseluruhan maupun per grup.
 * - owned ("dimiliki"): jumlah entri katalog yang ada di media_items user
 * - completed ("selesai"): jumlah entri katalog di media_items user dengan status === 'completed'
 *
 * @param {Array<Object>} entries - Entri katalog dari franchise_entries
 * @param {Array<Object>} mediaItems - Koleksi user dari media_items
 * @param {Array<string>} [preferredGroupOrder=[]] - Urutan nama grup opsional dari konfigurasi
 * @returns {{
 *   owned: number,
 *   completed: number,
 *   inProgress: number,
 *   unowned: number,
 *   total: number,
 *   ownedPercentage: number,
 *   completedPercentage: number,
 *   groups: Array<Object>,
 *   byGroup: Record<string, Object>
 * }}
 */
export function calculateFranchiseProgress(entries, mediaItems, preferredGroupOrder = []) {
  const matchedEntries = matchCollection(entries, mediaItems);

  let owned = 0;
  let completed = 0;
  const total = matchedEntries.length;

  const groupBuckets = new Map();
  if (Array.isArray(preferredGroupOrder)) {
    for (const groupName of preferredGroupOrder) {
      if (groupName && !groupBuckets.has(groupName)) {
        groupBuckets.set(groupName, []);
      }
    }
  }

  for (const entry of matchedEntries) {
    if (entry.isOwned) owned += 1;
    if (entry.isCompleted) completed += 1;

    const groupName = entry.group_name || 'Lainnya';
    if (!groupBuckets.has(groupName)) {
      groupBuckets.set(groupName, []);
    }
    groupBuckets.get(groupName).push(entry);
  }

  const groups = [];
  const byGroup = {};

  for (const [groupName, groupEntries] of groupBuckets.entries()) {
    if (groupEntries.length === 0) continue;

    const groupOwned = groupEntries.filter((e) => e.isOwned).length;
    const groupCompleted = groupEntries.filter((e) => e.isCompleted).length;
    const groupTotal = groupEntries.length;

    const groupSummary = {
      groupName,
      owned: groupOwned,
      completed: groupCompleted,
      inProgress: groupOwned - groupCompleted,
      unowned: groupTotal - groupOwned,
      total: groupTotal,
      ownedPercentage: groupTotal > 0 ? Math.round((groupOwned / groupTotal) * 100) : 0,
      completedPercentage: groupTotal > 0 ? Math.round((groupCompleted / groupTotal) * 100) : 0,
      entries: groupEntries,
    };

    groups.push(groupSummary);
    byGroup[groupName] = groupSummary;
  }

  return {
    owned,
    completed,
    inProgress: owned - completed,
    unowned: total - owned,
    total,
    ownedPercentage: total > 0 ? Math.round((owned / total) * 100) : 0,
    completedPercentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    groups,
    byGroup,
  };
}
