'use client';

import { FileSpreadsheet, FileText } from 'lucide-react';

/**
 * Tombol ekspor seragam (Excel .xlsx & PDF .pdf) untuk tab-tab data di dashboard.
 */
export default function ExportButtons({
  onExportExcel,
  onExportPdf,
  disabled = false,
  label = 'Ekspor',
}) {
  return (
    <div
      className="inline-flex items-center gap-1.5"
      role="group"
      aria-label={`${label} ke Excel atau PDF`}
    >
      <button
        type="button"
        onClick={onExportExcel}
        disabled={disabled}
        title="Ekspor ke Excel (.xlsx)"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900/80 border border-slate-700/80 text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-500/50 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
        <span>Excel</span>
      </button>

      <button
        type="button"
        onClick={onExportPdf}
        disabled={disabled}
        title="Ekspor ke PDF (.pdf)"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900/80 border border-slate-700/80 text-indigo-300 hover:bg-indigo-500/15 hover:border-indigo-500/50 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
      >
        <FileText className="w-3.5 h-3.5 shrink-0" />
        <span>PDF</span>
      </button>
    </div>
  );
}
