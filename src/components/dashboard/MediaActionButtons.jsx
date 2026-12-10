'use client';

import { Compass, CheckCircle2 } from 'lucide-react';

/**
 * Pasangan tombol konsisten ("Lacak" dan "Selesai") untuk seluruh kartu media
 * di tab Active Tracker, History Journal, Discovery, dan Franchise Tracker.
 */
export default function MediaActionButtons({
  isTracked = false,
  isCompleted = false,
  trackDisabled = false,
  completeDisabled = false,
  isTrackingLoading = false,
  isCompletingLoading = false,
  onTrack,
  onComplete,
  trackTitle = 'Lacak media ini',
  completeTitle = 'Tandai selesai',
}) {
  const isTrackBtnDisabled = trackDisabled || isTrackingLoading || isCompletingLoading;
  const isCompleteBtnDisabled = completeDisabled || isTrackingLoading || isCompletingLoading;

  return (
    <div className="grid grid-cols-2 gap-1.5 w-full">
      <button
        type="button"
        onClick={onTrack}
        disabled={isTrackBtnDisabled}
        title={trackTitle}
        aria-pressed={isTracked}
        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all duration-200 flex items-center justify-center gap-1 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8A849] ${
          isTracked
            ? 'bg-[#E8A849] text-[#141210] border-[#E8A849] shadow-sm'
            : 'bg-[#E8A849]/15 hover:bg-[#E8A849] text-[#E8A849] hover:text-[#141210] border-[#E8A849]/35'
        } ${isTrackBtnDisabled ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
      >
        {isTrackingLoading ? (
          <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : (
          <Compass className="w-3 h-3 shrink-0" />
        )}
        <span>Lacak</span>
      </button>

      <button
        type="button"
        onClick={onComplete}
        disabled={isCompleteBtnDisabled}
        title={completeTitle}
        aria-pressed={isCompleted}
        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all duration-200 flex items-center justify-center gap-1 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
          isCompleted
            ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
            : 'bg-emerald-500/15 hover:bg-emerald-600 text-emerald-300 hover:text-white border-emerald-500/35'
        } ${isCompleteBtnDisabled ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
      >
        {isCompletingLoading ? (
          <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : (
          <CheckCircle2 className="w-3 h-3 shrink-0" />
        )}
        <span>Selesai</span>
      </button>
    </div>
  );
}
