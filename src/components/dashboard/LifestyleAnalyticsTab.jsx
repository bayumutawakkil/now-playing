'use client';

import { useState, useMemo } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Activity,
  Target,
  Flame,
  Clock,
  CheckCircle2,
  Star,
  SlidersHorizontal,
  Sparkles,
  AlertTriangle,
  Calendar,
  BookOpen,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import ExportButtons from './ExportButtons';
import { exportToExcel, exportToPdf } from '@/utils/exportData';
import { calculateLifestyleMetrics, formatDurationMinutes } from '@/utils/analytics';

const COLORS = ['#E8A849', '#5BB98C', '#D9825B', '#7C9CE5', '#C484D1', '#E06C75', '#64B6AC'];

const HEATMAP_LEVEL_CLASSES = [
  'bg-[#1D1A17] border-[#2E2924]',
  'bg-[#E8A849]/20 border-[#E8A849]/30',
  'bg-[#E8A849]/45 border-[#E8A849]/55',
  'bg-[#E8A849]/75 border-[#E8A849]',
  'bg-[#5BB98C] border-[#7BD0A6] shadow-[0_0_8px_rgba(91,185,140,0.4)]',
];

const DEFAULT_DAILY_UNITS_TARGET = 10;
const DEFAULT_DAILY_QUOTA_MINUTES = 120;

function readStoredGoals(storageKey) {
  if (typeof window === 'undefined') {
    return {
      dailyTargetUnits: DEFAULT_DAILY_UNITS_TARGET,
      dailyQuotaMinutes: DEFAULT_DAILY_QUOTA_MINUTES,
    };
  }
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) {
      return {
        dailyTargetUnits: DEFAULT_DAILY_UNITS_TARGET,
        dailyQuotaMinutes: DEFAULT_DAILY_QUOTA_MINUTES,
      };
    }
    const parsed = JSON.parse(saved);
    return {
      dailyTargetUnits:
        Number(parsed.dailyTargetUnits) >= 1
          ? Number(parsed.dailyTargetUnits)
          : DEFAULT_DAILY_UNITS_TARGET,
      dailyQuotaMinutes:
        Number(parsed.dailyQuotaMinutes) >= 15
          ? Number(parsed.dailyQuotaMinutes)
          : DEFAULT_DAILY_QUOTA_MINUTES,
    };
  } catch {
    return {
      dailyTargetUnits: DEFAULT_DAILY_UNITS_TARGET,
      dailyQuotaMinutes: DEFAULT_DAILY_QUOTA_MINUTES,
    };
  }
}

/**
 * Komponen Tab Lifestyle Analytics.
 * Menampilkan metrik durasi, volume, streak, completion rate, heatmap 28 hari,
 * keseimbangan literasi vs hiburan, serta insight otomatis.
 */
