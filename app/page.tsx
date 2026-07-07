'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, FileSpreadsheet, Sun, Moon, Sparkles, RefreshCcw, Download, ChevronRight, AlertCircle, CheckCircle, Info, HelpCircle } from 'lucide-react';
import Dropzone from '../components/Dropzone';
import PreviewTable from '../components/PreviewTable';
import SummaryCards from '../components/SummaryCards';
import ResultTable from '../components/ResultTable';
import { ImportResponse } from './types';

// Mock Sample CSV Data Generators
const SAMPLE_CSVS = {
  facebook: {
    name: 'facebook_lead_ads.csv',
    content: `full_name,email_address,phone_number,created_time,campaign_name,lead_status
"Alice Cooper",cooper.alice@gmail.com,"+1 (555) 019-2834",2026-07-01T10:30:00Z,"Summer Promo 2026",lead
"Bob Marley",marley.bob@yahoo.com,"+1 555-014-9821",2026-07-02T14:15:00Z,"Summer Promo 2026",contact
"Charlie Brown",charlie@peanuts.com,,2026-07-03T09:00:00Z,"Brand Awareness",lead
"Invalid Email Contact",not-an-email,"+1-555-013-5812",2026-07-04T11:45:00Z,"Summer Promo 2026",lead
"David Hasselhoff",hoff@david.com,"+1 (555) 018-7263",2026-07-05T16:20:00Z,"Summer Promo 2026",won`
  },
  google: {
    name: 'google_ads_conversion.csv',
    content: `First Name,Last Name,Email,Phone,Conversion Time,Ad Group,Value
"John","Smith","john.smith@outlook.com","15550182736","2026-07-01 12:00:00","Search_Leads_USA",150.00
"Jane","Doe","jane.doe@gmail.com","15550192837","2026-07-02 15:30:00","Display_Campaign",200.00
"NoContactInfo","User",,,,"Search_Leads_USA",0.00
"Sarah","Connor","connor.s@sky.net","15550119827","2026-07-03 18:22:00","Search_Leads_USA",500.00
"Duplicate","Smith","john.smith@outlook.com","15550182736","2026-07-04 10:00:00","Search_Leads_USA",150.00`
  },
  messy: {
    name: 'messy_manual_list.csv',
    content: `contact_person,mail_id,contact_no,status,origin,date
"Tom Hanks",t.hanks@gmail.com,"9876543210",active,"seo search",2026-06-25
"Bruce Willis",b.willis@outlook.com,"1234567890",cold,"referral marketing",2026-06-26
"Meryl Streep",streep@meryl.com,,prospect,organic,2026-06-27
"Missing Name",,9999999999,lead,unknown,2026-06-28
"Leonardo DiCaprio",leo@dicaprio.com,"9876543210",won,"friend-promo",2026-06-29`
  }
};

