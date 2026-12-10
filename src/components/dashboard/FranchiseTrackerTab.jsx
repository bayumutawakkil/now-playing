'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Clapperboard,
  Film,
  Tv,
  CheckCircle2,
  Clock,
  BookmarkCheck,
  Search,
  Terminal,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { calculateFranchiseProgress, getTmdbPosterUrl } from '@/utils/franchise';
import MediaActionButtons from './MediaActionButtons';
import ExportButtons from './ExportButtons';
import { exportToExcel, exportToPdf } from '@/utils/exportData';

/**
 * Komponen tampilan utama Franchise Tracker Hub.
 * Menampilkan progress bar keseluruhan & per grup (dimiliki/total dan selesai/total),
 * kartu poster 3 status (belum dimiliki, sudah dimiliki, selesai), filter responsif,
 * serta panduan sinkronisasi ketika katalog masih kosong.
 */
export default function FranchiseTrackerTab({
  slug,
  franchiseName,
  availableFranchises = [],
  entries = [],
  preferredGroupOrder = [],
  mediaItems = [],
  errorMessage = '',
  onTrackEntry,
  onCompleteEntry,
  showToast,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyActionKeys, setBusyActionKeys] = useState({});

  const progress = useMemo(
    () => calculateFranchiseProgress(entries, mediaItems, preferredGroupOrder),
    [entries, mediaItems, preferredGroupOrder]
  );

  const filteredGroups = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return progress.groups
      .map((group) => {
        const filteredEntries = group.entries.filter((entry) => {
          if (statusFilter !== 'all' && entry.collectionStatus !== statusFilter) {
            return false;
          }
          if (typeFilter !== 'all' && entry.media_type !== typeFilter) {
            return false;
          }
          if (normalizedQuery && !String(entry.title || '').toLowerCase().includes(normalizedQuery)) {
            return false;
          }
          return true;
        });

        return {
          ...group,
          filteredEntries,
        };
      })
      .filter((group) => group.filteredEntries.length > 0);
  }, [progress.groups, statusFilter, typeFilter, searchQuery]);

  const runCardAction = async (entry, actionType, handler) => {
    if (!handler) return;
    const actionKey = `${actionType}:${entry.media_type}:${entry.tmdb_id}`;
    if (busyActionKeys[actionKey]) return;

    setBusyActionKeys((prev) => ({ ...prev, [actionKey]: true }));
    try {
      await handler(entry);
    } finally {
      setBusyActionKeys((prev) => {
        const next = { ...prev };
        delete next[actionKey];
        return next;
      });
    }
  };

  const buildFranchiseExportRows = () => {
    const rows = [];
    let counter = 1;
    for (const group of progress.groups) {
      for (const entry of group.entries) {
        let statusLabel = 'Belum Dimiliki';
        if (entry.collectionStatus === 'completed') statusLabel = 'Selesai';
        else if (entry.collectionStatus === 'owned') {
          statusLabel = entry.matchedItem?.status === 'playing' ? 'Sedang Ditonton' : 'Backlog';
        }
        rows.push({
          no: counter,
          group: group.groupName,
          title: entry.title,
          type: entry.media_type === 'movie' ? 'Film' : 'Serial TV',
          releaseDate: entry.release_date || 'TBA',
          status: statusLabel,
        });
        counter += 1;
      }
    }
    return rows;
  };

  const handleExportFranchiseExcel = () => {
    const summaryRows = progress.groups.map((g) => ({
      group: g.groupName,
      owned: g.owned,
      completed: g.completed,
      total: g.total,
      ownedPct: `${g.ownedPercentage}%`,
      completedPct: `${g.completedPercentage}%`,
    }));

    exportToExcel(`nowplaying-franchise-${slug || 'catalog'}`, [
      {
        name: 'Ringkasan Fase',
        columns: [
          { key: 'group', label: 'Fase / Grup', minWidth: 18 },
          { key: 'owned', label: 'Dimiliki', minWidth: 10 },
          { key: 'completed', label: 'Selesai', minWidth: 10 },
          { key: 'total', label: 'Total', minWidth: 10 },
          { key: 'ownedPct', label: '% Dimiliki', minWidth: 12 },
          { key: 'completedPct', label: '% Selesai', minWidth: 12 },
        ],
        rows: summaryRows,
      },
      {
        name: 'Katalog Lengkap',
        columns: [
          { key: 'no', label: 'No', minWidth: 6 },
          { key: 'group', label: 'Fase / Grup', minWidth: 16 },
          { key: 'title', label: 'Judul', maxWidth: 42 },
          { key: 'type', label: 'Tipe', minWidth: 12 },
          { key: 'releaseDate', label: 'Tanggal Rilis', minWidth: 14 },
          { key: 'status', label: 'Status Koleksi', minWidth: 16 },
        ],
        rows: buildFranchiseExportRows(),
      },
    ]);
    if (showToast) showToast(`Katalog ${franchiseName} berhasil diekspor ke Excel!`, 'success');
  };

  const handleExportFranchisePdf = () => {
    exportToPdf(`nowplaying-franchise-${slug || 'catalog'}`, {
      title: `Franchise Tracker - ${franchiseName}`,
      subtitle: 'Rekap kelengkapan koleksi film & serial TV per fase',
      summary: [
        { label: 'Total Judul', value: progress.total },
        { label: 'Dimiliki', value: `${progress.owned} / ${progress.total} (${progress.ownedPercentage}%)` },
        { label: 'Selesai', value: `${progress.completed} / ${progress.total} (${progress.completedPercentage}%)` },
        { label: 'Belum Dimiliki', value: progress.unowned },
      ],
      columns: [
        { key: 'no', label: 'No', weight: 0.45 },
        { key: 'group', label: 'Fase', weight: 1.3 },
        { key: 'title', label: 'Judul', weight: 3.1 },
        { key: 'type', label: 'Tipe', weight: 0.9 },
        { key: 'releaseDate', label: 'Rilis', weight: 1.0 },
        { key: 'status', label: 'Status', weight: 1.3 },
      ],
      rows: buildFranchiseExportRows(),
    });
    if (showToast) showToast(`Katalog ${franchiseName} berhasil diekspor ke PDF!`, 'success');
  };

  return (
    <div className="w-full flex flex-col gap-6 animate-fade-in">
      {/* Pemilih Franchise (otomatis menampilkan franchise lain saat tersedia di DB / konfigurasi) */}
      {availableFranchises.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
          {availableFranchises.map((item) => {
            const isActive = item.slug === slug;
            return (
              <Link
                key={item.slug}
                href={`/dashboard/franchise/${item.slug}`}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>
      )}

      {/* Kartu Header & Progres Keseluruhan */}
      <section className="bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl p-5 sm:p-6 md:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
                <Clapperboard className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">
                {franchiseName} Franchise Tracker
              </h1>
              <span className="text-xs font-bold text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-3 py-1 rounded-full">
                {progress.total} Judul
              </span>
            </div>
            <p className="text-sm text-slate-400">
              Lacak kelengkapan film dan serial TV resmi berdasarkan urutan fase rilis.
            </p>
          </div>
          <ExportButtons
            label={`Ekspor ${franchiseName}`}
            disabled={entries.length === 0}
            onExportExcel={handleExportFranchiseExcel}
            onExportPdf={handleExportFranchisePdf}
          />
        </div>

        {/* Dua Bar Progres Keseluruhan: Dimiliki / Total & Selesai / Total */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/90">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                <BookmarkCheck className="w-4 h-4 text-indigo-400" />
                Koleksi Dimiliki
              </span>
              <span
                data-testid="overall-owned-progress"
                className="text-sm font-extrabold text-white"
              >
                {progress.owned} / {progress.total}{' '}
                <span className="text-xs font-semibold text-slate-400">
                  ({progress.ownedPercentage}%)
                </span>
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progres koleksi dimiliki keseluruhan"
              aria-valuenow={progress.ownedPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                style={{ width: `${progress.ownedPercentage}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/90">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Selesai Ditonton
              </span>
              <span
                data-testid="overall-completed-progress"
                className="text-sm font-extrabold text-white"
              >
                {progress.completed} / {progress.total}{' '}
                <span className="text-xs font-semibold text-slate-400">
                  ({progress.completedPercentage}%)
                </span>
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progres selesai ditonton keseluruhan"
              aria-valuenow={progress.completedPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${progress.completedPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Filter Status, Tipe Media, dan Pencarian Cepat */}
        {entries.length > 0 && (
          <div className="mt-5 pt-5 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `Semua (${progress.total})` },
                { id: 'unowned', label: `Belum Dimiliki (${progress.unowned})` },
                { id: 'owned', label: `Dimiliki (${progress.inProgress})` },
                { id: 'completed', label: `Selesai (${progress.completed})` },
              ].map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setStatusFilter(filter.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === filter.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-950/80 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-slate-800">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'movie', label: 'Film' },
                  { id: 'tv', label: 'Serial TV' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTypeFilter(t.id)}
                    className={`flex-1 sm:flex-initial px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      typeFilter === t.id
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul..."
                  aria-label="Cari judul di katalog franchise"
                  className="w-full sm:w-52 bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Pesan Error Database (jika tabel migrasi belum dijalankan) */}
      {errorMessage && (
        <div className="bg-amber-950/30 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3 text-amber-200 text-sm">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-amber-300">Gagal memuat katalog dari database</p>
            <p className="text-xs text-amber-200/80 mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Kondisi Katalog Kosong */}
      {entries.length === 0 ? (
        <section
          data-testid="franchise-empty-state"
          className="bg-slate-900/40 backdrop-blur-md border border-slate-800 border-dashed rounded-2xl p-8 sm:p-12 text-center flex flex-col items-center"
        >
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4">
            <Terminal className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            Katalog {franchiseName} Masih Kosong
          </h2>
          <p className="text-sm text-slate-400 max-w-lg mb-6">
            Katalog film dan serial TV diisi otomatis dari TMDB melalui script sinkronisasi server.
            Jalankan migrasi SQL terlebih dahulu jika belum, lalu jalankan perintah sinkronisasi berikut:
          </p>

          <div className="w-full max-w-lg bg-slate-950 border border-slate-800 rounded-xl p-4 text-left space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Petunjuk Sinkronisasi Katalog
            </p>
            <code className="block text-xs sm:text-sm font-mono text-indigo-300 bg-slate-900/90 px-3 py-2.5 rounded-lg border border-slate-800 select-all">
              node scripts/sync-franchises.mjs {slug}
            </code>
            <p className="text-xs text-slate-500">
              Pastikan <code className="text-slate-300">SUPABASE_SERVICE_ROLE_KEY</code> dan{' '}
              <code className="text-slate-300">TMDB_ACCESS_TOKEN_KEY</code> telah disiapkan di{' '}
              <code className="text-slate-300">.env.local</code>.
            </p>
          </div>
        </section>
      ) : filteredGroups.length === 0 ? (
        <section className="bg-slate-900/30 border border-slate-800 rounded-2xl p-10 text-center">
          <p className="text-base font-bold text-slate-300">
            Tidak ada entri yang cocok dengan filter saat ini.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setTypeFilter('all');
              setSearchQuery('');
            }}
            className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Reset Filter
          </button>
        </section>
      ) : (
        /* Daftar Grup / Fase */
        <div className="space-y-6">
          {filteredGroups.map((group) => (
            <section
              key={group.groupName}
              data-testid={`franchise-group-${group.groupName}`}
              className="bg-slate-900/40 backdrop-blur-md border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-lg"
            >
              {/* Header Grup & Progres Per Grup */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-indigo-400 shrink-0" />
                  <h2 className="text-lg sm:text-xl font-bold text-white">{group.groupName}</h2>
                  <span className="text-xs font-semibold text-slate-400 bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-slate-700/70">
                    {group.total} judul
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:w-[28rem]">
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span className="text-indigo-300">Dimiliki</span>
                      <span className="text-white">
                        {group.owned} / {group.total}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                        style={{ width: `${group.ownedPercentage}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span className="text-emerald-300">Selesai</span>
                      <span className="text-white">
                        {group.completed} / {group.total}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${group.completedPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Grid Kartu Poster Responsif (2 kolom di ponsel, naik bertahap hingga 6 kolom di layar lebar) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                {group.filteredEntries.map((entry) => {
                  const cardKey = `${entry.media_type}:${entry.tmdb_id}`;
                  const isTrackingLoading = Boolean(busyActionKeys[`track:${cardKey}`]);
                  const isCompletingLoading = Boolean(busyActionKeys[`complete:${cardKey}`]);
                  const posterUrl = getTmdbPosterUrl(entry.poster_path, entry.title);
                  const releaseYear = entry.release_date ? entry.release_date.slice(0, 4) : 'TBA';
                  const isMovie = entry.media_type === 'movie';
                  const isOwnedActive = entry.collectionStatus === 'owned';
                  const isCompleted = entry.collectionStatus === 'completed';

                  let cardBorderClass = 'border-slate-800 hover:border-indigo-500/40';
                  let statusBadge = (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-950/85 text-slate-300 border border-slate-700/80 backdrop-blur-sm">
                      Belum Dimiliki
                    </span>
                  );

                  if (entry.collectionStatus === 'completed') {
                    cardBorderClass =
                      'border-emerald-500/45 shadow-[0_0_15px_rgba(16,185,129,0.08)]';
                    statusBadge = (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 backdrop-blur-sm flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Selesai
                      </span>
                    );
                  } else if (entry.collectionStatus === 'owned') {
                    cardBorderClass =
                      'border-indigo-500/45 shadow-[0_0_15px_rgba(99,102,241,0.08)]';
                    statusBadge = (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-950/90 text-indigo-200 border border-indigo-400/40 backdrop-blur-sm flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {entry.matchedItem?.status === 'playing' ? 'Ditonton' : 'Backlog'}
                      </span>
                    );
                  }

                  return (
                    <article
                      key={cardKey}
                      data-testid={`franchise-card-${entry.media_type}-${entry.tmdb_id}`}
                      data-collection-status={entry.collectionStatus}
                      className="group flex flex-col"
                    >
                      {/* Poster Potrait 2:3 */}
                      <div
                        className={`relative aspect-[2/3] w-full bg-slate-900 border ${cardBorderClass} rounded-2xl overflow-hidden transition-all duration-300 shadow-lg`}
                      >
                        <img
                          src={posterUrl}
                          alt={entry.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/35 pointer-events-none" />

                        {/* Badge Tipe Media (Kiri Atas) */}
                        <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border ${
                              isMovie
                                ? 'bg-indigo-950/85 text-indigo-200 border-indigo-500/40'
                                : 'bg-sky-950/85 text-sky-200 border-sky-500/40'
                            }`}
                          >
                            {isMovie ? <Film className="w-3 h-3" /> : <Tv className="w-3 h-3" />}
                            {isMovie ? 'Film' : 'TV'}
                          </span>
                        </div>

                        {/* Badge Status Koleksi (Kanan Atas) */}
                        <div className="absolute top-2.5 right-2.5 z-10 pointer-events-none">
                          {statusBadge}
                        </div>

                        {/* Tahun Rilis (Kiri Bawah Poster) */}
                        <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                            {releaseYear}
                          </span>
                        </div>
                      </div>

                      {/* Judul & Tombol Aksi di Bawah Poster */}
                      <div className="pt-2.5 px-0.5 flex-1 flex flex-col">
                        <h3
                          className="text-xs sm:text-sm font-bold text-white line-clamp-1 leading-snug mb-2"
                          title={entry.title}
                        >
                          {entry.title}
                        </h3>

                        <div className="mt-auto">
                          <MediaActionButtons
                            isTracked={isOwnedActive}
                            isCompleted={isCompleted}
                            trackDisabled={isOwnedActive}
                            completeDisabled={isCompleted}
                            isTrackingLoading={isTrackingLoading}
                            isCompletingLoading={isCompletingLoading}
                            trackTitle={
                              isOwnedActive ? 'Sudah masuk daftar lacak' : 'Tambahkan ke daftar lacak'
                            }
                            completeTitle={isCompleted ? 'Sudah selesai' : 'Tandai selesai'}
                            onTrack={() => runCardAction(entry, 'track', onTrackEntry)}
                            onComplete={() => runCardAction(entry, 'complete', onCompleteEntry)}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
