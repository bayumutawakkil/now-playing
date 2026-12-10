import Link from 'next/link';
import { Archive, Star, Clock, Calendar, Sparkles } from 'lucide-react';
import MediaActionButtons from './MediaActionButtons';
import ExportButtons from './ExportButtons';
import { exportToExcel, exportToPdf } from '@/utils/exportData';

/**
 * Komponen Tab Jurnal Arsip dengan tata letak poster potrait (2:3).
 *
 * @param {Object} props
 * @param {Array<Object>} props.archives - Daftar entri dengan status 'completed' atau 'dropped'
 * @param {Function} [props.onUpdateStatus] - Handler untuk memindahkan status media (Lacak / Selesai)
 * @param {Function} [props.onOpenWrapped] - Handler opsional untuk membuka modal NowPlaying Wrapped
 * @param {Function} [props.showToast] - Handler toast notifikasi
 */
export default function ArchiveJournal({
  archives = [],
  onUpdateStatus,
  onOpenWrapped,
  showToast,
}) {
  const calculateDays = (start, end) => {
    if (!start || !end) return '-';
    const d1 = new Date(start);
    const d2 = new Date(end);
    const diff = Math.abs(d2 - d1);
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return `${days === 0 ? 1 : days} hari`;
  };

  const buildHistoryExportRows = () =>
    archives.map((item, idx) => ({
      no: idx + 1,
      title: item.title || '-',
      type: (item.type || '-').toUpperCase(),
      status: item.status === 'completed' ? 'Selesai' : 'Dihentikan',
      rating: item.rating ? `${item.rating}/5` : '-',
      duration: calculateDays(item.start_date, item.end_date),
      hours: Number((item.time_invested || 0).toFixed(2)),
      review: item.review_text || '-',
    }));

  const handleExportHistoryExcel = () => {
    const columns = [
      { key: 'no', label: 'No', minWidth: 6 },
      { key: 'title', label: 'Judul', maxWidth: 40 },
      { key: 'type', label: 'Tipe', minWidth: 10 },
      { key: 'status', label: 'Status', minWidth: 12 },
      { key: 'rating', label: 'Rating', minWidth: 10 },
      { key: 'duration', label: 'Durasi', minWidth: 12 },
      { key: 'hours', label: 'Investasi (Jam)', minWidth: 16 },
      { key: 'review', label: 'Ulasan', maxWidth: 45 },
    ];
    exportToExcel('nowplaying-history-journal', [
      { name: 'History Journal', columns, rows: buildHistoryExportRows() },
    ]);
    if (showToast) showToast('Riwayat History Journal berhasil diekspor ke Excel!', 'success');
  };

  const handleExportHistoryPdf = () => {
    const completedCount = archives.filter((a) => a.status === 'completed').length;
    const totalHours = archives.reduce((sum, a) => sum + Number(a.time_invested || 0), 0);
    exportToPdf('nowplaying-history-journal', {
      title: 'Laporan History Journal',
      subtitle: 'Rekam jejak media selesai, rating, investasi waktu, dan ulasan',
      summary: [
        { label: 'Total Arsip', value: archives.length },
        { label: 'Selesai', value: completedCount },
        { label: 'Total Jam', value: `${totalHours.toFixed(1)} jam` },
      ],
      columns: [
        { key: 'no', label: 'No', weight: 0.4 },
        { key: 'title', label: 'Judul', weight: 2.5 },
        { key: 'type', label: 'Tipe', weight: 0.8 },
        { key: 'status', label: 'Status', weight: 0.9 },
        { key: 'rating', label: 'Rating', weight: 0.7 },
        { key: 'hours', label: 'Jam', weight: 0.7 },
        { key: 'review', label: 'Ulasan', weight: 2.6 },
      ],
      rows: buildHistoryExportRows(),
    });
    if (showToast) showToast('Riwayat History Journal berhasil diekspor ke PDF!', 'success');
  };

  return (
    <div className="w-full animate-fade-in">
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4 border-b border-gray-800 pb-6">
        <div className="flex items-center gap-3">
          <div className="bg-fuchsia-500/20 p-2.5 rounded-xl border border-fuchsia-500/30 shadow-[0_0_15px_rgba(217,70,239,0.2)]">
            <Archive className="w-6 h-6 text-fuchsia-400" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">History Journal</h2>
            <p className="text-slate-400 text-sm">Arsip ulasan dan rekam jejak hiburanmu</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 w-full md:w-auto">
          <span className="px-4 py-1.5 bg-gray-900/80 border border-gray-700 rounded-full text-xs font-bold text-slate-300 shadow-inner">
            {archives.length} Koleksi
          </span>
          <ExportButtons
            label="Ekspor History Journal"
            disabled={archives.length === 0}
            onExportExcel={handleExportHistoryExcel}
            onExportPdf={handleExportHistoryPdf}
          />
          {onOpenWrapped && (
            <button
              type="button"
              onClick={onOpenWrapped}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-bold text-white bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 shadow-[0_0_15px_rgba(192,38,211,0.4)] hover:shadow-[0_0_25px_rgba(192,38,211,0.6)] transition-all duration-300 transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              <span>Lihat NowPlaying Wrapped Anda!</span>
            </button>
          )}
        </div>
      </div>

      {archives.length === 0 ? (
        <div className="bg-slate-900/30 border border-slate-800 border-dashed rounded-2xl p-12 text-center flex flex-col items-center">
          <Archive className="w-14 h-14 text-slate-600 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Belum Ada Riwayat Arsip</h3>
          <p className="text-sm text-slate-400 max-w-md">
            Media yang telah kamu selesaikan atau hentikan akan tersimpan rapi sebagai koleksi poster di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
          {archives.map((item) => {
            const coverSrc = item.cover_url || item.coverUrl;
            const isCompleted = item.status === 'completed';

            return (
              <article key={item.id} className="group flex flex-col">
                {/* Bingkai Poster Potrait 2:3 */}
                <Link
                  href={`/media/${item.id}`}
                  className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 group-hover:border-purple-500/45 shadow-lg transition-all duration-300 block"
                >
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 text-slate-600 text-xs font-bold uppercase">
                      {item.type || 'Media'}
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/35" />

                  {/* Kiri Atas: Tipe Media */}
                  <div className="absolute top-2.5 left-2.5 z-10">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                      {item.type}
                    </span>
                  </div>

                  {/* Kanan Atas: Status */}
                  <div className="absolute top-2.5 right-2.5 z-10">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider backdrop-blur-md border flex items-center gap-1 ${
                        isCompleted
                          ? 'bg-emerald-950/85 text-emerald-300 border-emerald-500/40'
                          : 'bg-rose-950/85 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isCompleted ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      {item.status}
                    </span>
                  </div>

                  {/* Baris Bawah Poster: Rating & Jam Investasi */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 text-amber-400 border border-white/10 backdrop-blur-md">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span>{item.rating ? `${item.rating}/5` : '-'}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 text-slate-200 border border-white/10 backdrop-blur-md">
                      <Clock className="w-3 h-3 text-indigo-400" />
                      <span>{(item.time_invested || 0).toFixed(1)}j</span>
                    </span>
                  </div>
                </Link>

                {/* Judul & Baris Statistik Ringkas di Bawah Poster */}
                <div className="pt-2.5 px-0.5 flex-1 flex flex-col">
                  <Link href={`/media/${item.id}`}>
                    <h3
                      className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors line-clamp-1 mb-2"
                      title={item.title}
                    >
                      {item.title}
                    </h3>
                  </Link>

                  <div className="space-y-1.5 text-[11px] border-t border-slate-800/80 pt-2">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500" /> Durasi
                      </span>
                      <span className="font-semibold text-slate-300">
                        {calculateDays(item.start_date, item.end_date)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" /> Investasi
                      </span>
                      <span className="font-semibold text-indigo-400">
                        {(item.time_invested || 0).toFixed(2)} jam
                      </span>
                    </div>
                  </div>

                  {item.review_text && (
                    <p className="mt-2 pt-2 border-t border-slate-800/60 text-[11px] text-slate-400 italic line-clamp-2 leading-relaxed">
                      &ldquo;{item.review_text}&rdquo;
                    </p>
                  )}

                  <div className="mt-auto pt-2.5">
                    <MediaActionButtons
                      isTracked={false}
                      isCompleted={isCompleted}
                      completeDisabled={isCompleted}
                      trackTitle="Lacak kembali di Active Tracker"
                      completeTitle={isCompleted ? 'Sudah selesai' : 'Tandai selesai'}
                      onTrack={() => onUpdateStatus && onUpdateStatus(item.id, 'playing')}
                      onComplete={() =>
                        !isCompleted && onUpdateStatus && onUpdateStatus(item.id, 'completed')
                      }
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
