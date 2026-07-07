'use client';

import React from 'react';
import { Users, FileSpreadsheet, AlertTriangle, Cpu, RefreshCw, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { BatchStats } from '../app/types';

interface SummaryCardsProps {
  importedCount: number;
  skippedCount: number;
  batchStats: BatchStats;
}

export default function SummaryCards({
  importedCount,
  skippedCount,
  batchStats,
}: SummaryCardsProps) {
  const totalProcessed = importedCount + skippedCount;
  const successRate = totalProcessed > 0 ? Math.round((importedCount / totalProcessed) * 100) : 0;
  
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 80 } },
  };

  const cardConfig = [
    {
      title: 'Total CSV Records',
      value: totalProcessed,
      subtitle: `${batchStats.total} API Batches`,
      icon: FileSpreadsheet,
      color: 'from-violet-500/10 to-indigo-500/10 border-indigo-205 dark:border-indigo-900',
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      glow: 'shadow-indigo-500/5',
    },
    {
      title: 'Imported to CRM',
      value: importedCount,
      subtitle: `${successRate}% Success Rate`,
      icon: CheckCircle2,
      color: 'from-emerald-500/10 to-teal-500/10 border-emerald-205 dark:border-emerald-900',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      glow: 'shadow-emerald-500/5',
    },
    {
      title: 'Skipped / Failed',
      value: skippedCount,
      subtitle: 'Did not match CRM schema',
      icon: AlertTriangle,
      color: 'from-amber-500/10 to-rose-500/10 border-amber-205 dark:border-amber-900',
      iconColor: 'text-amber-600 dark:text-amber-450',
      glow: 'shadow-amber-500/5',
    },
    {
      title: 'AI Processing Stats',
      value: `${batchStats.succeeded}/${batchStats.total}`,
      subtitle: batchStats.retried > 0 ? `${batchStats.retried} Retries Triggered` : 'Zero API Retries',
      icon: Cpu,
      color: 'from-cyan-500/10 to-blue-500/10 border-cyan-205 dark:border-cyan-900',
      iconColor: 'text-cyan-600 dark:text-cyan-400',
      glow: 'shadow-cyan-500/5',
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full"
    >
      {cardConfig.map((card, idx) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={idx}
            variants={itemVariants}
            className={`relative overflow-hidden rounded-2xl border border-card-border p-5 bg-card-bg backdrop-blur-md shadow-sm ${card.glow} hover:shadow-md transition-all duration-300 group`}
          >
            {/* Hover Background Accent */}
            <div className="absolute inset-0 bg-white/5 dark:bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-10" />

            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold text-slate-450 dark:text-slate-450 uppercase tracking-wider">
                  {card.title}
                </p>
                <h4 className="text-3xl font-extrabold tracking-tight">
                  {card.value}
                </h4>
              </div>
              <div className={`p-3 rounded-xl bg-gradient-to-br ${card.color} ${card.iconColor}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-card-border pt-3">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                {card.subtitle}
              </span>
              {card.title === 'AI Processing Stats' && batchStats.retried > 0 && (
                <span className="inline-flex items-center gap-1 text-[9px] font-extrabold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                  <RefreshCw className="h-2.5 w-2.5 animate-spin" /> Retried
                </span>
              )}
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
