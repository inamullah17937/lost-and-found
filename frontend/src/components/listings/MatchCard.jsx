import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, MailPlus, X } from 'lucide-react';
import { listingsApi } from '../../api/listings';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../utils/formatters';
import { Badge, Button, Card } from '../ui';

export function MatchCard({ match, viewerListingType, onDismissed }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [invited, setInvited] = useState(false);
  const other = match.otherListing;

  const bandTone = match.band === 'Strong' ? 'green' : match.band === 'Good' ? 'blue' : 'amber';

  const handleDismiss = async () => {
    setBusy(true);
    try {
      await listingsApi.dismissMatch(match.id);
      toast.info('Suggestion dismissed.');
      onDismissed?.(match.id);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async () => {
    setBusy(true);
    try {
      await listingsApi.inviteToClaim(match.id);
      setInvited(true);
      toast.success('Invitation notification sent to the lost-listing owner.');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={bandTone}>{match.label || `${match.band} match – unconfirmed`}</Badge>
          <span className="text-xs font-semibold text-neutral-500">Score: {match.score}/100</span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          disabled={busy}
          aria-label="Dismiss suggestion"
          className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        {other?.thumbUrl && (
          <img
            src={other.thumbUrl}
            alt={other.title}
            width={80}
            height={80}
            className="h-20 w-20 shrink-0 rounded-lg object-cover border border-neutral-200"
          />
        )}
        <div className="min-w-0 flex-1">
          <Link
            to={`/listings/${other?.slug}`}
            className="inline-flex items-center gap-1.5 text-base font-semibold text-neutral-900 hover:text-primary-700 hover:underline"
          >
            <span dir="auto" className="truncate">{other?.title}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
          <p className="mt-0.5 text-xs text-neutral-500">
            {[other?.location?.city, other?.location?.area].filter(Boolean).join(', ')} ·{' '}
            {other?.eventDate}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(match.reasons || []).map((r, i) => (
              <span
                key={i}
                className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 pt-3">
        <Link to={`/listings/${other?.slug}`}>
          <Button size="sm" variant="secondary">
            View Public Listing
          </Button>
        </Link>
        {viewerListingType === 'found' && (
          <Button
            size="sm"
            variant={invited ? 'secondary' : 'primary'}
            disabled={busy || invited}
            onClick={handleInvite}
          >
            {invited ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Invited
              </>
            ) : (
              <>
                <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Invite to claim
              </>
            )}
          </Button>
        )}
      </div>
    </Card>
  );
}
