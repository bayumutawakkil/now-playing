import Link from 'next/link';
import {
  Gamepad2,
  Tv,
  Film,
  BookOpen,
  Compass,
  Clock,
  Plus,
  Trash2,
  LibraryBig,
  Star,
} from 'lucide-react';
import SessionTimer from './SessionTimer';
import MediaActionButtons from './MediaActionButtons';
import ExportButtons from './ExportButtons';
import { exportToExcel, exportToPdf } from '@/utils/exportData';

export default function ActiveTrackerTab({
  activeItems,
  handleUpdateStatus,
  handleDeleteItem,
  promptArchive,
  setActiveSessionMedia,
  activeSessionMedia,
  handleAddSessionTime,
  handleQuickIncrement,
  showToast,
}) {
  const getMediaIcon = (mediaType, className = 'w-3.5 h-3.5') => {
    switch (mediaType) {
      case 'game':
        return <Gamepad2 className={`${className} text-emerald-400`} />;
      case 'tv':
      case 'anime':
        return <Tv className={`${className} text-sky-400`} />;
      case 'movie':
        return <Film className={`${className} text-purple-400`} />;
      case 'book':
        return <BookOpen className={`${className} text-amber-400`} />;
      case 'comic':
        return <LibraryBig className={`${className} text-pink-400`} />;
      default:
        return <Compass className={`${className} text-slate-400`} />;
    }
  };

  const getUnitShortLabel = (mediaType) => {
    switch (mediaType) {
      case 'anime':
      case 'tv':
        return 'Ep';
      case 'comic':
        return 'Ch';
      case 'book':
        return 'Hal';
      default:
        return 'Unit';
    }
  };

  const getStatusBadge = (status) => {
    if (status === 'playing') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider bg-amber-500/20 text-amber-300 border border-amber-400/40 backdrop-blur-md shadow-sm">
          ACTIVE
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider bg-slate-950/80 text-slate-300 border border-white/15 backdrop-blur-md">
        BACKLOG
      </span>
    );
  };

  const getEpisodicIncrementLabel = (mediaType) => {
    if (mediaType === 'anime' || mediaType === 'tv') return '+1 Ep';
    if (mediaType === 'comic') return '+1 Ch';
    if (mediaType === 'book') return '+10 Hal';
    return null;
  };

  const buildActiveExportRows = () =>
    activeItems.map((item, idx) => ({
      no: idx + 1,
      title: item.title || '-',
      type: (item.type || '-').toUpperCase(),
      status: item.status === 'playing' ? 'Sedang Dilacak' : 'Backlog',
      units: `${Math.floor(Number(item.units_completed || 0))} ${getUnitShortLabel(item.type)}`,
      rating: item.rating ? `${item.rating}/5` : '-',
      genre: item.genre || '-',
    }));

  const handleExportActiveExcel = () => {
    const columns = [
      { key: 'no', label: 'No', minWidth: 6 },
      { key: 'title', label: 'Judul', maxWidth: 42 },
      { key: 'type', label: 'Tipe', minWidth: 10 },
      { key: 'status', label: 'Status', minWidth: 16 },
      { key: 'units', label: 'Progres', minWidth: 12 },
      { key: 'rating', label: 'Rating', minWidth: 10 },
      { key: 'genre', label: 'Genre', minWidth: 14 },
    ];
    exportToExcel('nowplaying-active-tracker', [
      { name: 'Active Tracker', columns, rows: buildActiveExportRows() },
    ]);
    if (showToast) showToast('Daftar Active Tracker berhasil diekspor ke Excel!', 'success');
  };

  const handleExportActivePdf = () => {
    const playingCount = activeItems.filter((i) => i.status === 'playing').length;
    const backlogCount = activeItems.length - playingCount;
    exportToPdf('nowplaying-active-tracker', {
      title: 'Laporan Active Tracker',
      subtitle: 'Daftar media yang sedang diikuti dan backlog',
      summary: [
        { label: 'Total Dilacak', value: activeItems.length },
        { label: 'Sedang Aktif', value: playingCount },
        { label: 'Backlog', value: backlogCount },
      ],
      columns: [
        { key: 'no', label: 'No', weight: 0.45 },
        { key: 'title', label: 'Judul', weight: 3.1 },
        { key: 'type', label: 'Tipe', weight: 0.9 },
        { key: 'status', label: 'Status', weight: 1.3 },
        { key: 'units', label: 'Progres', weight: 1.0 },
        { key: 'rating', label: 'Rating', weight: 0.8 },
        { key: 'genre', label: 'Genre', weight: 1.1 },
      ],
      rows: buildActiveExportRows(),
    });
    if (showToast) showToast('Daftar Active Tracker berhasil diekspor ke PDF!', 'success');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
      {/* Poster Grid */}
      <div className="xl:col-span-3 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-indigo-400" />
            Active Tracker
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-slate-400 bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700">
              {activeItems.length} media dilacak
            </span>
            <ExportButtons
              label="Ekspor Active Tracker"
              disabled={activeItems.length === 0}
              onExportExcel={handleExportActiveExcel}
              onExportPdf={handleExportActivePdf}
            />
          </div>
        </div>

        {activeItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 bg-gray-900/40 backdrop-blur-sm border border-gray-800 rounded-2xl border-dashed">
            <Compass className="w-16 h-16 text-slate-600 mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Belum ada media</h3>
            <p className="text-slate-400 text-center max-w-md">
              Tambahkan film, seri TV, buku, komik, atau game yang sedang kamu ikuti di menu pencarian.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {activeItems.map((item) => {
              const isSessionActive = activeSessionMedia?.id === item.id;
              const coverSrc = item.cover_url || item.coverUrl;
              const incrementLabel =
                item.status === 'playing' ? getEpisodicIncrementLabel(item.type) : null;

              return (
                <article key={item.id} className="group flex flex-col">
                  {/* Bingkai Poster Potrait 2:3 */}
                  <div
                    className={`relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-slate-900 border transition-all duration-300 shadow-lg ${
                      isSessionActive
                        ? 'border-indigo-500 ring-2 ring-indigo-500/30 shadow-[0_0_20px_rgba(99,102,241,0.3)]'
                        : 'border-slate-800 group-hover:border-indigo-500/40'
                    }`}
                  >
                    <Link href={`/media/${item.id}`} className="block w-full h-full">
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-600 bg-gradient-to-b from-slate-900 to-slate-950">
                          {getMediaIcon(item.type, 'w-10 h-10')}
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            {item.type}
                          </span>
                        </div>
                      )}
                    </Link>

                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/35" />

                    {/* Sudut Kiri Atas: Tipe Media */}
                    <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                        {getMediaIcon(item.type, 'w-3 h-3')}
                        <span>{item.type}</span>
                      </span>
                    </div>

                    {/* Sudut Kanan Atas: Status */}
                    <div className="absolute top-2.5 right-2.5 z-10 pointer-events-none">
                      {getStatusBadge(item.status)}
                    </div>

                    {/* Baris Informasi Bawah Poster: Rating & Unit Progres */}
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-1.5 pointer-events-none">
                      {item.rating ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 text-amber-400 border border-white/10 backdrop-blur-md">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{Number(item.rating).toFixed(1)}</span>
                        </span>
                      ) : (
                        <span />
                      )}

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                        <span>{Math.floor(Number(item.units_completed || 0))}</span>
                        <span className="text-slate-400 font-medium">
                          {getUnitShortLabel(item.type)}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Judul & Kontrol Aksi Konsisten (Lacak + Selesai) */}
                  <div className="pt-2.5 px-0.5 flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-1">
                      <Link href={`/media/${item.id}`} className="min-w-0 flex-1">
                        <h4
                          className="text-sm font-bold text-white hover:text-indigo-300 transition-colors line-clamp-1 leading-snug cursor-pointer"
                          title={item.title}
                        >
                          {item.title}
                        </h4>
                      </Link>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {incrementLabel && (
                          <button
                            type="button"
                            onClick={() => handleQuickIncrement(item.id, item.type)}
                            title={`Tambah progres (${incrementLabel})`}
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-800/90 hover:bg-indigo-600/40 text-indigo-300 border border-slate-700/80 transition-colors flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>{incrementLabel.replace('+', '')}</span>
                          </button>
                        )}
                        {item.status === 'playing' && (
                          <button
                            type="button"
                            onClick={() => setActiveSessionMedia(item)}
                            title="Lacak Waktu"
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              isSessionActive
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'text-slate-400 hover:bg-amber-500/20 hover:text-amber-300'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          title="Hapus"
                          className="p-1 rounded-md text-rose-400/70 hover:bg-rose-500/20 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-auto">
                      <MediaActionButtons
                        isTracked={item.status === 'playing'}
                        isCompleted={false}
                        trackTitle={
                          item.status === 'backlog'
                            ? 'Mulai lacak aktif'
                            : 'Fokuskan pada Session Timer'
                        }
                        completeTitle="Tandai selesai / arsipkan"
                        onTrack={() => {
                          if (item.status === 'backlog') {
                            handleUpdateStatus(item.id, 'playing');
                          } else {
                            setActiveSessionMedia(item);
                          }
                        }}
                        onComplete={() => promptArchive(item)}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Column: Session Timer */}
      <div className="xl:col-span-1">
        <SessionTimer activeMedia={activeSessionMedia} onSessionEnd={handleAddSessionTime} />
      </div>
    </div>
  );
}
