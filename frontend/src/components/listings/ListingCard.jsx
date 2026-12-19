import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Package } from 'lucide-react';
import { Badge, Card, StatusBadge } from '../ui';
import { LISTING_STATUS_META } from '../../utils/constants';
import { formatAbsoluteTime, formatDateOnly, formatRelativeTime } from '../../utils/formatters';

export function ListingCard({ listing }) {
  const isLost = listing.type === 'lost';
  const locationText = [listing.location?.city, listing.location?.area].filter(Boolean).join(', ');

  return (
    <Link to={`/listings/${listing.slug}`} className="group block h-full focus-visible:outline-none">
      <Card
        hover
        className="flex h-full flex-col overflow-hidden group-focus-visible:ring-2 group-focus-visible:ring-primary-600"
      >
        <div className="relative h-44 w-full overflow-hidden bg-neutral-100">
          {listing.thumbUrl ? (
            <img
              src={listing.thumbUrl}
              alt={listing.title}
              width={400}
              height={300}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-neutral-400">
              <Package className="h-10 w-10" aria-hidden="true" />
              <span className="mt-1 text-xs">{listing.category?.name || 'Item'}</span>
            </div>
          )}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <Badge tone={isLost ? 'lost' : 'found'}>{isLost ? 'Lost' : 'Found'}</Badge>
          </div>
          <div className="absolute top-2.5 right-2.5">
            <StatusBadge status={listing.status} metaMap={LISTING_STATUS_META} />
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="truncate font-medium text-primary-700">{listing.category?.name || 'General'}</span>
            <time
              dateTime={listing.createdAt}
              title={formatAbsoluteTime(listing.createdAt)}
              className="shrink-0"
            >
              {formatRelativeTime(listing.createdAt)}
            </time>
          </div>

          <h3 dir="auto" className="line-clamp-2 text-base font-semibold text-neutral-900 group-hover:text-primary-700">
            {listing.title}
          </h3>

          {listing.excerpt && (
            <p dir="auto" className="mt-1.5 line-clamp-2 text-xs text-neutral-600">
              {listing.excerpt}
            </p>
          )}

          <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
              <span className="truncate">{locationText || 'Broad area'}</span>
            </span>
            {listing.eventDate && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <Calendar className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                {formatDateOnly(listing.eventDate)}
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
}