export default function LifestyleAnalyticsTab({
  items = [],
  sessionLogs = [],
  mediaDistribution = [],
  wrappedData = null,
  userId = null,
  showToast,
}) {
  const storageKey = `nowplaying-lifestyle-goals-${userId || 'default'}`;

  const [rangeDays, setRangeDays] = useState(7);
  const [trendMetric, setTrendMetric] = useState('minutes'); // 'minutes' | 'units'
  const [goals, setGoals] = useState(() => readStoredGoals(storageKey));
  const dailyTargetUnits = goals.dailyTargetUnits;
  const dailyQuotaMinutes = goals.dailyQuotaMinutes;

  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [draftUnitsTarget, setDraftUnitsTarget] = useState(() => String(goals.dailyTargetUnits));
  const [draftQuotaMinutes, setDraftQuotaMinutes] = useState(() => String(goals.dailyQuotaMinutes));

  const metrics = useMemo(
    () =>
      calculateLifestyleMetrics(items, sessionLogs, {
        rangeDays,
        dailyTargetUnits,
        dailyQuotaMinutes,
      }),
    [items, sessionLogs, rangeDays, dailyTargetUnits, dailyQuotaMinutes]
  );

  const unitProgressPct = Math.min((metrics.dailyUnits / dailyTargetUnits) * 100, 100);
  const isUnitGoalReached = metrics.dailyUnits >= dailyTargetUnits;

  const quotaProgressPct = Math.min((metrics.dailyMinutes / dailyQuotaMinutes) * 100, 100);
  const isQuotaExceeded = metrics.dailyMinutes > dailyQuotaMinutes;
  const isQuotaWarning = metrics.dailyMinutes >= dailyQuotaMinutes * 0.8 && !isQuotaExceeded;

  const hasTrendData = metrics.trendSeries.some((d) =>
    trendMetric === 'minutes' ? d.minutes > 0 : d.units > 0
  );

  const handleSaveGoals = (e) => {
    e.preventDefault();
    const nextUnits = Math.max(1, Math.min(500, Math.round(Number(draftUnitsTarget) || DEFAULT_DAILY_UNITS_TARGET)));
    const nextMinutes = Math.max(15, Math.min(720, Math.round(Number(draftQuotaMinutes) || DEFAULT_DAILY_QUOTA_MINUTES)));

    setGoals({ dailyTargetUnits: nextUnits, dailyQuotaMinutes: nextMinutes });
    setDraftUnitsTarget(String(nextUnits));
    setDraftQuotaMinutes(String(nextMinutes));
    setIsEditingGoals(false);

    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ dailyTargetUnits: nextUnits, dailyQuotaMinutes: nextMinutes })
      );
    } catch {
      // Abaikan error penyimpanan lokal
    }

    if (showToast) showToast('Target harian Lifestyle Analytics diperbarui!', 'success');
  };

  const handleExportAnalyticsExcel = () => {
    const summaryRows = [
      { metric: 'Konsumsi Unit Hari Ini', value: metrics.dailyUnits },
      { metric: 'Target Unit Harian', value: dailyTargetUnits },
      { metric: 'Durasi Hari Ini (Menit)', value: metrics.dailyMinutes },
      { metric: 'Kuota Durasi Harian (Menit)', value: dailyQuotaMinutes },
      { metric: 'Streak Aktif (Hari)', value: metrics.currentStreak },
      { metric: `Total Durasi ${rangeDays} Hari (Menit)`, value: metrics.periodMinutes },
      { metric: `Total Volume ${rangeDays} Hari (Unit)`, value: metrics.periodUnits },
      { metric: 'Completion Rate (%)', value: metrics.completionRate ?? '-' },
      { metric: 'Total Media Selesai', value: metrics.statusCounts.completed },
      { metric: 'Total Backlog', value: metrics.statusCounts.backlog },
      { metric: 'Rata-rata Rating', value: metrics.averageRating || 0 },
    ];

    const distRows = mediaDistribution.map((d) => ({
      type: d.name,
      count: d.value,
    }));

    const trendRows = metrics.trendSeries.map((row) => ({
      date: row.fullLabel,
      minutes: row.minutes,
      units: row.units,
      sessions: row.sessions,
    }));

    exportToExcel('nowplaying-analytics', [
      {
        name: 'Ringkasan',
        columns: [
          { key: 'metric', label: 'Metrik', minWidth: 30 },
          { key: 'value', label: 'Nilai', minWidth: 16 },
        ],
        rows: summaryRows,
      },
      {
        name: 'Distribusi Media',
        columns: [
          { key: 'type', label: 'Tipe Media', minWidth: 20 },
          { key: 'count', label: 'Jumlah Koleksi', minWidth: 16 },
        ],
        rows: distRows,
      },
      {
        name: `Tren ${rangeDays} Hari`,
        columns: [
          { key: 'date', label: 'Tanggal', minWidth: 18 },
          { key: 'minutes', label: 'Durasi (Menit)', minWidth: 16 },
          { key: 'units', label: 'Volume (Unit)', minWidth: 16 },
          { key: 'sessions', label: 'Jumlah Sesi', minWidth: 14 },
        ],
        rows: trendRows,
      },
    ]);
    if (showToast) showToast('Laporan Lifestyle Analytics berhasil diekspor ke Excel!', 'success');
  };

  const handleExportAnalyticsPdf = () => {
    const combinedRows = [
      ...mediaDistribution.map((d) => ({
        category: 'Distribusi Koleksi',
        label: d.name,
        value: `${d.value} judul`,
      })),
      ...metrics.trendSeries.map((row) => ({
        category: `Tren ${rangeDays} Hari`,
        label: row.fullLabel,
        value: `${formatDurationMinutes(row.minutes)} · ${row.units} unit`,
      })),
    ];

    exportToPdf('nowplaying-analytics', {
      title: 'Laporan Lifestyle Analytics',
      subtitle: `Ringkasan target harian, durasi, streak, dan tren aktivitas ${rangeDays} hari terakhir`,
      summary: [
        { label: 'Durasi Hari Ini', value: `${formatDurationMinutes(metrics.dailyMinutes)} / ${formatDurationMinutes(dailyQuotaMinutes)}` },
        { label: 'Unit Hari Ini', value: `${metrics.dailyUnits} / ${dailyTargetUnits} unit` },
        { label: 'Streak Aktif', value: `${metrics.currentStreak} hari` },
        {
          label: 'Completion Rate',
          value: metrics.completionRate !== null ? `${metrics.completionRate}%` : '-',
        },
      ],
      columns: [
        { key: 'category', label: 'Kategori', weight: 1.5 },
        { key: 'label', label: 'Item / Periode', weight: 2.0 },
        { key: 'value', label: 'Nilai', weight: 1.5 },
      ],
      rows: combinedRows,
    });
    if (showToast) showToast('Laporan Lifestyle Analytics berhasil diekspor ke PDF!', 'success');
  };

  const statusRows = [
    { key: 'playing', label: 'Sedang Aktif', count: metrics.statusCounts.playing, barClass: 'bg-indigo-400', textClass: 'text-indigo-300' },
    { key: 'completed', label: 'Selesai', count: metrics.statusCounts.completed, barClass: 'bg-emerald-400', textClass: 'text-emerald-300' },
    { key: 'backlog', label: 'Backlog', count: metrics.statusCounts.backlog, barClass: 'bg-amber-400', textClass: 'text-amber-300' },
    { key: 'dropped', label: 'Dihentikan', count: metrics.statusCounts.dropped, barClass: 'bg-rose-400', textClass: 'text-rose-300' },
  ];

  const activeDelta = trendMetric === 'minutes' ? metrics.minutesDeltaPercent : metrics.unitsDeltaPercent;

  return (
    <div className="bg-[#171513]/90 backdrop-blur-md border border-[#2E2924] rounded-2xl p-6 md:p-8 shadow-xl w-full space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#E8A849]/15 border border-[#E8A849]/35">
            <Activity className="w-6 h-6 text-[#E8A849]" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F1EA]">Lifestyle Analytics</h2>
            <p className="text-xs text-[#9E9589] mt-0.5">
              Pantau keseimbangan durasi hiburan, volume literasi, dan konsistensi kebiasaanmu
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-xl bg-[#0E0D0C] p-1 border border-[#2E2924]"
            role="group"
            aria-label="Pilih rentang waktu"
          >
            {[7, 30].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  rangeDays === days
                    ? 'bg-[#E8A849] text-[#141210] shadow-sm'
                    : 'text-[#9E9589] hover:text-[#F5F1EA]'
                }`}
              >
                {days} Hari
              </button>
            ))}
          </div>

          <ExportButtons
            label="Ekspor Lifestyle Analytics"
            onExportExcel={handleExportAnalyticsExcel}
            onExportPdf={handleExportAnalyticsPdf}
          />
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Streak */}
        <div className="p-5 rounded-2xl bg-gray-800/40 border border-gray-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Streak Aktif</span>
            <Flame className={`w-5 h-5 ${metrics.currentStreak > 0 ? 'text-amber-400' : 'text-slate-600'}`} />
          </div>
          <div className="text-3xl font-black text-white">
            {metrics.currentStreak} <span className="text-base font-semibold text-slate-400">Hari</span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {metrics.activeDaysInPeriod} dari {rangeDays} hari terakhir aktif
          </p>
        </div>

        {/* 2. Total Durasi */}
        <div className="p-5 rounded-2xl bg-gray-800/40 border border-gray-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Durasi ({rangeDays} Hari)
            </span>
            <Clock className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-white">
              {formatDurationMinutes(metrics.periodMinutes)}
            </span>
            {metrics.minutesDeltaPercent !== 0 && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-bold px-1.5 py-0.5 rounded-md ${
                  metrics.minutesDeltaPercent > 0
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-rose-500/15 text-rose-400'
                }`}
              >
                {metrics.minutesDeltaPercent > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {metrics.minutesDeltaPercent > 0 ? '+' : ''}
                {metrics.minutesDeltaPercent}%
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Volume periode ini: {metrics.periodUnits} unit
          </p>
        </div>

        {/* 3. Completion Rate */}
        <div className="p-5 rounded-2xl bg-gray-800/40 border border-gray-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Completion Rate</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="text-3xl font-black text-white">
            {metrics.completionRate !== null ? `${metrics.completionRate}%` : '—'}
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {metrics.statusCounts.completed} selesai · {metrics.statusCounts.dropped} dihentikan
          </p>
        </div>

        {/* 4. Rata-rata Rating & Backlog */}
        <div className="p-5 rounded-2xl bg-gray-800/40 border border-gray-700/50 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Apresiasi & Backlog</span>
            <Star className="w-5 h-5 text-amber-400" />
          </div>
          <div className="text-3xl font-black text-white">
            {metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : '—'}
            {metrics.averageRating > 0 && <span className="text-base font-semibold text-slate-400"> / 5</span>}
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {metrics.statusCounts.backlog} judul di backlog · {wrappedData?.completedTotal ?? metrics.statusCounts.completed} tamat
          </p>
        </div>
      </div>

      {/* Daily Targets & Quota Section */}
      <div className="p-6 bg-gray-800/40 rounded-2xl border border-gray-700/50 relative overflow-hidden">
        <div
          className={`absolute -inset-1 blur-2xl opacity-15 transition-all duration-700 pointer-events-none rounded-2xl ${
            isQuotaExceeded ? 'bg-rose-500' : isUnitGoalReached ? 'bg-emerald-500' : 'bg-transparent'
          }`}
        />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div
                className={`p-2.5 rounded-xl ${
                  isUnitGoalReached
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-indigo-500/20 text-indigo-400'
                }`}
              >
                <Target className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Target & Kuota Harian</h3>
                <p className="text-xs text-slate-400">
                  Volume progres dan durasi sesi dihitung terpisah agar metrik lebih akurat
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsEditingGoals((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-900/70 hover:bg-gray-900 text-slate-200 border border-gray-700 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
              {isEditingGoals ? 'Batal' : 'Atur Target'}
            </button>
          </div>

          {isEditingGoals && (
            <form
              onSubmit={handleSaveGoals}
              className="mb-6 p-4 rounded-xl bg-gray-950/70 border border-gray-700/70 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
            >
              <div>
                <label htmlFor="target-units-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Target Volume Harian (Unit)
                </label>
                <input
                  id="target-units-input"
                  type="number"
                  min={1}
                  max={500}
                  value={draftUnitsTarget}
                  onChange={(e) => setDraftUnitsTarget(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="quota-minutes-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Batas Kuota Durasi (Menit/Hari)
                </label>
                <input
                  id="quota-minutes-input"
                  type="number"
                  min={15}
                  max={720}
                  step={15}
                  value={draftQuotaMinutes}
                  onChange={(e) => setDraftQuotaMinutes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-700 text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Simpan Target
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Progress 1: Daily Volume Milestone */}
            <div className="p-4 rounded-xl bg-gray-900/50 border border-gray-800">
              <div className="flex justify-between items-end mb-2.5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Volume Progres Harian
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">Episode, halaman, atau chapter hari ini</p>
                </div>
                <div className={`text-xl font-black ${isUnitGoalReached ? 'text-emerald-400' : 'text-white'}`}>
                  {metrics.dailyUnits} <span className="text-xs font-semibold text-slate-500">/ {dailyTargetUnits} unit</span>
                </div>
              </div>
              <div className="w-full h-3 bg-gray-950 rounded-full overflow-hidden border border-gray-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isUnitGoalReached
                      ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.5)]'
                      : 'bg-gradient-to-r from-indigo-500 to-sky-400'
                  }`}
                  style={{ width: `${unitProgressPct}%` }}
                />
              </div>
              {isUnitGoalReached && (
                <p className="text-xs text-emerald-400 mt-2.5 font-semibold">
                  Target volume harian tercapai!
                </p>
              )}
            </div>

            {/* Progress 2: Daily Entertainment Duration Quota */}
            <div className="p-4 rounded-xl bg-gray-900/50 border border-gray-800">
              <div className="flex justify-between items-end mb-2.5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Kuota Durasi Harian
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">Akumulasi dari Session Timer hari ini</p>
                </div>
                <div
                  className={`text-xl font-black ${
                    isQuotaExceeded
                      ? 'text-rose-400'
                      : isQuotaWarning
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  {formatDurationMinutes(metrics.dailyMinutes)}{' '}
                  <span className="text-xs font-semibold text-slate-500">
                    / {formatDurationMinutes(dailyQuotaMinutes)}
                  </span>
                </div>
              </div>
              <div className="w-full h-3 bg-gray-950 rounded-full overflow-hidden border border-gray-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isQuotaExceeded
                      ? 'bg-rose-500'
                      : isQuotaWarning
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${quotaProgressPct}%` }}
                />
              </div>
              {isQuotaExceeded && (
                <p className="text-xs text-rose-400 mt-2.5 font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Batas waktu harian terlampaui — istirahatlah sejenak.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Grid (Responsif: tinggi per kartu, bukan di parent grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Media Distribution Pie Chart */}
        <div className="flex flex-col min-h-[340px] bg-gray-800/30 rounded-2xl p-6 border border-gray-700/30">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">
              Distribusi Koleksi Media
            </h3>
            <span className="text-xs text-slate-400">{metrics.totalItems} total judul</span>
          </div>

          {mediaDistribution.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <BookOpen className="w-10 h-10 text-slate-600 mb-3" />
              <p className="text-sm font-semibold text-slate-300">Belum ada koleksi media</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Tambahkan game, film, anime, buku, atau komik di Active Tracker untuk melihat distribusinya.
              </p>
            </div>
          ) : (
            <div className="flex-1 w-full min-h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mediaDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {mediaDistribution.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.name}-${index}`}
                        fill={COLORS[index % COLORS.length]}
                        style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.35))' }}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${value} judul`, 'Koleksi']}
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.95)',
                      border: '1px solid rgba(51, 65, 85, 0.8)',
                      borderRadius: '0.75rem',
                      color: '#fff',
                    }}
                    itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Consumption Trend Bar Chart */}
        <div className="flex flex-col min-h-[340px] bg-gray-800/30 rounded-2xl p-6 border border-gray-700/30">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">
                Tren Aktivitas {rangeDays} Hari
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {activeDelta !== 0
                  ? `${activeDelta > 0 ? '+' : ''}${activeDelta}% dibanding ${rangeDays} hari sebelumnya`
                  : `Menampilkan ${trendMetric === 'minutes' ? 'durasi sesi (menit)' : 'volume progres (unit)'}`}
              </p>
            </div>

            <div className="inline-flex rounded-lg bg-gray-950/70 p-0.5 border border-gray-800">
              <button
                type="button"
                onClick={() => setTrendMetric('minutes')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  trendMetric === 'minutes'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Durasi
              </button>
              <button
                type="button"
                onClick={() => setTrendMetric('units')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  trendMetric === 'units'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Volume
              </button>
            </div>
          </div>

          {!hasTrendData ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <Activity className="w-10 h-10 text-slate-600 mb-3" />
              <p className="text-sm font-semibold text-slate-300">
                Belum ada catatan {trendMetric === 'minutes' ? 'durasi sesi' : 'volume unit'} dalam {rangeDays} hari terakhir
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                {trendMetric === 'minutes'
                  ? 'Gunakan Session Timer di Active Tracker untuk merekam durasi hiburanmu.'
                  : 'Klik tombol +1 Ep / +10 Hal / +1 Ch di Active Tracker untuk mencatat volume progres.'}
              </p>
            </div>
          ) : (
            <div className="flex-1 w-full min-h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.trendSeries}
                  margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval={rangeDays === 30 ? 4 : 0}
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                    formatter={(value) =>
                      trendMetric === 'minutes'
                        ? [formatDurationMinutes(value), 'Durasi']
                        : [`${Number(value).toFixed(1)} unit`, 'Volume']
                    }
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.95)',
                      border: '1px solid rgba(51, 65, 85, 0.8)',
                      borderRadius: '0.75rem',
                      color: '#fff',
                    }}
                  />
                  <Bar
                    dataKey={trendMetric}
                    radius={[6, 6, 0, 0]}
                    barSize={rangeDays === 30 ? 10 : 30}
                  >
                    {metrics.trendSeries.map((entry, index) => (
                      <Cell
                        key={`bar-${entry.dateKey}-${index}`}
                        fill={
                          entry[trendMetric] > 0
                            ? trendMetric === 'minutes'
                              ? '#E8A849'
                              : '#5BB98C'
                            : '#2B2621'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Secondary Row: Status & Balance + 28-Day Activity Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Breakdown & Literacy vs Entertainment Balance */}
        <div className="bg-gray-800/30 rounded-2xl p-6 border border-gray-700/30 space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase mb-4">
              Kesehatan Koleksi & Backlog
            </h3>
            <div className="space-y-3">
              {statusRows.map((row) => {
                const pct = metrics.totalItems > 0 ? Math.round((row.count / metrics.totalItems) * 100) : 0;
                return (
                  <div key={row.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className={`font-semibold ${row.textClass}`}>{row.label}</span>
                      <span className="text-slate-400">
                        {row.count} judul ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-950 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-gray-700/40">
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="font-semibold text-slate-200">Keseimbangan Literasi vs Hiburan</span>
              <span className="text-slate-400">
                {metrics.literacyPercent}% Literasi · {metrics.entertainmentPercent}% Hiburan
              </span>
            </div>
            <div className="w-full h-3 bg-gray-950 rounded-full overflow-hidden flex border border-gray-800">
              <div
                className="bg-amber-400 h-full transition-all duration-500"
                style={{ width: `${metrics.literacyPercent}%` }}
                title={`Literasi (Buku & Komik): ${metrics.literacyCount}`}
              />
              <div
                className="bg-indigo-500 h-full transition-all duration-500"
                style={{ width: `${metrics.entertainmentPercent}%` }}
                title={`Hiburan (Game, Film, Anime, TV): ${metrics.entertainmentCount}`}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
              <span>Buku & Komik ({metrics.literacyCount})</span>
              <span>Game, Film, Anime & TV ({metrics.entertainmentCount})</span>
            </div>
          </div>
        </div>

        {/* 28-Day Activity Heatmap & Peak Pattern */}
        <div className="bg-gray-800/30 rounded-2xl p-6 border border-gray-700/30 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">
                  Heatmap Konsistensi (28 Hari)
                </h3>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <span>Rendah</span>
                {HEATMAP_LEVEL_CLASSES.map((cls, idx) => (
                  <span key={idx} className={`w-2.5 h-2.5 rounded-sm border ${cls}`} />
                ))}
                <span>Tinggi</span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {metrics.heatmapDays.map((day) => (
                <div
                  key={day.dateKey}
                  title={`${day.label}: ${formatDurationMinutes(day.minutes)}, ${day.units} unit (${day.sessions} sesi)`}
                  className={`aspect-square rounded-lg border transition-transform hover:scale-105 ${HEATMAP_LEVEL_CLASSES[day.level]}`}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-gray-700/40 flex flex-wrap gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-gray-900/70 border border-gray-800 text-slate-300">
              Hari Paling Aktif:{' '}
              <span className="font-bold text-white">{metrics.peakDayName || 'Belum ada data'}</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-gray-900/70 border border-gray-800 text-slate-300">
              Waktu Favorit:{' '}
              <span className="font-bold text-white">{metrics.peakTimeOfDay || 'Belum ada data'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Automated Lifestyle Insights */}
      {metrics.insights.length > 0 && (
        <div className="bg-gray-800/30 rounded-2xl p-6 border border-gray-700/30">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">
              Insight Lifestyle Otomatis
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {metrics.insights.map((insight, idx) => {
              const toneClasses =
                insight.tone === 'positive'
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : insight.tone === 'warning'
                    ? 'border-amber-500/30 bg-amber-500/5'
                    : insight.tone === 'info'
                      ? 'border-indigo-500/30 bg-indigo-500/5'
                      : 'border-gray-700/50 bg-gray-900/40';

              return (
                <div key={idx} className={`p-4 rounded-xl border ${toneClasses}`}>
                  <h4 className="text-sm font-bold text-white">{insight.title}</h4>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{insight.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
