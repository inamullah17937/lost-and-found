import React from 'react';
import { Clock } from 'lucide-react';
import { formatAbsoluteTime, formatRelativeTime } from '../../utils/formatters';

export function ClaimTimeline({ history = [] }) {
  if (!history.length) return null;
  return (
    <ol className="relative space-y-4 border-l border-neutral-200 pl-5">
      {history.map((entry, idx) => (
        <li key={idx} className="relative">
          <span
            className="absolute -left-[25px] top-1 flex h-3 w-3 items-center justify-center rounded-full border-2 border-white bg-primary-600"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-800">
              {entry.action?.replace(/_/g, ' ')}
            </span>
            <time
              dateTime={entry.at}
              title={formatAbsoluteTime(entry.at)}
              className="inline-flex items-center gap-1 text-xs text-neutral-500"
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatRelativeTime(entry.at)}
            </time>
          </div>
          {entry.note && (
            <p dir="auto" className="mt-1 text-sm text-neutral-700">
              {entry.note}
            </p>
          )}
          <p className="mt-0.5 text-[11px] text-neutral-400">
            By {entry.actorName || 'System'}
            {entry.from && entry.to ? ` · ${entry.from} → ${entry.to}` : ''}
          </p>
        </li>
      ))}
    </ol>
  );
}
