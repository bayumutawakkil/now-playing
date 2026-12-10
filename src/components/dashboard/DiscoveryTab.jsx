'use client';

import { useState, useEffect, useRef } from 'react';
import { Compass, Star, Info, ChevronDown, CheckCircle2 } from 'lucide-react';
import { getRecommendations } from '@/services/apiService';
import MediaActionButtons from './MediaActionButtons';

export default function DiscoveryTab({ allItems = [], onAddDiscoveryItem, onUpdateStatus }) {
  const [selectedMediaId, setSelectedMediaId] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const dropdownRef = useRef(null);

  const selectedMedia =
    allItems.find((item) => item.id === selectedMediaId) || allItems[0] || null;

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

  // Fetch recommendations saat selectedMedia berubah
  useEffect(() => {
    let isMounted = true;
    const fetchRecommendations = async () => {
      if (!selectedMedia) return;

      setLoading(true);
      setRecommendations([]);

      try {
        const results = await getRecommendations(
          selectedMedia.type,
          selectedMedia.id,
          selectedMedia.title
        );
        if (isMounted) {
          setRecommendations(results);
        }
      } catch (error) {
        console.error('Failed to fetch recommendations', error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchRecommendations();
    return () => {
      isMounted = false;
    };
  }, [selectedMedia]);

  const handleSelectChange = (item) => {
    setSelectedMediaId(item.id);
    setIsDropdownOpen(false);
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

  return (
    <div className="w-full flex flex-col gap-6 animate-fade-in">
      {/* Header & Dropdown Section */}
      <div className="bg-slate-900/40 backdrop-blur-md border border-slate-800 rounded-2xl p-6 shadow-xl relative z-30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Compass className="w-6 h-6 text-fuchsia-400" />
              <h2 className="text-2xl font-bold text-white">Discovery</h2>
            </div>
            <p className="text-sm text-slate-400">
              Cari rekomendasi serupa dari histori Anda (Aktif maupun Selesai).
            </p>
          </div>

          {/* Custom Dropdown UI */}
          <div className="flex-shrink-0 w-full md:w-96 relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              disabled={allItems.length === 0}
              className="w-full flex items-center justify-between bg-slate-950/80 border border-slate-700 text-white text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/50 hover:bg-slate-900 transition-colors disabled:opacity-50"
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
              <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-64 overflow-y-auto z-50 py-2 custom-scrollbar">
                {allItems.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => handleSelectChange(item)}
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm text-left hover:bg-slate-800 transition-colors border-b border-slate-800/50 last:border-0 ${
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
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="w-full relative z-10">
        {allItems.length === 0 ? (
          <div className="bg-slate-900/20 border border-slate-800/50 rounded-2xl p-12 text-center flex flex-col items-center">
            <Info className="w-12 h-12 text-slate-600 mb-4" />
            <h3 className="text-xl font-bold text-slate-400">Rak Masih Kosong</h3>
            <p className="text-slate-500 mt-2 max-w-md mx-auto">
              Tambahkan media ke rak Anda terlebih dahulu agar mesin Discovery dapat memberikan rekomendasi.
            </p>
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
        ) : recommendations.length === 0 ? (
          <div className="bg-slate-900/20 border border-slate-800/50 rounded-2xl p-12 text-center flex flex-col items-center">
            <Info className="w-12 h-12 text-slate-600 mb-4" />
            <h3 className="text-xl font-bold text-slate-400">Rekomendasi Tidak Ditemukan</h3>
            <p className="text-slate-500 mt-2 max-w-md mx-auto">
              Kami tidak dapat menemukan konten yang mirip dengan &quot;{selectedMedia?.title}&quot;.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
            {recommendations.map((rec) => {
              const recExternalId = String(rec.external_id || rec.id || '').trim();
              const existingItem =
                allItems.find(
                  (item) =>
                    (item.external_id &&
                      recExternalId &&
                      item.type === rec.type &&
                      String(item.external_id).trim() === recExternalId) ||
                    (item.title.toLowerCase() === rec.title.toLowerCase() && item.type === rec.type)
                ) || null;

              const isTracked =
                existingItem?.status === 'playing' || existingItem?.status === 'backlog';
              const isCompleted = existingItem?.status === 'completed';

              return (
                <article key={rec.id} className="group flex flex-col">
                  {/* Bingkai Poster Potrait 2:3 */}
                  <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 group-hover:border-fuchsia-500/45 transition-all duration-300 shadow-lg">
                    <img
                      src={rec.coverUrl}
                      alt={rec.title}
                      className={`w-full h-full object-cover transition-transform duration-500 ${
                        existingItem ? '' : 'group-hover:scale-105'
                      }`}
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />

                    {/* Tipe Media Kiri Atas */}
                    <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                        {rec.type}
                      </span>
                    </div>

                    {/* Rating Kiri Bawah */}
                    {rec.rating && (
                      <div className="absolute bottom-2.5 left-2.5 z-10 bg-black/75 backdrop-blur-md px-2 py-0.5 rounded-md border border-white/10 flex items-center gap-1 pointer-events-none">
                        <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                        <span className="text-[11px] font-bold text-amber-400">{rec.rating}</span>
                      </div>
                    )}

                    {/* Badge Status Kanan Atas jika sudah di koleksi */}
                    {existingItem && (
                      <div className="absolute top-2.5 right-2.5 z-10 pointer-events-none">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md border ${
                            isCompleted
                              ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40'
                              : 'bg-indigo-950/90 text-indigo-200 border-indigo-400/40'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {isCompleted ? 'Selesai' : 'Dilacak'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Judul & Tombol Konsisten (Lacak + Selesai) di Bawah Poster */}
                  <div className="pt-2.5 px-0.5 flex-1 flex flex-col">
                    <h3
                      className="text-sm font-bold text-white line-clamp-1 mb-0.5"
                      title={rec.title}
                    >
                      {rec.title}
                    </h3>
                    <p className="text-xs text-slate-400 truncate mb-2.5">{rec.authorOrStudio}</p>

                    <div className="mt-auto">
                      <MediaActionButtons
                        isTracked={isTracked}
                        isCompleted={isCompleted}
                        trackDisabled={isTracked}
                        completeDisabled={isCompleted}
                        onTrack={() => {
                          if (!existingItem) {
                            onAddDiscoveryItem(rec, { initialStatus: 'playing', redirectTo: null });
                          } else if (!isTracked && onUpdateStatus) {
                            onUpdateStatus(existingItem.id, 'playing');
                          }
                        }}
                        onComplete={() => {
                          if (!existingItem) {
                            onAddDiscoveryItem(rec, {
                              initialStatus: 'completed',
                              redirectTo: null,
                            });
                          } else if (!isCompleted && onUpdateStatus) {
                            onUpdateStatus(existingItem.id, 'completed');
                          }
                        }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
