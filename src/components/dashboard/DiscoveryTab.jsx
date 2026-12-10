'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Compass,
  Star,
  Info,
  ChevronDown,
  CheckCircle2,
  Flame,
  Shuffle,
  Bookmark,
  RefreshCw,
  Search,
  X,
  EyeOff,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { getRecommendations, getTrendingMedia } from '@/services/apiService';
import {
  findExistingMediaItem,
  filterAndSortRecommendations,
  pickSurpriseMedia,
} from '@/utils/discovery';
import MediaActionButtons from './MediaActionButtons';

const TRENDING_CATEGORIES = [
  { key: 'movie', label: 'Film' },
  { key: 'tv', label: 'Serial TV' },
  { key: 'anime', label: 'Anime' },
  { key: 'game', label: 'Game' },
  { key: 'book', label: 'Buku' },
];

export default function DiscoveryTab({ allItems = [], onAddDiscoveryItem, onUpdateStatus }) {
  const [mode, setMode] = useState(() => (allItems.length > 0 ? 'similar' : 'trending'));
  const [trendingType, setTrendingType] = useState('movie');
  const [selectedMediaId, setSelectedMediaId] = useState(null);
  const [dropdownQuery, setDropdownQuery] = useState('');

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [hideOwned, setHideOwned] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [previewRec, setPreviewRec] = useState(null);

  const dropdownRef = useRef(null);
  const cacheRef = useRef(new Map());

  const selectedMedia = useMemo(
    () => allItems.find((item) => item.id === selectedMediaId) || allItems[0] || null,
    [allItems, selectedMediaId]
  );

  // Primitive keys agar klik "Lacak"/"Selesai" tidak memicu re-fetch saat allItems berubah referensi
  const selectedId = selectedMedia?.id || '';
  const selectedExternalId = selectedMedia?.external_id || '';
  const selectedType = selectedMedia?.type || '';
  const selectedTitle = selectedMedia?.title || '';
  const selectedGenre = selectedMedia?.genre || '';

  const filteredDropdownItems = useMemo(() => {
    const q = dropdownQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.title?.toLowerCase().includes(q) ||
        item.type?.toLowerCase().includes(q)
    );
  }, [allItems, dropdownQuery]);

  // Handle klik di luar dropdown untuk menutupnya
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch recommendations atau trending dengan cache sesi (tanpa re-fetch berulang)
  useEffect(() => {
    let isMounted = true;

    const loadDiscoveryData = async () => {
      if (mode === 'similar' && !selectedId) {
        setRecommendations([]);
        setErrorMessage(null);
        setLoading(false);
        return;
      }

      const cacheKey =
        mode === 'trending'
          ? `trending:${trendingType}`
          : `similar:${selectedType}:${selectedExternalId || selectedId}:${selectedTitle}`;

      if (refreshTick === 0 && cacheRef.current.has(cacheKey)) {
        setRecommendations(cacheRef.current.get(cacheKey));
        setErrorMessage(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorMessage(null);

      try {
        const results =
          mode === 'trending'
            ? await getTrendingMedia(trendingType, 12)
            : await getRecommendations(
                selectedType,
                selectedExternalId || selectedId,
                selectedTitle,
                { genre: selectedGenre, limit: 12 }
              );

        if (isMounted) {
          cacheRef.current.set(cacheKey, results);
          setRecommendations(results);
        }
      } catch (error) {
        console.error('Failed to fetch discovery items:', error);
        if (isMounted) {
          setRecommendations([]);
          setErrorMessage(error?.message || 'Gagal memuat rekomendasi. Periksa koneksi lalu coba lagi.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDiscoveryData();
    return () => {
      isMounted = false;
    };
  }, [
    mode,
    trendingType,
    selectedId,
    selectedExternalId,
    selectedType,
    selectedTitle,
    selectedGenre,
    refreshTick,
  ]);

  const visibleRecommendations = useMemo(
    () => filterAndSortRecommendations(recommendations, allItems, { hideOwned, sortBy }),
    [recommendations, allItems, hideOwned, sortBy]
  );

  const handleSelectChange = (item) => {
    setSelectedMediaId(item.id);
    setRefreshTick(0);
    setDropdownQuery('');
    setIsDropdownOpen(false);
  };

  const handleSurpriseMe = () => {
    const picked = pickSurpriseMedia(allItems, selectedId);
    if (picked) {
      setMode('similar');
      setSelectedMediaId(picked.id);
      setRefreshTick(0);
    }
  };

  const handleForceRefresh = () => {
    const cacheKey =
      mode === 'trending'
        ? `trending:${trendingType}`
        : `similar:${selectedType}:${selectedExternalId || selectedId}:${selectedTitle}`;
    cacheRef.current.delete(cacheKey);
    setRefreshTick((t) => t + 1);
  };

  const handleAddOrUpdate = (rec, existingItem, targetStatus) => {
    if (!existingItem) {
      onAddDiscoveryItem(rec, { initialStatus: targetStatus, redirectTo: null });
    } else if (existingItem.status !== targetStatus && onUpdateStatus) {
      onUpdateStatus(existingItem.id, targetStatus);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'playing':
      case 'backlog':
        return (
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 flex-shrink-0">
            [Active]
          </span>
        );
      case 'completed':
        return (
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex-shrink-0">
            [Completed]
          </span>
        );
      case 'dropped':
        return (
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 flex-shrink-0">
            [Dropped]
          </span>
        );
      default:
        return null;
    }
  };

  const previewExisting = previewRec ? findExistingMediaItem(previewRec, allItems) : null;

  return (
    <div className="w-full flex flex-col gap-6 animate-fade-in">
      {/* Header & Controls Section */}
      <div className="bg-[#171513]/90 backdrop-blur-md border border-[#2E2924] rounded-2xl p-6 shadow-xl relative z-30 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1.5">
              <Compass className="w-6 h-6 text-[#E8A849]" />
              <h2 className="font-display text-2xl font-bold text-[#F5F1EA]">Discovery</h2>
            </div>
            <p className="text-sm text-[#9E9589]">
              {mode === 'similar'
                ? 'Temukan rekomendasi serupa berdasarkan histori koleksi Anda.'
                : 'Jelajahi film, serial, anime, game, dan buku yang sedang populer saat ini.'}
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl bg-[#0E0D0C] p-1 border border-[#2E2924] self-start lg:self-auto">
            <button
              type="button"
              onClick={() => {
                setMode('similar');
                setRefreshTick(0);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'similar'
                  ? 'bg-[#E8A849] text-[#141210] shadow-sm'
                  : 'text-[#9E9589] hover:text-[#F5F1EA]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Mirip Koleksimu
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('trending');
                setRefreshTick(0);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'trending'
                  ? 'bg-[#E8A849] text-[#141210] shadow-sm'
                  : 'text-[#9E9589] hover:text-[#F5F1EA]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Trending & Populer
            </button>
          </div>
        </div>

        {/* Seed Selector (Mode Similar) atau Category Pills (Mode Trending) */}
        {mode === 'similar' ? (
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            {/* Custom Dropdown UI */}
            <div className="flex-1 md:max-w-md relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                disabled={allItems.length === 0}
                className="w-full flex items-center justify-between bg-slate-950/80 border border-slate-700 text-white text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/50 hover:bg-slate-900 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <div className="flex items-center gap-2 truncate overflow-hidden">
                  {selectedMedia ? (
                    <>
                      <span className="truncate">{selectedMedia.title}</span>
                      {getStatusBadge(selectedMedia.status)}
                    </>
                  ) : (
                    <span>Belum ada media</span>
                  )}
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-300 flex-shrink-0 ml-2 ${
                    isDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Dropdown Options List */}
              {isDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-72 overflow-y-auto z-50 py-2 custom-scrollbar">
                  {allItems.length > 5 && (
                    <div className="px-3 pb-2 mb-1 border-b border-slate-800">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={dropdownQuery}
                          onChange={(e) => setDropdownQuery(e.target.value)}
                          placeholder="Cari koleksi..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-fuchsia-500"
                        />
                      </div>
                    </div>
                  )}

                  {filteredDropdownItems.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-500 text-center">
                      Tidak ada koleksi yang cocok.
                    </p>
                  ) : (
                    filteredDropdownItems.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => handleSelectChange(item)}
                        className={`w-full flex items-center justify-between px-4 py-3 text-sm text-left hover:bg-slate-800 transition-colors border-b border-slate-800/50 last:border-0 cursor-pointer ${
                          selectedMedia?.id === item.id
                            ? 'bg-fuchsia-900/20 text-fuchsia-300'
                            : 'text-slate-300'
                        }`}
                      >
                        <span className="truncate pr-4 font-medium">{item.title}</span>
                        <div className="flex-shrink-0 flex items-center gap-2">
                          <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                            {item.type}
                          </span>
                          {getStatusBadge(item.status)}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {allItems.length > 1 && (
              <button
                type="button"
                onClick={handleSurpriseMe}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-300 border border-fuchsia-500/30 text-xs font-bold transition-colors cursor-pointer"
                title="Pilih acak dari koleksi favoritmu"
              >
                <Shuffle className="w-4 h-4" />
                Acak Favorit
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {TRENDING_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setTrendingType(cat.key);
                  setRefreshTick(0);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  trendingType === cat.key
                    ? 'bg-fuchsia-600/25 text-fuchsia-200 border-fuchsia-500/50'
                    : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}

        {/* Filter & Sorting Bar */}
        <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setHideOwned((prev) => !prev)}
              aria-pressed={hideOwned}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                hideOwned
                  ? 'bg-indigo-600/25 text-indigo-200 border-indigo-500/50'
                  : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              Sembunyikan yang Dimiliki
            </button>

            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="discovery-sort" className="text-slate-400">
                Urutkan:
              </label>
              <select
                id="discovery-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-slate-950/80 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-fuchsia-500"
              >
                <option value="relevance">Relevansi</option>
                <option value="rating">Rating Tertinggi</option>
                <option value="year">Terbaru</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!loading && recommendations.length > 0 && (
              <span className="text-xs text-slate-400">
                Menampilkan <strong className="text-white">{visibleRecommendations.length}</strong> dari{' '}
                {recommendations.length} judul
              </span>
            )}
            <button
              type="button"
              onClick={handleForceRefresh}
              disabled={loading || (mode === 'similar' && !selectedMedia)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-950/60 hover:bg-slate-900 text-slate-300 border border-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              title="Muat ulang rekomendasi"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="w-full relative z-10">
        {mode === 'similar' && allItems.length === 0 ? (
          <div className="bg-slate-900/20 border border-slate-800/50 rounded-2xl p-12 text-center flex flex-col items-center">
            <Info className="w-12 h-12 text-slate-600 mb-4" />
            <h3 className="text-xl font-bold text-slate-300">Rak Masih Kosong</h3>
            <p className="text-slate-400 mt-2 max-w-md mx-auto text-sm">
              Tambahkan media ke rak Anda terlebih dahulu, atau jelajahi daftar populer untuk mulai membangun koleksi.
            </p>
            <button
              type="button"
              onClick={() => setMode('trending')}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <Flame className="w-4 h-4" />
              Lihat Trending & Populer
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
            {[1, 2, 3, 4, 5, 6].map((skeleton) => (
              <div key={skeleton} className="animate-pulse flex flex-col">
                <div className="w-full aspect-[2/3] bg-slate-900/80 border border-slate-800 rounded-2xl mb-3" />
                <div className="h-4 bg-slate-800 rounded w-3/4 mb-1.5" />
                <div className="h-3 bg-slate-800/70 rounded w-1/2 mb-3" />
                <div className="h-9 bg-slate-800 rounded-xl w-full" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-10 text-center flex flex-col items-center">
            <AlertCircle className="w-10 h-10 text-rose-400 mb-3" />
            <h3 className="text-lg font-bold text-white">Gagal Memuat Rekomendasi</h3>
            <p className="text-slate-400 mt-1.5 text-sm max-w-md">{errorMessage}</p>
            <button
              type="button"
              onClick={handleForceRefresh}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 text-xs font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Lagi
            </button>
          </div>
        ) : visibleRecommendations.length === 0 ? (
          <div className="bg-slate-900/20 border border-slate-800/50 rounded-2xl p-12 text-center flex flex-col items-center">
            <Info className="w-12 h-12 text-slate-600 mb-4" />
            <h3 className="text-xl font-bold text-slate-300">
              {recommendations.length > 0 && hideOwned
                ? 'Semua Rekomendasi Sudah Ada di Koleksimu'
                : 'Rekomendasi Tidak Ditemukan'}
            </h3>
            <p className="text-slate-500 mt-2 max-w-md mx-auto text-sm">
              {recommendations.length > 0 && hideOwned
                ? 'Matikan filter "Sembunyikan yang Dimiliki" atau pilih judul lain untuk melihat lebih banyak pilihan.'
                : mode === 'similar'
                  ? `Kami tidak dapat menemukan konten yang mirip dengan "${selectedMedia?.title}".`
                  : 'Belum ada daftar trending untuk kategori ini.'}
            </p>
            {recommendations.length > 0 && hideOwned && (
              <button
                type="button"
                onClick={() => setHideOwned(false)}
                className="mt-4 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Tampilkan Semua ({recommendations.length})
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
            {visibleRecommendations.map((rec) => {
              const existingItem = findExistingMediaItem(rec, allItems);
              const isTracked =
                existingItem?.status === 'playing' || existingItem?.status === 'backlog';
              const isCompleted = existingItem?.status === 'completed';

              return (
                <article key={`${rec.type}-${rec.id}`} className="group flex flex-col">
                  {/* Bingkai Poster Potrait 2:3 — klik untuk Quick Preview */}
                  <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 group-hover:border-fuchsia-500/45 transition-all duration-300 shadow-lg">
                    <button
                      type="button"
                      onClick={() => setPreviewRec(rec)}
                      className="w-full h-full block text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
                      aria-label={`Lihat detail ${rec.title}`}
                    >
                      <img
                        src={rec.coverUrl}
                        alt={rec.title}
                        className={`w-full h-full object-cover transition-transform duration-500 ${
                          existingItem ? '' : 'group-hover:scale-105'
                        }`}
                        loading="lazy"
                      />
                    </button>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />

                    {/* Tipe Media Kiri Atas */}
                    <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                        {rec.type}
                      </span>
                    </div>

                    {/* Rating & Tahun Kiri Bawah */}
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-1 pointer-events-none">
                      {rec.rating ? (
                        <div className="bg-black/75 backdrop-blur-md px-2 py-0.5 rounded-md border border-white/10 flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          <span className="text-[11px] font-bold text-amber-400">{rec.rating}</span>
                        </div>
                      ) : (
                        <span />
                      )}
                      {rec.year && (
                        <span className="bg-black/75 backdrop-blur-md px-1.5 py-0.5 rounded-md border border-white/10 text-[10px] font-semibold text-slate-300">
                          {rec.year}
                        </span>
                      )}
                    </div>

                    {/* Kanan Atas: Badge Status jika dimiliki, atau tombol Simpan ke Backlog */}
                    {existingItem ? (
                      <div className="absolute top-2.5 right-2.5 z-10 pointer-events-none">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md border ${
                            isCompleted
                              ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40'
                              : existingItem.status === 'backlog'
                                ? 'bg-amber-950/90 text-amber-300 border-amber-500/40'
                                : 'bg-indigo-950/90 text-indigo-200 border-indigo-400/40'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {isCompleted
                            ? 'Selesai'
                            : existingItem.status === 'backlog'
                              ? 'Backlog'
                              : 'Dilacak'}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddOrUpdate(rec, null, 'backlog')}
                        title="Simpan ke Backlog"
                        aria-label={`Simpan ${rec.title} ke Backlog`}
                        className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg bg-black/70 hover:bg-amber-500 text-slate-200 hover:text-slate-950 border border-white/15 backdrop-blur-md transition-colors cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Judul, Genre & Tombol Konsisten di Bawah Poster */}
                  <div className="pt-2.5 px-0.5 flex-1 flex flex-col">
                    <button
                      type="button"
                      onClick={() => setPreviewRec(rec)}
                      className="text-left text-sm font-bold text-white hover:text-fuchsia-300 line-clamp-1 mb-0.5 transition-colors cursor-pointer"
                      title={rec.title}
                    >
                      {rec.title}
                    </button>
                    <p className="text-xs text-slate-400 truncate mb-2.5">
                      {rec.genre ? `${rec.genre} · ${rec.authorOrStudio}` : rec.authorOrStudio}
                    </p>

                    <div className="mt-auto">
                      <MediaActionButtons
                        isTracked={isTracked}
                        isCompleted={isCompleted}
                        trackDisabled={isTracked}
                        completeDisabled={isCompleted}
                        onTrack={() => handleAddOrUpdate(rec, existingItem, 'playing')}
                        onComplete={() => handleAddOrUpdate(rec, existingItem, 'completed')}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Preview Modal */}
      {previewRec && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setPreviewRec(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="discovery-preview-title"
        >
          <div
            className="relative w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewRec(null)}
              aria-label="Tutup pratinjau"
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/50 hover:bg-black/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col sm:flex-row gap-6 p-6">
              <div className="w-36 sm:w-44 shrink-0 mx-auto sm:mx-0">
                <img
                  src={previewRec.coverUrl}
                  alt={previewRec.title}
                  className="w-full aspect-[2/3] object-cover rounded-xl border border-slate-700 shadow-lg"
                />
              </div>

              <div className="flex-1 flex flex-col min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
                    {previewRec.type}
                  </span>
                  {previewRec.genre && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                      {previewRec.genre}
                    </span>
                  )}
                  {previewRec.year && (
                    <span className="text-xs text-slate-400">{previewRec.year}</span>
                  )}
                  {previewRec.rating && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {previewRec.rating}
                    </span>
                  )}
                </div>

                <h3 id="discovery-preview-title" className="text-xl font-bold text-white pr-8">
                  {previewRec.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{previewRec.authorOrStudio}</p>

                {mode === 'similar' && selectedMedia && (
                  <p className="text-xs text-fuchsia-300/90 mt-2 font-medium">
                    Direkomendasikan karena kamu melacak &quot;{selectedMedia.title}&quot;
                  </p>
                )}

                <p className="text-sm text-slate-300 mt-4 leading-relaxed max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                  {previewRec.description || 'Belum ada sinopsis untuk judul ini.'}
                </p>

                <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={previewExisting?.status === 'playing'}
                    onClick={() => handleAddOrUpdate(previewRec, previewExisting, 'playing')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {previewExisting?.status === 'playing' ? 'Sedang Dilacak' : 'Lacak Aktif'}
                  </button>
                  <button
                    type="button"
                    disabled={previewExisting?.status === 'backlog'}
                    onClick={() => handleAddOrUpdate(previewRec, previewExisting, 'backlog')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 text-amber-300 border border-amber-500/40 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {previewExisting?.status === 'backlog' ? 'Di Backlog' : 'Simpan ke Backlog'}
                  </button>
                  <button
                    type="button"
                    disabled={previewExisting?.status === 'completed'}
                    onClick={() => handleAddOrUpdate(previewRec, previewExisting, 'completed')}
                    className="px-4 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-50 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition-colors cursor-pointer"
                  >
                    {previewExisting?.status === 'completed' ? 'Sudah Selesai' : 'Tandai Selesai'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
