import React from 'react';
import { AppView } from '../types';
import { Skeleton, SkeletonCard, SkeletonTable } from './loaders';

interface PageSkeletonProps {
  tab?: AppView;
}

export const PageSkeleton: React.FC<PageSkeletonProps> = () => {
  return (
    <div className="w-full space-y-6 py-1 select-none">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60 dark:border-stone-800">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48 rounded-xl" />
          <Skeleton className="h-4 w-72 rounded-lg opacity-75" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-xl bg-emerald-200/70 dark:bg-emerald-950/60" />
        </div>
      </div>

      {/* 4 Census / Summary Cards Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[1, 2, 3, 4].map(idx => (
          <SkeletonCard key={idx} />
        ))}
      </div>

      {/* Search & Action Bar Skeleton */}
      <div className="p-3 bg-stone-50/80 dark:bg-stone-900/80 rounded-2xl border border-stone-200/80 dark:border-stone-800 flex flex-col sm:flex-row gap-3">
        <Skeleton className="h-10 flex-1 rounded-xl" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
      </div>

      {/* Table & Record Roster Skeleton */}
      <SkeletonTable rows={5} />
    </div>
  );
};
