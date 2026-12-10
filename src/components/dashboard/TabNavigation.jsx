'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Activity, Archive, Search, Sparkles, Clapperboard, Layers } from 'lucide-react';
import { DEFAULT_FRANCHISE_SLUG } from '@/data/franchises';

const NAV_TABS = [
  {
    href: '/dashboard',
    label: 'Active Tracker',
    icon: Compass,
    isActive: (pathname) => pathname === '/dashboard',
  },
  {
    href: '/dashboard/history',
    label: 'History Journal',
    icon: Archive,
    isActive: (pathname) => pathname === '/dashboard/history',
  },
  {
    href: '/dashboard/discovery',
    label: 'Discovery',
    icon: Search,
    isActive: (pathname) => pathname === '/dashboard/discovery',
  },
  {
    href: `/dashboard/franchise/${DEFAULT_FRANCHISE_SLUG}`,
    label: 'Franchise',
    icon: Clapperboard,
    isActive: (pathname) => Boolean(pathname?.startsWith('/dashboard/franchise')),
  },
  {
    href: '/dashboard/analytics',
    label: 'Lifestyle Analytics',
    icon: Activity,
    isActive: (pathname) => pathname === '/dashboard/analytics',
  },
];

export default function TabNavigation({ onOpenWrapped }) {
  const pathname = usePathname();

  return (
    <aside className="w-full lg:w-64 lg:shrink-0 lg:border-r lg:border-border-subtle lg:bg-sidebar lg:sticky lg:top-0 lg:h-screen flex flex-col justify-between z-20">
      <div className="flex flex-col">
        {/* Desktop Brand Header inside Sidebar */}
        <div className="hidden lg:flex items-center gap-3 px-6 h-18 border-b border-border-subtle">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-accent text-ink flex items-center justify-center shadow-sm group-hover:bg-accent-hover transition-colors">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-text block leading-none">
                NowPlaying
              </span>
              <span className="text-[11px] text-muted font-medium block mt-1">
                Media &amp; Literacy
              </span>
            </div>
          </Link>
        </div>

        {/* Single Responsive Navigation (Horizontal on Mobile, Vertical Sidebar on Desktop) */}
        <nav
          aria-label="Navigasi Dashboard"
          className="px-4 pt-4 pb-2 lg:px-3.5 lg:py-5 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible hide-scrollbar border-b border-border-subtle lg:border-b-0 bg-sidebar/80 lg:bg-transparent"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.isActive(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-accent/15 text-accent border border-accent/35'
                    : 'text-text-soft hover:text-text hover:bg-surface-hover border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-accent' : 'text-muted/85'}`} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Desktop Wrapped Spotlight Card */}
      <div className="hidden lg:block p-4 border-t border-border-subtle">
        <button
          type="button"
          onClick={onOpenWrapped}
          className="w-full text-left p-4 rounded-2xl bg-surface hover:bg-elevated border border-border-subtle hover:border-accent/45 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-2 text-accent text-xs font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Kilas Balik 2026</span>
          </div>
          <p className="font-display text-sm font-bold text-text group-hover:text-accent transition-colors">
            NowPlaying Wrapped
          </p>
          <p className="text-[11px] text-muted mt-0.5 leading-snug">
            Lihat ringkasan genre, volume literasi, dan apresiasi tahunmu.
          </p>
        </button>
      </div>
    </aside>
  );
}
