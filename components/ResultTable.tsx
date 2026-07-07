'use client';

import React, { useState } from 'react';
import { Check, AlertCircle, Search, ChevronRight, ChevronDown, Info, ArrowLeft, ArrowRight, CornerDownRight, Landmark, Building, MapPin, ShieldAlert, BadgeInfo } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { CrmRecord, SkippedRecord } from '../app/types';

interface ResultTableProps {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
}

export default function ResultTable({ imported, skipped }: ResultTableProps) {
  const [activeTab, setActiveTab] = useState<'imported' | 'skipped'>('imported');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedImportedRow, setExpandedImportedRow] = useState<number | null>(null);
  const [expandedSkippedRow, setExpandedSkippedRow] = useState<number | null>(null);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Filter
  const filteredImported = imported.filter((rec) => {
    const query = searchQuery.toLowerCase();
    return (
      rec.name.toLowerCase().includes(query) ||
      (rec.email && rec.email.toLowerCase().includes(query)) ||
      (rec.mobile_without_country_code && rec.mobile_without_country_code.includes(query)) ||
      (rec.company && rec.company.toLowerCase().includes(query)) ||
      (rec.city && rec.city.toLowerCase().includes(query)) ||
      (rec.state && rec.state.toLowerCase().includes(query)) ||
      (rec.country && rec.country.toLowerCase().includes(query)) ||
      (rec.crm_note && rec.crm_note.toLowerCase().includes(query)) ||
      (rec.description && rec.description.toLowerCase().includes(query))
    );
  });

  const filteredSkipped = skipped.filter((rec) => {
    const query = searchQuery.toLowerCase();
    return (
      rec.reason.toLowerCase().includes(query) ||
      Object.values(rec.originalRow).some((val) =>
        String(val).toLowerCase().includes(query)
      )
    );
  });

  const activeRecords = activeTab === 'imported' ? filteredImported : filteredSkipped;
  const totalPages = Math.ceil(activeRecords.length / itemsPerPage) || 1;
  const paginatedRecords = activeRecords.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleTabChange = (tab: 'imported' | 'skipped') => {
    setActiveTab(tab);
    setSearchQuery('');
    setCurrentPage(1);
    setExpandedImportedRow(null);
    setExpandedSkippedRow(null);
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'GOOD_LEAD_FOLLOW_UP':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20';
      case 'DID_NOT_CONNECT':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20';
      case 'BAD_LEAD':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-450 border border-rose-500/20';
      case 'SALE_DONE':
        return 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20';
      default:
        return 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/10 italic';
    }
  };

  const getSourceBadgeClass = (source: string) => {
    switch (source) {
      case 'leads_on_demand':
        return 'bg-indigo-500/10 text-indigo-650 dark:text-indigo-400 border border-indigo-500/15';
      case 'meridian_tower':
        return 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/15';
      case 'eden_park':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450 border border-emerald-500/15';
      case 'varah_swamy':
        return 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border border-fuchsia-500/15';
      case 'sarjapur_plots':
        return 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/15';
      default:
        return 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/10 italic';
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Search and Tabs Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Navigation Tabs */}
        <div className="flex p-1 bg-slate-100 dark:bg-slate-900 border border-card-border rounded-2xl max-w-sm w-full shadow-inner">
          <button
            onClick={() => handleTabChange('imported')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'imported'
                ? 'bg-white dark:bg-slate-800 text-slate-850 dark:text-slate-100 shadow-sm border border-card-border'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-350'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>Imported Contacts</span>
            <span className={`ml-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
              activeTab === 'imported' ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
            }`}>
              {imported.length}
            </span>
          </button>

          <button
            onClick={() => handleTabChange('skipped')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'skipped'
                ? 'bg-white dark:bg-slate-800 text-slate-850 dark:text-slate-100 shadow-sm border border-card-border'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-350'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Skipped Rows</span>
            <span className={`ml-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
              activeTab === 'skipped' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
            }`}>
              {skipped.length}
            </span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={
              activeTab === 'imported'
                ? 'Search by name, email, company...'
                : 'Search skipped rows by reason...'
            }
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 text-xs bg-white/40 dark:bg-slate-900/40 backdrop-blur-md border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 dark:focus:ring-violet-500 text-slate-705 dark:text-slate-200 transition-all shadow-sm"
          />
        </div>
      </div>

      {/* Main Table View */}
      <div className="rounded-2xl border border-card-border bg-card-bg backdrop-blur-md overflow-hidden shadow-md">
        {activeTab === 'imported' ? (
          /* Imported Contacts Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-max">
              <thead>
                <tr className="border-b border-card-border bg-slate-50/50 dark:bg-slate-950/20">
                  <th className="px-5 py-3.5 text-xs font-bold text-slate-450 uppercase select-none w-10"></th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Contact Details</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Country</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Mobile (Cleaned)</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-355 uppercase tracking-wider select-none">CRM Status</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Data Source</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Date Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/40">
                {paginatedRecords.length > 0 ? (
                  (paginatedRecords as CrmRecord[]).map((record, index) => {
                    const globalIndex = (currentPage - 1) * itemsPerPage + index;
                    const isExpanded = expandedImportedRow === globalIndex;
                    return (
                      <React.Fragment key={globalIndex}>
                        <tr
                          onClick={() => setExpandedImportedRow(isExpanded ? null : globalIndex)}
                          className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20 transition-colors duration-150 cursor-pointer"
                        >
                          <td className="px-5 py-4 text-center">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-805 dark:text-slate-100 text-sm">
                                {record.name}
                              </span>
                              <span className="text-xs text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                                {record.email || <span className="italic opacity-40">no email</span>}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-sm font-semibold text-slate-600 dark:text-slate-400">
                            {record.country_code ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                                +{record.country_code}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700 italic text-xs">none</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-sm font-mono text-slate-700 dark:text-slate-300 font-medium">
                            {record.mobile_without_country_code || (
                              <span className="text-slate-300 dark:text-slate-700 italic">none</span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${getStatusBadgeClass(record.crm_status)}`}>
                              {record.crm_status || 'unspecified'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex px-2.5 py-0.5 rounded-lg text-[10px] font-semibold ${getSourceBadgeClass(record.data_source)}`}>
                              {record.data_source || 'blank'}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {new Date(record.created_at).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </td>
                        </tr>
                        {/* Expanded Details Grid containing all 15 mapped fields */}
                        <AnimatePresence>
                          {isExpanded && (
                            <tr className="bg-slate-50/20 dark:bg-slate-900/10">
                              <td colSpan={7} className="p-0">
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="px-14 py-5 border-b border-card-border text-xs flex flex-col gap-4 bg-slate-50/30 dark:bg-slate-950/15"
                                >
                                  <div className="flex items-center space-x-2 border-b border-card-border pb-2">
                                    <CornerDownRight className="h-4.5 w-4.5 text-violet-500 shrink-0" />
                                    <span className="font-bold text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                      CRM Mapping Profile details (15 fields)
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    {/* Column Group 1: General Info */}
                                    <div className="space-y-3.5">
                                      <div className="flex items-center space-x-2">
                                        <Building className="h-4 w-4 text-slate-400" />
                                        <div>
                                          <span className="block text-[9px] text-slate-450 dark:text-slate-500 uppercase font-bold tracking-wider">Company</span>
                                          <span className="font-semibold text-slate-700 dark:text-slate-300 text-xs">{record.company || '—'}</span>
                                        </div>
                                      </div>

                                      <div className="flex items-center space-x-2">
                                        <Landmark className="h-4 w-4 text-slate-400" />
                                        <div>
                                          <span className="block text-[9px] text-slate-450 dark:text-slate-500 uppercase font-bold tracking-wider">Lead Owner</span>
                                          <span className="font-semibold text-slate-700 dark:text-slate-300 text-xs">{record.lead_owner || '—'}</span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Column Group 2: Geography & Time */}
                                    <div className="space-y-3.5">
                                      <div className="flex items-center space-x-2">
                                        <MapPin className="h-4 w-4 text-slate-400" />
                                        <div>
                                          <span className="block text-[9px] text-slate-450 dark:text-slate-500 uppercase font-bold tracking-wider">Location</span>
                                          <span className="font-semibold text-slate-700 dark:text-slate-300 text-xs">
                                            {[record.city, record.state, record.country].filter(Boolean).join(', ') || '—'}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex items-center space-x-2">
                                        <BadgeInfo className="h-4 w-4 text-slate-400" />
                                        <div>
                                          <span className="block text-[9px] text-slate-455 dark:text-slate-500 uppercase font-bold tracking-wider">Possession Time</span>
                                          <span className="font-semibold text-slate-700 dark:text-slate-300 text-xs font-mono">{record.possession_time || '—'}</span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Column Group 3: Description */}
                                    <div className="space-y-3.5">
                                      <div className="flex items-start space-x-2">
                                        <Info className="h-4 w-4 text-slate-400 mt-0.5" />
                                        <div>
                                          <span className="block text-[9px] text-slate-450 dark:text-slate-500 uppercase font-bold tracking-wider">Description</span>
                                          <span className="font-medium text-slate-600 dark:text-slate-300 text-xs">{record.description || '—'}</span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Notes block spanning full width */}
                                  <div className="border-t border-card-border pt-3 mt-1.5">
                                    <span className="block text-[9px] text-slate-450 dark:text-slate-500 uppercase font-bold tracking-wider mb-1.5">CRM Notes</span>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100/50 dark:bg-slate-900/50 p-3 rounded-xl border border-card-border whitespace-pre-line leading-relaxed font-mono">
                                      {record.crm_note || 'No notes mapped during import.'}
                                    </p>
                                  </div>
                                </motion.div>
                              </td>
                            </tr>
                          )}
                        </AnimatePresence>
                      </React.Fragment>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-14 text-slate-405 dark:text-slate-500 font-medium text-xs">
                      No matching records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Skipped Contacts Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-max">
              <thead>
                <tr className="border-b border-card-border bg-slate-50/50 dark:bg-slate-950/20">
                  <th className="px-5 py-3.5 text-xs font-bold text-slate-455 uppercase select-none w-10"></th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Row ID</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-355 uppercase tracking-wider select-none">Reason for Skipping</th>
                  <th className="px-5 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 uppercase tracking-wider select-none">Contact Hints</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/40">
                {paginatedRecords.length > 0 ? (
                  (paginatedRecords as SkippedRecord[]).map((record, index) => {
                    const globalIndex = (currentPage - 1) * itemsPerPage + index;
                    const isExpanded = expandedSkippedRow === globalIndex;
                    const originalRowKeys = Object.keys(record.originalRow);
                    const nameKey = originalRowKeys.find(k => /name/i.test(k));
                    const emailKey = originalRowKeys.find(k => /email/i.test(k));
                    const rowName = nameKey ? record.originalRow[nameKey] : '';
                    const rowEmail = emailKey ? record.originalRow[emailKey] : '';

                    return (
                      <React.Fragment key={globalIndex}>
                        <tr
                          onClick={() => setExpandedSkippedRow(isExpanded ? null : globalIndex)}
                          className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20 transition-colors duration-150 cursor-pointer"
                        >
                          <td className="px-5 py-4 text-center">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            )}
                          </td>
                          <td className="px-5 py-4 text-xs font-bold text-slate-500 dark:text-slate-455 font-mono">
                            Row #{globalIndex + 1}
                          </td>
                          <td className="px-5 py-4 text-xs font-semibold text-rose-600 dark:text-rose-450">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block mr-2" />
                            {record.reason}
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-605 dark:text-slate-400">
                            {rowName || rowEmail ? (
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-700 dark:text-slate-305 truncate max-w-xs">{rowName || 'Name Unspecified'}</span>
                                <span className="text-[10px] text-slate-405 dark:text-slate-500 font-mono mt-0.5">{rowEmail}</span>
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700 italic text-xs">unknown original record</span>
                            )}
                          </td>
                        </tr>
                        {/* Expanded Original JSON */}
                        <AnimatePresence>
                          {isExpanded && (
                            <tr className="bg-slate-50/20 dark:bg-slate-900/10">
                              <td colSpan={4} className="p-0">
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="px-14 py-4 border-b border-card-border text-xs flex flex-col gap-2 bg-slate-50/30 dark:bg-slate-950/15"
                                >
                                  <p className="font-bold text-slate-700 dark:text-slate-350 uppercase tracking-wider mb-1 flex items-center gap-1.5 text-[10px]">
                                    <CornerDownRight className="h-3.5 w-3.5 text-rose-500" />
                                    Original Raw JSON Record
                                  </p>
                                  <pre className="p-3 bg-slate-900 dark:bg-[#0c0e14] text-slate-300 rounded-xl overflow-x-auto font-mono text-[10px] leading-relaxed max-w-full border border-slate-800">
                                    {JSON.stringify(record.originalRow, null, 2)}
                                  </pre>
                                </motion.div>
                              </td>
                            </tr>
                          )}
                        </AnimatePresence>
                      </React.Fragment>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center py-14 text-slate-405 dark:text-slate-500 font-medium text-xs">
                      No skipped records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-card-border bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-between">
            <span className="text-xs text-slate-550 dark:text-slate-400 font-medium">
              Page <span className="font-bold text-slate-700 dark:text-slate-200">{currentPage}</span> of <span className="font-bold text-slate-700 dark:text-slate-200">{totalPages}</span>
            </span>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-card-border text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-card-border text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
