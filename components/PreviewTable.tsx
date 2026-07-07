'use client';

import React from 'react';
import { Eye, ArrowRight, FileSpreadsheet, Layers, Compass, HelpCircle, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';

interface PreviewTableProps {
  headers: string[];
  rows: Record<string, any>[];
  fileName: string;
  onConfirm: () => void;
  onCancel: () => void;
  isProcessing: boolean;
}

export default function PreviewTable({
  headers,
  rows,
  fileName,
  onConfirm,
  onCancel,
  isProcessing,
}: PreviewTableProps) {
  // Only preview first 8 rows to keep DOM clean, snappy, and responsive
  const previewLimit = 8;
  const previewRows = rows.slice(0, previewLimit);
  const remainingCount = Math.max(0, rows.length - previewLimit);

  // Heuristic mapping plan to show the user how our AI expects to map this data
  const getMappedTarget = (header: string): { field: string; desc: string } | null => {
    const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (h.includes('name') || h === 'person') {
      return { field: 'name', desc: 'Full Name of Lead' };
    }
    if (h.includes('email') || h.includes('mail')) {
      return { field: 'email', desc: 'Normalized Primary Email' };
    }
    if (h.includes('phone') || h.includes('mobile') || h.includes('tel') || h.includes('cell') || h.includes('contact')) {
      return { field: 'mobile_without_country_code', desc: 'Cleaned Mobile Number' };
    }
    if (h.includes('status') || h.includes('stage')) {
      return { field: 'crm_status', desc: 'CRM Enum (Lead/Customer...)' };
    }
    if (h.includes('source') || h.includes('medium') || h.includes('campaign')) {
      return { field: 'data_source', desc: 'Marketing Source Enum' };
    }
    if (h.includes('date') || h.includes('time') || h.includes('created')) {
      return { field: 'created_at', desc: 'ISO Date Timestamp' };
    }
    return null;
  };

  // Check if we have critical columns present (name, plus at least one contact channel)
  const hasName = headers.some(h => /name|person/i.test(h));
  const hasEmail = headers.some(h => /email|mail/i.test(h));
  const hasPhone = headers.some(h => /phone|mobile|tel|cell|contact/i.test(h));
  const isHealthy = hasName && (hasEmail || hasPhone);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.4 }}
      className="w-full grid grid-cols-1 lg:grid-cols-3 gap-6"
    >
      {/* Left 2 Columns: Table Preview */}
      <div className="lg:col-span-2 space-y-6">
        {/* Header Summary Card */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white/60 dark:bg-slate-900/65 backdrop-blur-md gap-4 shadow-sm">
          <div className="flex items-center space-x-4">
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-violet-500/10 to-indigo-500/10 text-violet-600 dark:text-violet-400">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 truncate max-w-[200px] sm:max-w-md">
                {fileName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{rows.length} rows</span>
                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                <span>{headers.length} columns detected</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 dark:border-slate-800/80">
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className="px-4 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800/40 hover:bg-slate-200 dark:hover:bg-slate-800/80 rounded-xl transition-all duration-200"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isProcessing}
              className="relative flex items-center justify-center space-x-2 px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-md shadow-indigo-500/10 active:scale-97 rounded-xl transition-all duration-200 group"
            >
              <span>Map with Gemini AI</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform duration-200" />
            </button>
          </div>
        </div>

        {/* Scrollable Table Card */}
        <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200/85 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase flex items-center gap-1.5 font-sans">
              <Eye className="h-4 w-4 text-violet-500" /> Raw CSV Raw Data Grid
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/10">
              Preview Mode
            </span>
          </div>

          <div className="overflow-x-auto max-h-[380px] scrollbar-thin">
            <table className="w-full text-left border-collapse min-w-max">
              <thead>
                <tr className="border-b border-slate-200/85 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-950/20 sticky top-0 backdrop-blur-md">
                  <th className="px-5 py-3 text-xs font-bold text-slate-400 uppercase select-none w-14">#</th>
                  {headers.map((header) => (
                    <th
                      key={header}
                      className="px-5 py-3 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider font-mono select-none"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/40">
                {previewRows.map((row, index) => (
                  <tr
                    key={index}
                    className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 transition-colors duration-150"
                  >
                    <td className="px-5 py-3 text-xs font-semibold text-slate-400 font-mono">{index + 1}</td>
                    {headers.map((header) => {
                      const val = row[header];
                      const isEmpty = val === undefined || val === null || val === '';
                      return (
                        <td
                          key={header}
                          className={`px-5 py-3 text-sm max-w-xs truncate ${
                            isEmpty 
                              ? 'text-slate-300 dark:text-slate-700 italic text-xs' 
                              : 'text-slate-700 dark:text-slate-300 font-medium'
                          }`}
                        >
                          {isEmpty ? 'empty' : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {remainingCount > 0 && (
            <div className="p-4 border-t border-slate-200/85 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/10 text-center">
              <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5 font-medium">
                <Layers className="h-4 w-4 text-slate-300 dark:text-slate-600" />
                Showing first {previewLimit} rows. Remaining {remainingCount} records will be parsed by the API.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: AI Mapping Blueprint & Warnings */}
      <div className="space-y-6">
        {/* Mapping Blueprint Panel */}
        <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white/60 dark:bg-slate-900/65 backdrop-blur-md p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100 dark:border-slate-850">
            <Compass className="h-5 w-5 text-violet-500" />
            <div>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">
                AI Mapping Blueprint
              </h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                Estimated routing plan to CRM schema
              </p>
            </div>
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {headers.map((header) => {
              const mapping = getMappedTarget(header);
              return (
                <div 
                  key={header}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 dark:bg-slate-950/20 border border-slate-100/50 dark:border-slate-900/30 text-xs transition-colors hover:bg-slate-100/50 dark:hover:bg-slate-900/10"
                >
                  <span className="font-mono text-slate-500 dark:text-slate-400 font-bold truncate max-w-[100px] mr-2">
                    {header}
                  </span>
                  
                  {mapping ? (
                    <div className="flex items-center space-x-1.5 text-right shrink-0">
                      <ArrowRight className="h-3 w-3 text-slate-300 dark:text-slate-700" />
                      <div>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-violet-50 dark:bg-violet-950/40 text-[10px] font-extrabold text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-900/40">
                          {mapping.field}
                        </span>
                        <span className="block text-[8px] text-slate-400 dark:text-slate-500 mt-0.5">
                          {mapping.desc}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1 text-right shrink-0">
                      <ArrowRight className="h-3 w-3 text-slate-300 dark:text-slate-700" />
                      <div>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                          crm_note
                        </span>
                        <span className="block text-[8px] text-slate-400 dark:text-slate-500 mt-0.5">
                          Appended to contact note
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Quality Check Card */}
        <div className={`rounded-2xl border p-5 shadow-sm space-y-3.5 backdrop-blur-md ${
          isHealthy
            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-500/5 dark:bg-emerald-950/10'
            : 'border-amber-200 dark:border-amber-900 bg-amber-500/5 dark:bg-amber-950/10'
        }`}>
          <div className="flex items-start space-x-3">
            <AlertCircle className={`h-5 w-5 shrink-0 mt-0.5 ${
              isHealthy ? 'text-emerald-500' : 'text-amber-500'
            }`} />
            <div>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                Data Quality Health Check
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal mt-1">
                {isHealthy
                  ? 'Healthy column structure. Name and contact identifier columns were successfully detected.'
                  : 'Missing critical identifier columns. Some rows may be skipped if they lack name or contact channels.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10px] font-semibold">
            <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
              hasName 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' 
                : 'bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-400'
            }`}>
              <span>Name Fields</span>
              <span>{hasName ? 'OK' : 'MISSING'}</span>
            </div>

            <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
              hasEmail || hasPhone 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' 
                : 'bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-400'
            }`}>
              <span>Contact Fields</span>
              <span>{hasEmail || hasPhone ? 'OK' : 'MISSING'}</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
