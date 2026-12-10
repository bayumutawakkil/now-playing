'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import FranchiseTrackerTab from '@/components/dashboard/FranchiseTrackerTab';
import { useDashboard } from '@/contexts/DashboardContext';
import { createClient } from '@/utils/supabase/client';
import {
  DEFAULT_FRANCHISE_SLUG,
  FRANCHISE_CONFIGS,
  getStaticFranchiseConfig,
} from '@/data/franchises';
import { getTmdbPosterUrl } from '@/utils/franchise';

const SLUG_REGEX = /^[a-z0-9-]+$/;

export default function FranchiseSlugPage() {
  const params = useParams();
  const rawSlug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const normalizedSlug = typeof rawSlug === 'string' ? rawSlug.trim().toLowerCase() : '';
  const isValidSlug = SLUG_REGEX.test(normalizedSlug);

  const supabase = useMemo(() => createClient(), []);
  const {
    items,
    handleAddDiscoveryItem,
    handleUpdateStatus,
    showToast,
    loading: dashboardLoading,
  } = useDashboard();

  const [catalogState, setCatalogState] = useState({
    loadedSlug: null,
    franchise: null,
    availableFranchises: [],
    entries: [],
    errorMessage: '',
  });

  useEffect(() => {
    if (!isValidSlug) return undefined;
    let isCancelled = false;

    const fetchFranchiseCatalog = async () => {
      const staticConfig = getStaticFranchiseConfig(normalizedSlug);
      const staticList = FRANCHISE_CONFIGS.map((cfg) => ({
        slug: cfg.slug,
        name: cfg.name,
      }));

      try {
        const { data: franchisesData, error: franchisesError } = await supabase
          .from('franchises')
          .select('id, slug, name, tmdb_company_id')
          .order('name', { ascending: true });

        if (franchisesError) {
          if (!isCancelled) {
            setCatalogState({
              loadedSlug: normalizedSlug,
              franchise: staticConfig ? { slug: staticConfig.slug, name: staticConfig.name } : null,
              availableFranchises: staticList,
              entries: [],
              errorMessage: franchisesError.message || 'Tabel katalog franchise belum tersedia.',
            });
          }
          return;
        }

        const dbFranchises = Array.isArray(franchisesData) ? franchisesData : [];
        const mergedMap = new Map();
        for (const item of staticList) {
          mergedMap.set(item.slug, item);
        }
        for (const row of dbFranchises) {
          if (row?.slug) {
            mergedMap.set(row.slug, { slug: row.slug, name: row.name || row.slug });
          }
        }

        const matchedFranchiseRow =
          dbFranchises.find((row) => row.slug === normalizedSlug) || null;

        let entriesData = [];
        let entriesErrorMsg = '';

        if (matchedFranchiseRow?.id) {
          const { data: rows, error: entriesError } = await supabase
            .from('franchise_entries')
            .select(
              'id, franchise_id, tmdb_id, media_type, title, group_name, sort_order, release_date, poster_path, synced_at'
            )
            .eq('franchise_id', matchedFranchiseRow.id)
            .order('sort_order', { ascending: true })
            .order('release_date', { ascending: true });

          if (entriesError) {
            entriesErrorMsg = entriesError.message || 'Gagal memuat entri katalog franchise.';
          } else if (Array.isArray(rows)) {
            entriesData = rows;
          }
        }

        if (!isCancelled) {
          setCatalogState({
            loadedSlug: normalizedSlug,
            franchise:
              matchedFranchiseRow ||
              (staticConfig ? { slug: staticConfig.slug, name: staticConfig.name } : null),
            availableFranchises: Array.from(mergedMap.values()),
            entries: entriesData,
            errorMessage: entriesErrorMsg,
          });
        }
      } catch (err) {
        if (!isCancelled) {
          setCatalogState({
            loadedSlug: normalizedSlug,
            franchise: staticConfig ? { slug: staticConfig.slug, name: staticConfig.name } : null,
            availableFranchises: staticList,
            entries: [],
            errorMessage: err?.message || 'Terjadi kesalahan saat memuat katalog franchise.',
          });
        }
      }
    };

    fetchFranchiseCatalog();
    return () => {
      isCancelled = true;
    };
  }, [isValidSlug, normalizedSlug, supabase]);

  const staticConfig = useMemo(
    () => getStaticFranchiseConfig(normalizedSlug),
    [normalizedSlug]
  );

  const preferredGroupOrder = useMemo(() => {
    if (!staticConfig) return [];
    const groupNames = Array.isArray(staticConfig.groups)
      ? staticConfig.groups.map((g) => g.name)
      : [];
    if (staticConfig.fallback_group) {
      groupNames.push(staticConfig.fallback_group);
    }
    return groupNames;
  }, [staticConfig]);

  const isCatalogLoading = isValidSlug && catalogState.loadedSlug !== normalizedSlug;

  if (dashboardLoading || isCatalogLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!isValidSlug || !catalogState.franchise) {
    return (
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-10 text-center flex flex-col items-center">
        <AlertCircle className="w-12 h-12 text-slate-500 mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Franchise Tidak Ditemukan</h2>
        <p className="text-sm text-slate-400 max-w-md mb-6">
          Franchise yang Anda cari belum terdaftar di konfigurasi maupun katalog database.
        </p>
        <Link
          href={`/dashboard/franchise/${DEFAULT_FRANCHISE_SLUG}`}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold transition-colors"
        >
          Buka Katalog Marvel
        </Link>
      </div>
    );
  }

  const buildEntryPayload = (entry, targetStatus) => {
    const posterUrl = getTmdbPosterUrl(entry.poster_path, entry.title);
    return {
      id: String(entry.tmdb_id),
      external_id: String(entry.tmdb_id),
      title: entry.title,
      type: entry.media_type,
      status: targetStatus,
      coverUrl: posterUrl,
      cover_url: posterUrl,
    };
  };

  const handleTrackFranchiseEntry = async (entry) => {
    if (entry.matchedItem?.id && !String(entry.matchedItem.id).startsWith('local-')) {
      return handleUpdateStatus(entry.matchedItem.id, 'playing');
    }
    return handleAddDiscoveryItem(buildEntryPayload(entry, 'backlog'), {
      initialStatus: 'backlog',
      redirectTo: null,
    });
  };

  const handleCompleteFranchiseEntry = async (entry) => {
    if (entry.matchedItem?.id && !String(entry.matchedItem.id).startsWith('local-')) {
      return handleUpdateStatus(entry.matchedItem.id, 'completed');
    }
    return handleAddDiscoveryItem(buildEntryPayload(entry, 'completed'), {
      initialStatus: 'completed',
      redirectTo: null,
    });
  };

  return (
    <FranchiseTrackerTab
      slug={normalizedSlug}
      franchiseName={catalogState.franchise.name}
      availableFranchises={catalogState.availableFranchises}
      entries={catalogState.entries}
      preferredGroupOrder={preferredGroupOrder}
      mediaItems={items}
      errorMessage={catalogState.errorMessage}
      onTrackEntry={handleTrackFranchiseEntry}
      onCompleteEntry={handleCompleteFranchiseEntry}
      showToast={showToast}
    />
  );
}
