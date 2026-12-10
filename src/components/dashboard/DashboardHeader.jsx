'use client';

import { useRouter } from 'next/navigation';
import { Layers, Sparkles, LogOut, Info } from 'lucide-react';

export default function DashboardHeader({ user, onLogout, onOpenWrapped }) {
  const router = useRouter();
  const displayName = user?.user_metadata?.full_name || 'User';
  const initial = displayName.charAt(0).toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header className="relative z-30 border-b border-[#2E2924] bg-[#0E0D0C]/90 backdrop-blur-md sticky top-0">
      <div className="px-4 sm:px-6 lg:px-8 h-16 lg:h-18 flex justify-between items-center gap-4">
        {/* Mobile Brand (Desktop brand lives in Sidebar) */}
        <div
          className="flex lg:hidden items-center gap-2.5 group cursor-pointer"
          onClick={() => router.push('/')}
        >
          <div className="bg-[#E8A849] text-[#141210] p-2 rounded-xl">
            <Layers className="w-4 h-4" />
          </div>
          <h1 className="font-display text-lg font-bold text-[#F5F1EA]">NowPlaying</h1>
        </div>

        {/* Desktop Quiet Workspace Context */}
        <div className="hidden lg:block">
          <p className="text-xs text-[#9E9589]">
            Ruang kerja personal ·{' '}
            <span className="text-[#D8D1C7] font-medium">Fokus pada apa yang sedang kamu nikmati</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Mobile Wrapped trigger */}
          <button
            type="button"
            onClick={onOpenWrapped}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs text-[#141210] bg-[#E8A849] hover:bg-[#F0B65B] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Wrapped</span>
          </button>

          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 bg-[#171513] hover:bg-[#211E1B] rounded-full border border-[#2E2924] transition-colors text-left cursor-pointer"
            title="Profil Pengguna"
          >
            <div className="w-7 h-7 rounded-full bg-[#E8A849]/20 border border-[#E8A849]/40 flex items-center justify-center text-[#E8A849] text-xs font-bold">
              {initial}
            </div>
            <div className="hidden sm:block text-xs">
              <p className="font-semibold text-[#F5F1EA] leading-tight">{displayName}</p>
              <p className="text-[11px] text-[#9E9589]">Profil</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => router.push('/about')}
            className="p-2 text-[#9E9589] hover:text-[#F5F1EA] hover:bg-[#1D1A17] rounded-xl border border-transparent hover:border-[#2E2924] transition-colors cursor-pointer"
            title="Tentang Proyek"
            aria-label="Tentang Proyek"
          >
            <Info className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="p-2 text-[#9E9589] hover:text-rose-400 hover:bg-rose-500/10 rounded-xl border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
            title="Keluar"
            aria-label="Keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
