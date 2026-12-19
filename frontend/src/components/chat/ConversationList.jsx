import React from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { formatRelativeTime } from '../../utils/formatters';

export function ConversationList({ conversations = [], activeId, onSelect }) {
  if (!conversations.length) {
    return (
      <div className="p-6 text-center text-sm text-neutral-500">
        No conversations yet. Inquiries and accepted claims appear here.
      </div>
    );
  }

  return (
    <div className="divide-y divide-neutral-100">
      {conversations.map((c) => {
        const isActive = c.id === activeId;
        return (
          <Link
            key={c.id}
            to={`/messages/${c.id}`}
            onClick={() => onSelect?.(c.id)}
            className={`flex items-start gap-3 p-3.5 transition hover:bg-neutral-50 ${
              isActive ? 'bg-primary-50/70' : ''
            }`}
          >
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center">
              {c.listing?.thumbUrl ? (
                <img src={c.listing.thumbUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <Package className="h-5 w-5 text-neutral-400" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-neutral-900">
                  {c.counterpart?.displayName || 'Member'}
                </p>
                <span className="shrink-0 text-[11px] text-neutral-400">
                  {formatRelativeTime(c.lastMessageAt)}
                </span>
              </div>
              <p className="truncate text-xs font-medium text-primary-700">
                {c.listing?.title || 'Listing conversation'}
              </p>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <p dir="auto" className="truncate text-xs text-neutral-500">
                  {c.lastMessagePreview || 'No messages yet'}
                </p>
                {c.unreadCount > 0 && (
                  <span className="shrink-0 rounded-full bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {c.unreadCount}
                  </span>
                )}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
