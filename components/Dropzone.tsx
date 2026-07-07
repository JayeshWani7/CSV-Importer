'use client';

import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { Upload, FileText, X, AlertCircle, FileUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface DropzoneProps {
  onFileParsed: (headers: string[], rows: Record<string, any>[], fileName: string) => void;
  onError: (error: string) => void;
}

export default function Dropzone({ onFileParsed, onError }: DropzoneProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (!file.name.endsWith('.csv')) {
      onError('Invalid file format. Please upload a .csv file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError('File is too large. Maximum supported size is 10MB.');
      return;
    }

    setSelectedFile(file);
    
    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        const headers = results.meta.fields || [];
        const rows = results.data as Record<string, any>[];

        if (headers.length === 0 || rows.length === 0) {
          onError('The CSV file appears to be empty or has no columns.');
          setSelectedFile(null);
          return;
        }

        onFileParsed(headers, rows, file.name);
      },
      error: (error) => {
        onError(`CSV Parsing Error: ${error.message}`);
        setSelectedFile(null);
      },
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleChange}
        />

        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative group cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-300 backdrop-blur-md ${
            isDragActive
              ? 'border-violet-500 bg-violet-500/10 shadow-lg shadow-violet-500/5 scale-[1.01]'
              : 'border-card-border bg-card-bg hover:border-violet-400 dark:hover:border-violet-500'
          }`}
        >
          {/* Decorative glowing background */}
          <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-violet-500/5 to-fuchsia-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

          <div className="flex flex-col items-center justify-center space-y-4">
            <motion.div
              animate={isDragActive ? { scale: 1.1, y: -4 } : { scale: 1, y: 0 }}
              className={`p-4 rounded-full transition-colors duration-300 ${
                isDragActive
                  ? 'bg-violet-500/20 text-violet-500'
                  : 'bg-slate-100 dark:bg-slate-800/40 text-slate-500 group-hover:text-violet-500 group-hover:bg-violet-50 dark:group-hover:bg-violet-950/20'
              }`}
            >
              <FileUp className="h-8 w-8" />
            </motion.div>

            <div className="space-y-1">
              <p className="text-lg font-semibold">
                Drag & drop your CSV file here
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                or <span className="text-violet-600 dark:text-violet-400 font-medium">browse your files</span>
              </p>
            </div>

            <div className="text-xs text-slate-400 dark:text-slate-550 pt-2 border-t border-card-border w-full max-w-xs mx-auto">
              Supports standard CRM CSVs up to 10MB
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
