import React from 'react';

export const ViewSkeletonFallback: React.FC = () => (
  <div className="bk-container px-4 py-6 sm:px-6 lg:px-8 space-y-5 animate-pulse" aria-busy="true">
    <div className="h-8 w-56 rounded-xl bg-slate-200 dark:bg-slate-800" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="h-44 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
      <div className="h-44 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
      <div className="hidden lg:block h-44 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
    </div>
    <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/50" />
  </div>
);
