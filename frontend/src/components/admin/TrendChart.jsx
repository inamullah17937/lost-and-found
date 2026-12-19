import React from 'react';
import { Card } from '../ui';

export function TrendChart({ dailySeries = [], topCategories = [] }) {
  const maxVal = Math.max(
    1,
    ...dailySeries.map((d) => Math.max(d.newListings || 0, d.resolvedListings || 0))
  );
  const maxCat = Math.max(1, ...topCategories.map((c) => c.count || 0));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-bold text-neutral-900">30-Day Activity Trend</h3>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-neutral-600">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary-600" />
              New listings
            </span>
            <span className="inline-flex items-center gap-1.5 text-neutral-600">
              <span className="h-2.5 w-2.5 rounded-sm bg-success-600" />
              Resolved
            </span>
          </div>
        </div>
        <div className="flex h-44 items-end gap-1 overflow-x-auto pt-4 pb-1">
          {dailySeries.map((d) => {
            const newH = Math.round(((d.newListings || 0) / maxVal) * 100);
            const resH = Math.round(((d.resolvedListings || 0) / maxVal) * 100);
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.newListings} new, ${d.resolvedListings} resolved`}
                className="flex min-w-[10px] flex-1 flex-col items-center justify-end gap-0.5 h-full"
              >
                <div className="flex w-full items-end justify-center gap-0.5 h-full">
                  <div
                    className="w-1/2 rounded-t bg-primary-500 transition-all"
                    style={{ height: `${Math.max(newH, d.newListings ? 6 : 2)}%` }}
                  />
                  <div
                    className="w-1/2 rounded-t bg-success-500 transition-all"
                    style={{ height: `${Math.max(resH, d.resolvedListings ? 6 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {dailySeries.length > 0 && (
          <div className="mt-2 flex justify-between text-[11px] text-neutral-400">
            <span>{dailySeries[0]?.date}</span>
            <span>{dailySeries[dailySeries.length - 1]?.date}</span>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="mb-4 text-base font-bold text-neutral-900">Top 5 Categories</h3>
        {topCategories.length === 0 ? (
          <p className="text-sm text-neutral-500">No listing data yet.</p>
        ) : (
          <div className="space-y-3">
            {topCategories.map((c) => {
              const pct = Math.round(((c.count || 0) / maxCat) * 100);
              return (
                <div key={c.name}>
                  <div className="mb-1 flex justify-between text-xs font-medium text-neutral-700">
                    <span>{c.name}</span>
                    <span className="font-semibold text-neutral-900">{c.count}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-full bg-primary-600"
                      style={{ width: `${Math.max(pct, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
