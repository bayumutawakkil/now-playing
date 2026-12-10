'use client';

import { useRouter } from 'next/navigation';
import { Layers, Sparkles, LogOut, Info } from 'lucide-react';

export default function DashboardHeader({ user, onLogout, onOpenWrapped }) {
  const router = useRouter();
  const displayName = user?.user_metadata?.full_name || 'User';
  const initial = displayName.charAt(0).toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header className="relative z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md sticky top-0">
      <div className="px-4 sm:px-6 lg:px-8 h-16 lg:h-18 flex justify-between items-center gap-4">
        {/* Mobile Brand (Desktop brand lives in Sidebar) */}
        <div
          className="flex lg:hidden items-center gap-2.5 group cursor-pointer"
          onClick={() => router.push('/')}
        >
          <div className="bg-accent text-ink p-2 rounded-xl">
            <Layers className="w-4 h-4" />
          </div>
          <h1 className="font-display text-lg font-bold text-text">NowPlaying</h1>
        </div>

        {/* Desktop Quiet Workspace Context */}
        <div className="hidden lg:block">
          <p className="text-xs text-muted">
            Ruang kerja personal ·{' '}
            <span className="text-text-secondary font-medium">Fokus pada apa yang sedang kamu nikmati</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Mobile Wrapped trigger */}
          <button
            type="button"
            onClick={onOpenWrapped}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs text-ink bg-accent hover:bg-accent-hover transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Wrapped</span>
          </button>

          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 bg-surface hover:bg-elevated rounded-full border border-border-subtle transition-colors text-left cursor-pointer"
            title="Profil Pengguna"
          >
            <div className="w-7 h-7 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-accent text-xs font-bold">
              {initial}
            </div>
            <div className="hidden sm:block text-xs">
              <p className="font-semibold text-text leading-tight">{displayName}</p>
              <p className="text-[11px] text-muted">Profil</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => router.push('/about')}
            className="p-2 text-muted hover:text-text hover:bg-surface-hover rounded-xl border border-transparent hover:border-border-subtle transition-colors cursor-pointer"
            title="Tentang Proyek"
            aria-label="Tentang Proyek"
          >
            <Info className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="p-2 text-muted hover:text-danger hover:bg-danger/10 rounded-xl border border-transparent hover:border-danger/20 transition-colors cursor-pointer"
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
