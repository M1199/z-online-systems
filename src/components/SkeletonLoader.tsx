import { memo } from 'react';

// Skeleton للـ Stats Cards الأربعة
export const StatsCardsSkeleton = memo(function StatsCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="relative overflow-hidden rounded-full p-6 bg-gray-200 dark:bg-gray-800 animate-pulse h-[100px]">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-gray-300 dark:bg-gray-700 shrink-0" />
            <div className="flex-1 space-y-3">
              <div className="h-3 bg-gray-300 dark:bg-gray-700 rounded-full w-3/4" />
              <div className="h-8 bg-gray-300 dark:bg-gray-700 rounded-full w-1/2" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
});

// Skeleton لجدول الطلبات
export const TableSkeleton = memo(function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="w-full space-y-2 animate-pulse">
      {/* Header row */}
      <div className="flex gap-3 px-4 py-3 rounded-xl bg-gray-100 dark:bg-gray-800/60">
        {[40, 120, 100, 80, 90, 70].map((w, i) => (
          <div key={i} className="h-3 bg-gray-300 dark:bg-gray-700 rounded-full" style={{ width: w }} />
        ))}
      </div>
      {/* Data rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-3 px-4 py-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/40">
          {[40, 120, 100, 80, 90, 70].map((w, j) => (
            <div key={j} className="h-3 bg-gray-200 dark:bg-gray-800 rounded-full" style={{ width: w }} />
          ))}
        </div>
      ))}
    </div>
  );
});

// Skeleton عام لكارت واحد
export const CardSkeleton = memo(function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-2xl border border-gray-100 dark:border-gray-800 p-5 space-y-3 animate-pulse">
      <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded-full w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-3 bg-gray-100 dark:bg-gray-700/60 rounded-full" style={{ width: `${100 - i * 15}%` }} />
      ))}
    </div>
  );
});
