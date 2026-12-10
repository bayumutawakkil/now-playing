import Link from 'next/link';
import {
  Gamepad2,
  Tv,
  Film,
  BookOpen,
  Compass,
  Check,
  Clock,
  Plus,
  Trash2,
  LibraryBig,
  Star,
  Play,
} from 'lucide-react';
import SessionTimer from './SessionTimer';

export default function ActiveTrackerTab({
  activeItems,
  handleUpdateStatus,
  handleDeleteItem,
  promptArchive,
  setActiveSessionMedia,
  activeSessionMedia,
  handleAddSessionTime,
  handleQuickIncrement,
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

  const renderQuickAction = (item) => {
    if (item.status === 'backlog') {
      return (
        <button
          type="button"
          onClick={() => handleUpdateStatus(item.id, 'playing')}
          title="Mulai Lacak"
          className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold bg-indigo-600/25 text-indigo-300 hover:bg-indigo-600/45 border border-indigo-500/30 transition-colors flex items-center justify-center gap-1 cursor-pointer"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>Mulai</span>
        </button>
      );
    }

    const isFinishAction = item.type === 'game' || item.type === 'movie';
    let actionLabel = '+1 Unit';
    if (item.type === 'anime' || item.type === 'tv') actionLabel = '+1 Ep';
    else if (item.type === 'comic') actionLabel = '+1 Ch';
    else if (item.type === 'book') actionLabel = '+10 Hal';
    else if (isFinishAction) actionLabel = 'Selesai';

    return (
      <button
        type="button"
        onClick={() => {
          if (isFinishAction) {
            promptArchive(item);
          } else {
            handleQuickIncrement(item.id, item.type);
          }
        }}
        className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer ${
          isFinishAction
            ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/35 border border-emerald-500/40'
            : 'bg-indigo-600/30 text-indigo-200 hover:bg-indigo-600/50 border border-indigo-500/35'
        }`}
      >
        {isFinishAction ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
        <span>{actionLabel}</span>
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
      {/* Poster Grid */}
      <div className="xl:col-span-3 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-indigo-400" />
            Active Tracker
          </h2>
          <span className="text-xs font-medium text-slate-400 bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
            {activeItems.length} media dilacak
          </span>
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

              return (
                <article
                  key={item.id}
                  className="group flex flex-col"
                >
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

                    {/* Overlay gradasi agar badge di sudut atas & bawah kontras */}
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

                  {/* Judul & Kontrol Aksi di Bawah Poster */}
                  <div className="pt-2.5 px-0.5 flex-1 flex flex-col">
                    <Link href={`/media/${item.id}`}>
                      <h4
                        className="text-sm font-bold text-white hover:text-indigo-300 transition-colors line-clamp-1 leading-snug cursor-pointer"
                        title={item.title}
                      >
                        {item.title}
                      </h4>
                    </Link>

                    <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1.5">
                      {renderQuickAction(item)}

                      <div className="flex items-center gap-0.5 shrink-0">
                        {item.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => promptArchive(item)}
                            title="Arsipkan (Selesai/Dropped)"
                            className="p-1.5 rounded-lg text-emerald-400/80 hover:bg-emerald-500/20 hover:text-emerald-300 transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {item.status === 'playing' && (
                          <button
                            type="button"
                            onClick={() => setActiveSessionMedia(item)}
                            title="Lacak Waktu"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isSessionActive
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'text-amber-400/75 hover:bg-amber-500/20 hover:text-amber-300'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          title="Hapus"
                          className="p-1.5 rounded-lg text-rose-400/70 hover:bg-rose-500/20 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
