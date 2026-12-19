import React from 'react';
import { CheckCircle2, Circle, Handshake } from 'lucide-react';
import { Button, Card } from '../ui';
import { formatAbsoluteTime } from '../../utils/formatters';

export function HandoverPanel({ claim, isFinder, isClaimant, onConfirm, loading }) {
  if (!['accepted', 'completed'].includes(claim.status)) return null;

  const finderDone = Boolean(claim.handover?.finderConfirmedAt);
  const claimantDone = Boolean(claim.handover?.claimantConfirmedAt);
  const myDone = (isFinder && finderDone) || (isClaimant && claimantDone);

  return (
    <Card className="border-primary-200 bg-primary-50/40 p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary-100 p-2.5 text-primary-700">
          <Handshake className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold text-neutral-900">Dual Handover Confirmation</h3>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Arrange an offline handover in a safe public place via private chat. Once the item is
            returned, both parties must confirm below before the listing is marked resolved.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-white p-3">
              {finderDone ? (
                <CheckCircle2 className="h-5 w-5 text-success-600 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="h-5 w-5 text-neutral-300 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="text-xs font-semibold text-neutral-900">Listing Owner Confirmed</p>
                <p className="text-[11px] text-neutral-500">
                  {finderDone ? formatAbsoluteTime(claim.handover.finderConfirmedAt) : 'Waiting for confirmation'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-white p-3">
              {claimantDone ? (
                <CheckCircle2 className="h-5 w-5 text-success-600 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="h-5 w-5 text-neutral-300 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="text-xs font-semibold text-neutral-900">Counterpart Confirmed</p>
                <p className="text-[11px] text-neutral-500">
                  {claimantDone ? formatAbsoluteTime(claim.handover.claimantConfirmedAt) : 'Waiting for confirmation'}
                </p>
              </div>
            </div>
          </div>

          {claim.status === 'accepted' && !myDone && (isFinder || isClaimant) && (
            <div className="mt-4">
              <Button onClick={onConfirm} loading={loading}>
                Confirm Handover Complete
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
