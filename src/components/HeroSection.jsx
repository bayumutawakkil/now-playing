'use client';

import Link from 'next/link';
import {
  Layers,
  BookOpen,
  Gamepad2,
  Film,
  Clock,
  CheckCircle2,
  Flame,
  ArrowUpRight,
} from 'lucide-react';

const PREVIEW_SHELF = [
  {
    title: 'Elden Ring: Shadow of the Erdtree',
    category: 'Game',
    meta: '24 jam tercatat · Sesi aktif',
    progress: 72,
    accent: 'bg-[#E8A849]',
    icon: Gamepad2,
    status: 'Sedang dimainkan',
  },
  {
    title: 'Atomic Habits',
    category: 'Buku',
    meta: '180 / 320 halaman',
    progress: 56,
    accent: 'bg-[#5BB98C]',
    icon: BookOpen,
    status: 'Target literasi',
  },
  {
    title: 'Dune: Part Two',
    category: 'Film',
    meta: 'Selesai · Rating 5/5',
    progress: 100,
    accent: 'bg-[#D9825B]',
    icon: Film,
    status: 'Tamat',
  },
];

export default function HeroSection() {
  return (
    <div className="min-h-screen bg-[#0E0D0C] text-[#F5F1EA] flex flex-col">
      {/* Top Navigation */}
      <header className="w-full border-b border-[#2E2924]/80 bg-[#0E0D0C]/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-[#E8A849] text-[#141210] flex items-center justify-center shadow-sm">
              <Layers className="w-5 h-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-[#F5F1EA]">
              NowPlaying
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-4 text-sm">
            <Link
              href="/about"
              className="hidden sm:inline-flex px-3 py-2 text-[#9E9589] hover:text-[#F5F1EA] transition-colors font-medium"
            >
              Tentang
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl text-[#D8D1C7] hover:text-[#F5F1EA] hover:bg-[#1C1916] transition-colors font-semibold"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-[#E8A849] hover:bg-[#F0B65B] text-[#141210] font-bold transition-colors"
            >
              Mulai Gratis
            </Link>
          </nav>
        </div>
      </header>

      {/* Editorial Split Hero */}
      <main className="flex-1 flex items-center">
        <section className="w-full max-w-7xl mx-auto px-6 lg:px-10 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            {/* Left Column: Editorial Headline & Actions */}
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#171513] border border-[#2E2924] text-xs font-semibold text-[#D8D1C7]">
                <span className="w-2 h-2 rounded-full bg-[#E8A849]" />
                Jurnal Hiburan, Literasi, dan Keseimbangan Waktu
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.6rem] font-bold leading-[1.08] tracking-tight text-[#F5F1EA]">
                Nikmati apa yang sedang kamu mainkan, baca, dan tonton hari ini.
              </h1>

              <p className="text-base sm:text-lg text-[#A89F93] leading-relaxed max-w-xl">
                NowPlaying merapikan rak game, film, anime, komik, dan bukumu dalam satu ruang
                tenang. Catat durasi sesi, pantau progres waralaba, dan jaga ritme hiburan tanpa
                terbebani tumpukan backlog.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold text-[#141210] bg-[#E8A849] hover:bg-[#F0B65B] transition-colors shadow-lg shadow-[#E8A849]/15"
                >
                  Daftar Sekarang
                  <ArrowUpRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-[#F5F1EA] bg-[#171513] hover:bg-[#211E1B] border border-[#2E2924] transition-colors"
                >
                  Masuk ke Akun
                </Link>
              </div>

              {/* Quiet Key Capabilities */}
              <div className="pt-6 border-t border-[#2E2924] grid grid-cols-3 gap-6 max-w-lg">
                <div>
                  <p className="font-display text-2xl font-bold text-[#F5F1EA]">6+</p>
                  <p className="text-xs text-[#9E9589] mt-1">Kategori media &amp; literasi</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#F5F1EA]">1-Klik</p>
                  <p className="text-xs text-[#9E9589] mt-1">Ekspor laporan Excel &amp; PDF</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#F5F1EA]">Realtime</p>
                  <p className="text-xs text-[#9E9589] mt-1">Session timer &amp; analitik</p>
                </div>
              </div>
            </div>

            {/* Right Column: Curated NowPlaying Shelf Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#171513] border border-[#2E2924] p-6 sm:p-7 shadow-2xl">
                <div className="flex items-center justify-between pb-5 mb-5 border-b border-[#2E2924]">
                  <div>
                    <p className="text-xs font-semibold text-[#9E9589]">Rak Aktif Minggu Ini</p>
                    <h2 className="font-display text-xl font-bold text-[#F5F1EA] mt-0.5">
                      Sedang Dinikmati
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#211E1B] border border-[#2E2924] text-xs font-semibold text-[#E8A849]">
                    <Flame className="w-3.5 h-3.5" />
                    Streak 7 Hari
                  </div>
                </div>

                <div className="space-y-3.5">
                  {PREVIEW_SHELF.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="p-4 rounded-2xl bg-[#12100E] border border-[#292520] hover:border-[#3D362F] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#1D1A17] border border-[#2E2924] flex items-center justify-center shrink-0 text-[#E8A849]">
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-[#F5F1EA] truncate">
                                {item.title}
                              </h3>
                              <p className="text-xs text-[#9E9589] mt-0.5">{item.meta}</p>
                            </div>
                          </div>
                          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#1E1B18] text-[#D8D1C7] border border-[#2E2924]">
                            {item.progress === 100 && (
                              <CheckCircle2 className="w-3 h-3 text-[#5BB98C]" />
                            )}
                            {item.status}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#24201C] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.accent}`}
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Mini Daily Balance Footer */}
                <div className="mt-5 pt-5 border-t border-[#2E2924] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#A89F93]">
                    <Clock className="w-4 h-4 text-[#5BB98C]" />
                    <span>
                      Kuota hari ini: <strong className="text-[#F5F1EA]">1j 15m</strong> / 2j
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#5BB98C]">
                    40% Literasi · 60% Hiburan
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
