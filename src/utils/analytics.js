/**
 * @file analytics.js
 * @description Kumpulan utilitas algoritma murni untuk agregasi data statistik dan metrik profil user.
 * Dipisahkan dari UI/Komponen agar komputasi tidak memicu re-render dan mudah diuji.
 */

const DAY_LABELS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const FULL_DAY_LABELS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const MEDIA_TYPE_LABELS = {
  game: 'Game',
  anime: 'Anime',
  movie: 'Film',
  tv: 'TV',
  book: 'Buku',
  comic: 'Komik',
  lifestyle: 'Lifestyle',
};

const LITERACY_TYPES = new Set(['book', 'comic']);
const ENTERTAINMENT_TYPES = new Set(['game', 'anime', 'movie', 'tv']);

/**
 * Mengubah objek Date menjadi kunci tanggal lokal YYYY-MM-DD agar konsisten lintas zona waktu.
 * @param {Date} date
 * @returns {string}
 */
export function toLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Memformat durasi menit menjadi label ringkas yang mudah dibaca (mis. "1j 25m" atau "45m").
 * @param {number} minutes
 * @returns {string}
 */
export function formatDurationMinutes(minutes) {
  const safeMinutes = Math.max(0, Number(minutes) || 0);
  if (safeMinutes === 0) return '0m';
  if (safeMinutes < 1) return '< 1m';
  const rounded = Math.round(safeMinutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}j`;
  return `${hours}j ${mins}m`;
}

/**
 * Menghitung rekapitulasi performa media untuk modal "NowPlaying Wrapped"
 * @param {Array<Object>} items - Array seluruh entri media milik user dari Supabase 'media_items'
 * @returns {Object|null} Data agregat (completedTotal, breakdown, topGenres, totalVolume, averageRating)
 */
export function calculateWrappedData(items) {
  if (!items || !Array.isArray(items)) return null;

  const completedItems = items.filter((item) => item.status === 'completed');

  // Breakdown Kuantitas berdasarkan tipe
  const breakdown = completedItems.reduce((acc, item) => {
    if (item.type) {
      acc[item.type] = (acc[item.type] || 0) + 1;
    }
    return acc;
  }, {});

  // Niche Top Genres: Mengambil genre nyata dari item yang rating >= 4 ATAU completed
  const qualityItems = items.filter((item) => item.status === 'completed' || (item.rating || 0) >= 4);
  const genreCounts = qualityItems.reduce((acc, item) => {
    const g = typeof item.genre === 'string' ? item.genre.trim() : '';
    if (!g) return acc;
    acc[g] = (acc[g] || 0) + 1;
    return acc;
  }, {});

  const topGenres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map((x) => x[0]);

  if (topGenres.length === 0) {
    topGenres.push('Belum ada data');
  }

  // Hitung Kuantitas Total per satuan
  const totalVolume = { episodes: 0, pages: 0, chapters: 0 };
  items.forEach((item) => {
    const units = Math.floor(Number(item.units_completed || 0));
    if (item.type === 'anime' || item.type === 'tv') totalVolume.episodes += units;
    else if (item.type === 'book') totalVolume.pages += units;
    else if (item.type === 'comic') totalVolume.chapters += units;
  });

  // Rata-rata rating hanya dari item yang benar-benar sudah diberi rating (> 0)
  const ratedItems = items.filter((item) => Number(item.rating) > 0);
  const avgRating =
    ratedItems.length > 0
      ? ratedItems.reduce((acc, item) => acc + Number(item.rating), 0) / ratedItems.length
      : 0;

  return {
    completedTotal: completedItems.length,
    completedBreakdown: breakdown,
    topGenres,
    totalVolume,
    averageRating: avgRating,
  };
}

/**
 * Menghitung distribusi media berdasarkan kuantitas, disajikan untuk Chart (Recharts)
 * @param {Array<Object>} items - Array seluruh entri media
 * @returns {Array<Object>} Data terformat untuk Pie Chart [{ type: 'anime', name: 'Anime', value: 10 }]
 */
export function calculateMediaDistribution(items) {
  if (!items || !Array.isArray(items)) return [];

  const distributionCounts = items.reduce((acc, item) => {
    if (!item?.type) return acc;
    acc[item.type] = (acc[item.type] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(distributionCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([key, value]) => ({
      type: key,
      name: MEDIA_TYPE_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1),
      value,
    }));
}

/**
 * Menghitung rangkaian metrik lengkap untuk Lifestyle Analytics:
 * - Pemisahan durasi (menit) dan volume (unit)
 * - Streak harian & jumlah hari aktif
 * - Completion rate & status breakdown (playing, backlog, completed, dropped)
 * - Tren 7 hari atau 30 hari dengan perbandingan periode sebelumnya
 * - Activity heatmap 28 hari
 * - Pola waktu aktif (Pagi/Siang/Sore/Malam & hari paling aktif)
 * - Keseimbangan Literasi vs Hiburan
 * - Insight otomatis berbasis data nyata
 *
 * @param {Array<Object>} items - Koleksi media_items user
 * @param {Array<Object>} sessionLogs - Riwayat session_logs user (idealnya 30+ hari terakhir)
 * @param {Object} [options]
 * @param {number} [options.rangeDays=7] - Rentang tren grafik (7 atau 30)
 * @param {number} [options.dailyTargetUnits=10] - Target unit harian
 * @param {number} [options.dailyQuotaMinutes=120] - Batas kuota durasi hiburan harian (menit)
 * @param {Date} [options.now] - Referensi waktu sekarang (untuk deterministic testing)
 * @returns {Object} Objek lengkap metrik Lifestyle Analytics
 */
export function calculateLifestyleMetrics(items = [], sessionLogs = [], options = {}) {
  const safeItems = Array.isArray(items) ? items : [];
  const safeLogs = Array.isArray(sessionLogs) ? sessionLogs : [];
  const rangeDays = options.rangeDays === 30 ? 30 : 7;
  const dailyTargetUnits = Math.max(1, Number(options.dailyTargetUnits) || 10);
  const dailyQuotaMinutes = Math.max(15, Number(options.dailyQuotaMinutes) || 120);
  const now = options.now instanceof Date ? new Date(options.now) : new Date();
  const todayKey = toLocalDateKey(now);

  // Peta cepat media_id -> media item
  const itemById = new Map();
  safeItems.forEach((item) => {
    if (item?.id) itemById.set(item.id, item);
  });

  // 1. Status Breakdown & Completion Rate
  const statusCounts = {
    playing: 0,
    backlog: 0,
    completed: 0,
    dropped: 0,
  };
  let literacyCount = 0;
  let entertainmentCount = 0;
  let ratingSum = 0;
  let ratedCount = 0;

  safeItems.forEach((item) => {
    if (item?.status && Object.prototype.hasOwnProperty.call(statusCounts, item.status)) {
      statusCounts[item.status] += 1;
    }
    if (LITERACY_TYPES.has(item?.type)) literacyCount += 1;
    else if (ENTERTAINMENT_TYPES.has(item?.type)) entertainmentCount += 1;

    if (Number(item?.rating) > 0) {
      ratingSum += Number(item.rating);
      ratedCount += 1;
    }
  });

  const finishedCount = statusCounts.completed + statusCounts.dropped;
  const completionRate = finishedCount > 0 ? Math.round((statusCounts.completed / finishedCount) * 100) : null;
  const averageRating = ratedCount > 0 ? Number((ratingSum / ratedCount).toFixed(2)) : 0;

  // 2. Agregasi log sesi per tanggal lokal
  const logsByDate = new Map();
  const timeOfDayBuckets = {
    Pagi: 0, // 05:00 - 10:59
    Siang: 0, // 11:00 - 14:59
    Sore: 0, // 15:00 - 18:59
    Malam: 0, // 19:00 - 04:59
  };
  const weekdayActivity = new Array(7).fill(0);

  safeLogs.forEach((log) => {
    if (!log?.created_at) return;
    const d = new Date(log.created_at);
    if (Number.isNaN(d.getTime())) return;

    const dateKey = toLocalDateKey(d);
    const unitsAdded = Math.max(0, Number(log.units_added) || 0);
    const secondsAdded = Math.max(0, Number(log.time_added_seconds) || 0);
    const minutesAdded = secondsAdded / 60;
    const mediaType = itemById.get(log.media_id)?.type || 'other';

    if (!logsByDate.has(dateKey)) {
      logsByDate.set(dateKey, {
        units: 0,
        minutes: 0,
        sessions: 0,
        byTypeUnits: {},
        byTypeMinutes: {},
      });
    }

    const entry = logsByDate.get(dateKey);
    entry.units += unitsAdded;
    entry.minutes += minutesAdded;
    entry.sessions += 1;
    entry.byTypeUnits[mediaType] = (entry.byTypeUnits[mediaType] || 0) + unitsAdded;
    entry.byTypeMinutes[mediaType] = (entry.byTypeMinutes[mediaType] || 0) + minutesAdded;

    // Pola waktu & hari aktif
    const hour = d.getHours();
    if (hour >= 5 && hour < 11) timeOfDayBuckets.Pagi += 1;
    else if (hour >= 11 && hour < 15) timeOfDayBuckets.Siang += 1;
    else if (hour >= 15 && hour < 19) timeOfDayBuckets.Sore += 1;
    else timeOfDayBuckets.Malam += 1;

    weekdayActivity[d.getDay()] += minutesAdded > 0 ? minutesAdded : unitsAdded > 0 ? unitsAdded : 1;
  });

  // 3. Metrik Hari Ini
  const todayStats = logsByDate.get(todayKey) || { units: 0, minutes: 0, sessions: 0 };
  const dailyUnits = Number(todayStats.units.toFixed(1));
  const dailyMinutes = Number(todayStats.minutes.toFixed(1));

  // 4. Current Streak (hari berturut-turut dengan minimal 1 sesi, dimulai dari hari ini atau kemarin)
  let currentStreak = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);

  if (!logsByDate.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (logsByDate.has(toLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // 5. Trend Series (7 atau 30 hari terakhir) + Perbandingan Periode Sebelumnya
  const trendSeries = [];
  let periodUnits = 0;
  let periodMinutes = 0;
  let activeDaysInPeriod = 0;

  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dateKey = toLocalDateKey(d);
    const dayStats = logsByDate.get(dateKey);

    const units = dayStats ? Number(dayStats.units.toFixed(1)) : 0;
    const minutes = dayStats ? Number(dayStats.minutes.toFixed(1)) : 0;
    const sessions = dayStats ? dayStats.sessions : 0;

    if (sessions > 0) activeDaysInPeriod += 1;
    periodUnits += units;
    periodMinutes += minutes;

    const shortDate = `${d.getDate()}/${d.getMonth() + 1}`;
    trendSeries.push({
      dateKey,
      name: rangeDays === 7 ? DAY_LABELS_ID[d.getDay()] : shortDate,
      fullLabel: `${FULL_DAY_LABELS_ID[d.getDay()]}, ${shortDate}`,
      units,
      minutes,
      sessions,
    });
  }

  // Periode sebelumnya (mis. 7 hari sebelum 7 hari terakhir) untuk delta %
  let prevPeriodUnits = 0;
  let prevPeriodMinutes = 0;
  for (let i = rangeDays * 2 - 1; i >= rangeDays; i--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dayStats = logsByDate.get(toLocalDateKey(d));
    if (dayStats) {
      prevPeriodUnits += dayStats.units;
      prevPeriodMinutes += dayStats.minutes;
    }
  }

  const computeDeltaPercent = (current, previous) => {
    if (previous <= 0) return current > 0 ? 100 : 0;
    return Math.round(((current - previous) / previous) * 100);
  };

  const minutesDeltaPercent = computeDeltaPercent(periodMinutes, prevPeriodMinutes);
  const unitsDeltaPercent = computeDeltaPercent(periodUnits, prevPeriodUnits);

  // 6. Activity Heatmap 28 hari terakhir
  const heatmapDays = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dateKey = toLocalDateKey(d);
    const dayStats = logsByDate.get(dateKey);
    const score = dayStats ? dayStats.minutes + dayStats.units * 5 : 0;
    let level = 0;
    if (score >= 90) level = 4;
    else if (score >= 45) level = 3;
    else if (score >= 15) level = 2;
    else if (score > 0) level = 1;

    heatmapDays.push({
      dateKey,
      label: `${FULL_DAY_LABELS_ID[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`,
      units: dayStats ? Number(dayStats.units.toFixed(1)) : 0,
      minutes: dayStats ? Number(dayStats.minutes.toFixed(1)) : 0,
      sessions: dayStats ? dayStats.sessions : 0,
      level,
    });
  }

  // 7. Peak Time & Peak Day
  const peakTimeEntry = Object.entries(timeOfDayBuckets).sort((a, b) => b[1] - a[1])[0];
  const peakTimeOfDay = peakTimeEntry && peakTimeEntry[1] > 0 ? peakTimeEntry[0] : null;

  const maxWeekdayScore = Math.max(...weekdayActivity);
  const peakDayIndex = maxWeekdayScore > 0 ? weekdayActivity.indexOf(maxWeekdayScore) : -1;
  const peakDayName = peakDayIndex >= 0 ? FULL_DAY_LABELS_ID[peakDayIndex] : null;

  // 8. Keseimbangan Literasi vs Hiburan
  const totalCategorized = literacyCount + entertainmentCount;
  const literacyPercent = totalCategorized > 0 ? Math.round((literacyCount / totalCategorized) * 100) : 0;
  const entertainmentPercent = totalCategorized > 0 ? 100 - literacyPercent : 0;

  // 9. Insight Otomatis Berbasis Data Nyata
  const insights = [];
  if (currentStreak >= 3) {
    insights.push({
      tone: 'positive',
      title: `Streak ${currentStreak} Hari Berturut-turut!`,
      description: 'Konsistensi pelacakanmu terjaga dengan sangat baik. Pertahankan ritme ini!',
    });
  } else if (safeLogs.length === 0) {
    insights.push({
      tone: 'neutral',
      title: 'Belum Ada Sesi Tercatat',
      description: 'Mulai Session Timer atau klik tombol progres (+1 Ep / +10 Hal) di Active Tracker untuk melihat pola kebiasaanmu.',
    });
  }

  if (dailyMinutes > dailyQuotaMinutes) {
    insights.push({
      tone: 'warning',
      title: 'Kuota Durasi Harian Terlampaui',
      description: `Hari ini kamu sudah mencatat ${formatDurationMinutes(dailyMinutes)} dari batas ${formatDurationMinutes(dailyQuotaMinutes)}. Istirahatkan mata sejenak.`,
    });
  } else if (dailyUnits >= dailyTargetUnits) {
    insights.push({
      tone: 'positive',
      title: 'Target Unit Harian Tercapai',
      description: `Kamu telah mencapai ${Math.floor(dailyUnits)} dari target ${dailyTargetUnits} unit hari ini.`,
    });
  }

  if (peakDayName && peakTimeOfDay) {
    insights.push({
      tone: 'info',
      title: `Pola Aktif: ${peakDayName} (${peakTimeOfDay})`,
      description: `Aktivitas media tertinggi tercatat pada hari ${peakDayName} dan paling sering di waktu ${peakTimeOfDay.toLowerCase()}.`,
    });
  }

  if (statusCounts.backlog >= 5 && statusCounts.backlog > statusCounts.playing * 2) {
    insights.push({
      tone: 'warning',
      title: `Backlog Menumpuk (${statusCounts.backlog} Judul)`,
      description: 'Pertimbangkan menamatkan 1–2 judul aktif atau backlog sebelum menambahkan koleksi baru.',
    });
  }

  if (totalCategorized > 0) {
    insights.push({
      tone: 'info',
      title: `Keseimbangan: ${literacyPercent}% Literasi · ${entertainmentPercent}% Hiburan`,
      description:
        literacyCount === 0
          ? 'Koleksimu saat ini 100% hiburan visual/game. Coba tambahkan buku atau komik untuk variasi literasi.'
          : `Kamu memiliki ${literacyCount} koleksi literasi (Buku/Komik) dan ${entertainmentCount} koleksi hiburan (Game/Film/Anime/TV).`,
    });
  }

  return {
    dailyUnits,
    dailyMinutes,
    dailyTargetUnits,
    dailyQuotaMinutes,
    currentStreak,
    activeDaysInPeriod,
    periodUnits: Number(periodUnits.toFixed(1)),
    periodMinutes: Number(periodMinutes.toFixed(1)),
    minutesDeltaPercent,
    unitsDeltaPercent,
    completionRate,
    averageRating,
    ratedCount,
    totalItems: safeItems.length,
    statusCounts,
    literacyCount,
    entertainmentCount,
    literacyPercent,
    entertainmentPercent,
    peakTimeOfDay,
    peakDayName,
    trendSeries,
    heatmapDays,
    insights: insights.slice(0, 4),
  };
}