export default function Home() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  
  // File & import state
  const [fileDetails, setFileDetails] = useState<{
    name: string;
    headers: string[];
    rows: Record<string, any>[];
  } | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingStep, setProcessingStep] = useState(0);
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  
  // Structured error state
  const [errorDetails, setErrorDetails] = useState<{
    message: string;
    suggestions: string[];
  } | null>(null);

  // Sync theme to root element
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Download sample helper
  const downloadSampleCsv = (type: keyof typeof SAMPLE_CSVS) => {
    const csv = SAMPLE_CSVS[type];
    const blob = new Blob([csv.content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', csv.name);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download Cleaned Mapped CSV Helper
  const downloadCleanedCsv = () => {
    if (!importResult || importResult.imported.length === 0) return;
    
    // CSV Header row - exact 15 snake_case fields required by the spec
    const csvHeaders = [
      'created_at',
      'name',
      'email',
      'country_code',
      'mobile_without_country_code',
      'company',
      'city',
      'state',
      'country',
      'lead_owner',
      'crm_status',
      'crm_note',
      'data_source',
      'possession_time',
      'description'
    ];
    
    // Format each record row, escaping quotes
    const csvRows = importResult.imported.map(rec => [
      `"${(rec.created_at || '').replace(/"/g, '""')}"`,
      `"${rec.name.replace(/"/g, '""')}"`,
      `"${(rec.email || '').replace(/"/g, '""')}"`,
      `"${(rec.country_code || '').replace(/"/g, '""')}"`,
      `"${(rec.mobile_without_country_code || '').replace(/"/g, '""')}"`,
      `"${(rec.company || '').replace(/"/g, '""')}"`,
      `"${(rec.city || '').replace(/"/g, '""')}"`,
      `"${(rec.state || '').replace(/"/g, '""')}"`,
      `"${(rec.country || '').replace(/"/g, '""')}"`,
      `"${(rec.lead_owner || '').replace(/"/g, '""')}"`,
      `"${rec.crm_status}"`,
      `"${(rec.crm_note || '').replace(/"/g, '""')}"`,
      `"${rec.data_source}"`,
      `"${(rec.possession_time || '').replace(/"/g, '""')}"`,
      `"${(rec.description || '').replace(/"/g, '""')}"`
    ]);
    
    const csvString = [
      csvHeaders.join(','),
      ...csvRows.map(row => row.join(','))
    ].join('\n');
    
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cleaned_crm_contacts_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const steps = [
    'Parsing file and chunking rows...',
    'Invoking AI schema mapping...',
    'Applying business validations...',
    'Validating dialing codes...',
    'Isolating skipped records...',
    'Writing import audit logs...'
  ];

  // Handle confirm action
  const handleConfirmImport = async () => {
    if (!fileDetails) return;
    
    setIsProcessing(true);
    setProcessingStep(0);
    setProcessingProgress(0);
    setErrorDetails(null);

    // Dynamic progress timer simulation
    const totalDuration = Math.min(8000, 1500 + fileDetails.rows.length * 150);
    const intervalTime = 100;
    const increment = 100 / (totalDuration / intervalTime);

    const progressInterval = setInterval(() => {
      setProcessingProgress((prev) => {
        if (prev < 90) {
          const next = prev + increment;
          const stepIdx = Math.min(steps.length - 1, Math.floor((next / 100) * steps.length));
          setProcessingStep(stepIdx);
          return Math.round(next);
        }
        return prev;
      });
    }, intervalTime);

    try {
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const response = await fetch(`${apiBaseUrl}/api/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          headers: fileDetails.headers,
          rows: fileDetails.rows,
        }),
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error status ${response.status}`);
      }

      setProcessingProgress(100);
      setProcessingStep(steps.length - 1);

      await new Promise(resolve => setTimeout(resolve, 600));

      const result: ImportResponse = await response.json();
      setImportResult(result);
    } catch (err: any) {
      clearInterval(progressInterval);
      const isNetworkError = err.message.includes('Failed to fetch') || err.message.includes('NetworkError');
      setErrorDetails({
        message: isNetworkError 
          ? 'Cannot connect to the backend server API.' 
          : err.message || 'AI schema mapping failed.',
        suggestions: isNetworkError 
          ? [
              'Verify that your backend server is running on port 4000.',
              'Ensure that CORS origin configurations permit requests from this domain.',
              'Check your local network connection and reload the page.'
            ]
          : [
              'Double check that your GEMINI_API_KEY is defined in api/.env.',
              'Check the server console logs for detailed LLM parsing outputs.',
              'Verify the structure of your CSV headers.'
            ]
      });
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFileDetails(null);
    setImportResult(null);
    setErrorDetails(null);
    setProcessingStep(0);
    setProcessingProgress(0);
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300 relative flex flex-col font-sans select-none">
      
      {/* Visual background gradient circle */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[600px] bg-gradient-to-b from-violet-600/10 via-fuchsia-500/5 to-transparent dark:from-violet-500/10 dark:via-fuchsia-500/0 dark:to-transparent -z-10 pointer-events-none" />

      {/* Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-card-border bg-header-bg backdrop-blur-md transition-colors duration-200">
        <div className="w-full px-6 md:px-12 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={handleReset}>
            <div className="p-2.5 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/10">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <span className="font-black text-base tracking-tight bg-gradient-to-r from-violet-600 to-indigo-500 dark:from-violet-400 dark:to-indigo-300 bg-clip-text text-transparent">
                GrowEasy
              </span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block -mt-1 uppercase tracking-wider">
                AI CSV CRM Importer
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/10">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Gemini Active
            </span>

            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2.5 rounded-xl border border-card-border bg-card-bg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shadow-sm transition-all duration-200 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 w-full px-6 md:px-12 py-10 flex flex-col justify-start">
        
        {/* Error Alert Card */}
        <AnimatePresence>
          {errorDetails && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-8 p-5 bg-rose-500/5 border border-rose-200 dark:border-rose-900/40 rounded-2xl flex flex-col sm:flex-row items-start gap-4 shadow-sm backdrop-blur-md"
            >
              <div className="p-2.5 bg-rose-500/10 rounded-xl text-rose-600 dark:text-rose-455 shrink-0">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div className="flex-1 space-y-2.5">
                <div>
                  <h4 className="font-bold text-rose-855 dark:text-rose-300 text-sm">
                    Import Server Failure
                  </h4>
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium leading-relaxed">
                    {errorDetails.message}
                  </p>
                </div>
                
                {/* Suggestions List */}
                <div className="bg-rose-500/5 dark:bg-rose-950/20 p-3.5 rounded-xl border border-rose-500/10">
                  <p className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider mb-2">
                    Troubleshooting Guide:
                  </p>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {errorDetails.suggestions.map((sug, idx) => (
                      <li key={idx} className="font-normal">{sug}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                onClick={() => setErrorDetails(null)}
                className="self-start sm:self-auto text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-850 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="w-full flex-1 flex flex-col items-center justify-start">
          
          {!fileDetails && !isProcessing && !importResult && (
            /* Workflow State 1: Upload Dropzone & Demo Files */
            <div className="w-full space-y-12 py-6">
              <div className="text-center space-y-4 max-w-xl mx-auto">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 text-xs font-bold border border-violet-500/10">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" /> Structured AI Schema Extraction
                </div>
                <h1 className="text-4xl md:text-5xl font-black tracking-tight">
                  Import Any CSV.
                  <span className="block mt-1 bg-gradient-to-r from-violet-600 to-indigo-500 dark:from-violet-400 dark:to-indigo-300 bg-clip-text text-transparent">
                    Clean CRM Data.
                  </span>
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed max-w-lg mx-auto">
                  Upload arbitrary CSV contact exports with differing columns. Our system uses Gemini AI to map, clean, deduplicate, and validate records against target schema rules automatically.
                </p>
              </div>

              <Dropzone
                onFileParsed={(headers, rows, fileName) => {
                  setFileDetails({ name: fileName, headers, rows });
                }}
                onError={(err) => setErrorDetails({
                  message: err,
                  suggestions: [
                    'Ensure the file format is strictly a .csv list.',
                    'Check if the file is locked by another program.',
                    'Simplify cell contents and ensure UTF-8 encoding.'
                  ]
                })}
              />

              {/* Sample Files Container */}
              <div className="max-w-2xl mx-auto rounded-2xl border border-card-border bg-card-bg p-6 shadow-sm">
                <div className="flex items-center space-x-3.5 mb-5">
                  <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-500">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">
                      Need a sample file to test?
                    </h3>
                    <p className="text-xs text-slate-550 dark:text-slate-400 mt-0.5">
                      Download pre-configured test sheets with messy headers, invalid entries, and duplicate records.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => downloadSampleCsv('facebook')}
                    className="flex items-center justify-between p-4 rounded-xl border border-card-border bg-card-bg hover:border-violet-500 dark:hover:border-violet-500 hover:shadow-sm transition-all duration-300 text-left group cursor-pointer"
                  >
                    <div>
                      <span className="text-xs font-bold block group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors">
                        Facebook Lead Ads
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5 font-medium">
                        Messy cases, full names
                      </span>
                    </div>
                    <Download className="h-4 w-4 text-slate-400 group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors shrink-0" />
                  </button>

                  <button
                    onClick={() => downloadSampleCsv('google')}
                    className="flex items-center justify-between p-4 rounded-xl border border-card-border bg-card-bg hover:border-violet-500 dark:hover:border-violet-500 hover:shadow-sm transition-all duration-300 text-left group cursor-pointer"
                  >
                    <div>
                      <span className="text-xs font-bold block group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors">
                        Google Ads Export
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5 font-medium">
                        First/Last split, phone codes
                      </span>
                    </div>
                    <Download className="h-4 w-4 text-slate-400 group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors shrink-0" />
                  </button>

                  <button
                    onClick={() => downloadSampleCsv('messy')}
                    className="flex items-center justify-between p-4 rounded-xl border border-card-border bg-card-bg hover:border-violet-500 dark:hover:border-violet-500 hover:shadow-sm transition-all duration-300 text-left group cursor-pointer"
                  >
                    <div>
                      <span className="text-xs font-bold block group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors">
                        Messy Manual List
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5 font-medium">
                        Duplicates, empty rows
                      </span>
                    </div>
                    <Download className="h-4 w-4 text-slate-400 group-hover:text-violet-500 dark:group-hover:text-violet-400 transition-colors shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {fileDetails && !isProcessing && !importResult && (
            /* Workflow State 2: Previewing the parsed CSV */
            <PreviewTable
              headers={fileDetails.headers}
              rows={fileDetails.rows}
              fileName={fileDetails.name}
              onConfirm={handleConfirmImport}
              onCancel={handleReset}
              isProcessing={isProcessing}
            />
          )}

          {/* Workflow State 3: Processing loader overlay */}
          <AnimatePresence>
            {isProcessing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="w-full max-w-lg mx-auto py-12 flex flex-col items-center justify-center text-center space-y-6"
              >
                {/* Visual Circular Progress Tracker */}
                <div className="relative flex items-center justify-center">
                  <svg className="w-24 h-24 transform -rotate-90">
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      className="text-slate-100 dark:text-slate-800 stroke-current"
                      strokeWidth="6"
                      fill="transparent"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      className="text-violet-600 stroke-current transition-all duration-300 ease-out"
                      strokeWidth="6"
                      strokeDasharray={251.2}
                      strokeDashoffset={251.2 - (251.2 * processingProgress) / 100}
                      fill="transparent"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-lg font-black tracking-tight">
                      {processingProgress}%
                    </span>
                    <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">
                      Batching
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold flex items-center justify-center gap-2">
                    <Cpu className="h-4.5 w-4.5 text-violet-500 animate-spin" />
                    Gemini AI Mapping Pipeline Active
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
                    Sending batches of {fileDetails?.rows.length} records concurrently.
                  </p>
                </div>

                {/* Progress Pipeline steps */}
                <div className="w-full rounded-2xl border border-card-border bg-card-bg p-5 text-left space-y-3 shadow-sm">
                  {steps.map((step, idx) => {
                    const isDone = processingStep > idx;
                    const isActive = processingStep === idx;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center space-x-3 text-xs transition-opacity duration-300 ${
                          isDone 
                            ? 'opacity-100 font-bold text-emerald-605 dark:text-emerald-400' 
                            : isActive 
                              ? 'opacity-100 font-bold' 
                              : 'opacity-25 text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {isDone ? (
                          <div className="p-0.5 rounded-full bg-emerald-500/10 text-emerald-500">
                            <CheckCircle className="h-3.5 w-3.5 shrink-0" />
                          </div>
                        ) : isActive ? (
                          <div className="w-4 h-4 rounded-full border-2 border-violet-500 border-t-transparent animate-spin shrink-0" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-card-border shrink-0" />
                        )}
                        <span>{step}</span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {importResult && (
            /* Workflow State 4: Import Complete Results Dashboard */
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full space-y-10"
            >
              {/* Import completed confirmation banner */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 backdrop-blur-md gap-4 shadow-sm">
                <div className="flex items-center space-x-4">
                  <div className="p-3 bg-emerald-500 text-white rounded-2xl shadow-md shadow-emerald-500/15">
                    <CheckCircle className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-800 dark:text-emerald-300 text-base">
                      CRM Import Complete
                    </h3>
                    <p className="text-xs text-slate-550 dark:text-emerald-450 mt-0.5">
                      Successfully mapped columns from <span className="font-bold">{fileDetails?.name}</span> using Gemini AI.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    onClick={downloadCleanedCsv}
                    className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-650 to-indigo-650 hover:from-violet-600 hover:to-indigo-600 active:scale-97 rounded-xl transition-all shadow-sm duration-200 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Cleaned CSV</span>
                  </button>

                  <button
                    onClick={handleReset}
                    className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-card-bg border border-card-border hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-97 rounded-xl transition-all shadow-sm duration-200 cursor-pointer"
                  >
                    <RefreshCcw className="h-3.5 w-3.5" />
                    <span>Import New File</span>
                  </button>
                </div>
              </div>

              {/* KPI Summary Cards */}
              <SummaryCards
                importedCount={importResult.imported.length}
                skippedCount={importResult.skipped.length}
                batchStats={importResult.batches}
              />

              {/* Mapped Results Browser */}
              <ResultTable
                imported={importResult.imported}
                skipped={importResult.skipped}
              />
            </motion.div>
          )}

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-card-border bg-white/10 dark:bg-slate-950/20 py-6 transition-colors duration-200">
        <div className="w-full px-6 md:px-12 flex flex-col sm:flex-row items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-slate-500 gap-4">
          <p>© 2026 GrowEasy CRM Dashboard. Ingestion engine active.</p>
          <div className="flex items-center space-x-4">
            <span className="hover:text-slate-600 dark:hover:text-slate-350 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-slate-600 dark:hover:text-slate-350 cursor-pointer">Terms of Service</span>
            <span className="hover:text-slate-600 dark:hover:text-slate-350 cursor-pointer">Contact support</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
