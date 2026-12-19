import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Check, Flag, Lock, MessageSquare, X } from 'lucide-react';
import { claimsApi } from '../../api/claims';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { CLAIM_STATUS_META, REJECTION_REASONS } from '../../utils/constants';
import { extractApiError } from '../../utils/formatters';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Modal,
  SafetyBanner,
  Select,
  Skeleton,
  StatusBadge,
  Textarea,
} from '../../components/ui';
import { ClaimTimeline } from '../../components/claims/ClaimTimeline';
import { HandoverPanel } from '../../components/claims/HandoverPanel';
import { ReportModal } from '../../components/listings/ReportModal';

export default function ClaimDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [claim, setClaim] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Action modals & inputs
  const [infoModal, setInfoModal] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [replyText, setReplyText] = useState('');

  const [acceptModal, setAcceptModal] = useState(false);
  const [acceptNote, setAcceptNote] = useState('');

  const [rejectModal, setRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('details_mismatch');
  const [rejectNote, setRejectNote] = useState('');

  const [disputeModal, setDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');

  const [escalateModal, setEscalateModal] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');

  const [withdrawConfirm, setWithdrawConfirm] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useDocumentTitle(claim ? `Claim: ${claim.listing?.title || ''}` : 'Claim Details');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await claimsApi.getById(id);
      setClaim(data);
    } catch (err) {
      setError(extractApiError(err, 'Claim not found or access denied.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !claim) {
    return <ErrorState message={error} onRetry={load} />;
  }

  const isFinder = String(claim.finder?.id) === String(user?.id);
  const isClaimant = String(claim.claimant?.id) === String(user?.id);
  const canFinderDecide = isFinder && ['submitted', 'under_review', 'info_requested'].includes(claim.status);
  const canWithdraw = isClaimant && ['submitted', 'under_review', 'info_requested', 'accepted'].includes(claim.status);
  const canDispute =
    isClaimant &&
    claim.status === 'rejected' &&
    !claim.dispute?.at &&
    Date.now() - new Date(claim.rejectedAt || claim.updatedAt).getTime() <= 7 * 86400000;

  const runAction = async (fn, successMsg, closeModal) => {
    setBusy(true);
    try {
      const updated = await fn();
      setClaim(updated);
      toast.success(successMsg);
      closeModal?.();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Claims', to: '/claims' }, { label: claim.listing?.title || 'Detail' }]} />

      <SafetyBanner />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{claim.direction === 'offer' ? 'Finder Offer' : 'Ownership Claim'}</Badge>
            <StatusBadge status={claim.status} metaMap={CLAIM_STATUS_META} />
          </div>
          <h1 className="mt-2 text-2xl font-bold text-neutral-900">
            <Link to={`/listings/${claim.listing?.slug}`} className="hover:text-primary-700 hover:underline">
              {claim.listing?.title}
            </Link>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Listing owner: <strong>{claim.finder?.displayName}</strong> · Claimant:{' '}
            <strong>{claim.claimant?.displayName}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {claim.conversationId && (
            <Link to={`/messages/${claim.conversationId}`}>
              <Button>
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Open Private Chat
              </Button>
            </Link>
          )}
          <Button variant="ghost" size="sm" className="text-danger-600" onClick={() => setReportOpen(true)}>
            <Flag className="h-4 w-4" aria-hidden="true" />
            Report
          </Button>
        </div>
      </div>

      {/* Dual Handover Confirmation */}
      <HandoverPanel
        claim={claim}
        isFinder={isFinder}
        isClaimant={isClaimant}
        loading={busy}
        onConfirm={() => runAction(() => claimsApi.confirmHandover(claim.id), 'Handover confirmation recorded.')}
      />

      {/* Info Requested Banner for Claimant */}
      {claim.status === 'info_requested' && isClaimant && (
        <Card className="border-warning-200 bg-warning-50 p-5 space-y-3">
          <h2 className="text-base font-bold text-neutral-900">Finder requested additional details</h2>
          <p dir="auto" className="text-sm text-neutral-800">{claim.infoRequestMessage}</p>
          <Textarea
            label="Your reply"
            rows={3}
            maxLength={500}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Provide the requested verification details..."
          />
          <Button
            loading={busy}
            disabled={!replyText.trim()}
            onClick={() =>
              runAction(
                () => claimsApi.respondInfo(claim.id, replyText.trim()),
                'Reply sent to the listing owner.',
                () => setReplyText('')
              )
            }
          >
            Send Reply
          </Button>
        </Card>
      )}

      {/* Side-by-side comparison for Finder/Staff vs Claimant view */}
      <div className={`grid grid-cols-1 gap-6 ${claim.privateClues ? 'lg:grid-cols-2' : ''}`}>
        <Card className="p-5 space-y-4">
          <h2 className="text-base font-bold text-neutral-900">Claimant Statement & Answers</h2>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Statement</p>
            <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm text-neutral-800">
              {claim.statement}
            </p>
          </div>

          {claim.answers?.length > 0 && (
            <div className="space-y-2 border-t border-neutral-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Verification Answers</p>
              {claim.answers.map((a, i) => (
                <div key={i} className="rounded-lg bg-neutral-50 p-3 text-sm">
                  <p className="text-xs font-semibold text-neutral-600">{a.prompt}</p>
                  <p dir="auto" className="mt-0.5 text-neutral-900">{a.answer}</p>
                </div>
              ))}
            </div>
          )}

          {claim.supplementaryAnswer && (
            <div className="rounded-lg border border-primary-100 bg-primary-50/50 p-3 text-sm">
              <p className="text-xs font-semibold text-primary-800">Supplementary Answer</p>
              <p dir="auto" className="mt-0.5 text-neutral-900">{claim.supplementaryAnswer}</p>
            </div>
          )}

          {claim.evidencePhotos?.length > 0 && (
            <div className="border-t border-neutral-100 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Supporting Evidence Photos
              </p>
              <div className="flex flex-wrap gap-2">
                {claim.evidencePhotos.map((p, idx) => (
                  <a key={idx} href={p.url} target="_blank" rel="noreferrer">
                    <img
                      src={p.thumbUrl || p.url}
                      alt={p.alt || `Evidence ${idx + 1}`}
                      className="h-20 w-20 rounded-lg border border-neutral-200 object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </Card>

        {claim.privateClues && (
          <Card className="border-primary-200 bg-primary-50/30 p-5 space-y-3">
            <div className="flex items-center gap-2 text-primary-800">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <h2 className="text-base font-bold text-neutral-900">Your Private Clues (Hidden from Claimant)</h2>
            </div>
            <p className="text-xs text-neutral-600">
              Compare the claimant&apos;s details against your stored verification clues before deciding.
            </p>
            <ul className="space-y-2">
              {claim.privateClues.map((clue, idx) => (
                <li key={idx} dir="auto" className="rounded-lg border border-primary-100 bg-white p-3 text-sm text-neutral-900">
                  {clue}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {/* Decision Actions */}
      {(canFinderDecide || canWithdraw || canDispute) && (
        <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-neutral-700">
            {canFinderDecide
              ? 'Ready to decide on this claim or need more detail?'
              : canDispute
              ? 'Believe this rejection was a mistake? You may dispute once within 7 days.'
              : 'You can withdraw this claim if you no longer wish to proceed.'}
          </div>
          <div className="flex flex-wrap gap-2">
            {canFinderDecide && (
              <>
                <Button variant="secondary" onClick={() => setInfoModal(true)}>
                  Request More Info
                </Button>
                <Button variant="found" onClick={() => setAcceptModal(true)}>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Accept Claim
                </Button>
                <Button variant="danger" onClick={() => setRejectModal(true)}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  Reject
                </Button>
                <Button variant="ghost" onClick={() => setEscalateModal(true)}>
                  <AlertTriangle className="h-4 w-4 text-warning-600" aria-hidden="true" />
                  Escalate
                </Button>
              </>
            )}
            {canDispute && (
              <Button variant="warning" onClick={() => setDisputeModal(true)}>
                Dispute Rejection
              </Button>
            )}
            {canWithdraw && (
              <Button variant="secondary" onClick={() => setWithdrawConfirm(true)}>
                Withdraw Claim
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* History Timeline */}
      <Card className="p-5">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Claim History</h2>
        <ClaimTimeline history={claim.history} />
      </Card>

      {/* Modals */}
      <Modal open={infoModal} onClose={() => setInfoModal(false)} title="Request More Information">
        <div className="space-y-4">
          <Textarea
            label="What detail should the claimant clarify?"
            required
            rows={3}
            maxLength={500}
            value={infoMessage}
            onChange={(e) => setInfoMessage(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setInfoModal(false)}>Cancel</Button>
            <Button
              loading={busy}
              disabled={infoMessage.trim().length < 3}
              onClick={() =>
                runAction(
                  () => claimsApi.requestInfo(claim.id, infoMessage.trim()),
                  'Information request sent.',
                  () => {
                    setInfoModal(false);
                    setInfoMessage('');
                  }
                )
              }
            >
              Send Request
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={acceptModal} onClose={() => setAcceptModal(false)} title="Accept Ownership Claim">
        <div className="space-y-4">
          <p className="text-sm text-neutral-600">
            Accepting this claim will open a private chat with the claimant and automatically reject any
            other open claims on this listing.
          </p>
          <Textarea
            label="Optional note"
            rows={2}
            maxLength={500}
            value={acceptNote}
            onChange={(e) => setAcceptNote(e.target.value)}
            placeholder="e.g. Your description matched perfectly."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAcceptModal(false)}>Cancel</Button>
            <Button
              variant="found"
              loading={busy}
              onClick={() =>
                runAction(
                  () => claimsApi.accept(claim.id, acceptNote.trim()),
                  'Claim accepted! Private chat is now open.',
                  () => setAcceptModal(false)
                )
              }
            >
              Confirm Accept
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={rejectModal} onClose={() => setRejectModal(false)} title="Reject Claim">
        <div className="space-y-4">
          <Select label="Rejection reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}>
            {REJECTION_REASONS.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </Select>
          <Textarea
            label="Optional note"
            rows={3}
            maxLength={500}
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="Explain politely why the details did not match (never reveal your private clues)."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectModal(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={() =>
                runAction(
                  () => claimsApi.reject(claim.id, { reasonCategory: rejectReason, note: rejectNote.trim() }),
                  'Claim rejected.',
                  () => setRejectModal(false)
                )
              }
            >
              Reject Claim
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={disputeModal} onClose={() => setDisputeModal(false)} title="Dispute Rejection">
        <div className="space-y-4">
          <p className="text-sm text-neutral-600">
            Explain why you believe this claim should be reviewed by a moderator (min 10 chars).
          </p>
          <Textarea
            label="Dispute reason"
            required
            rows={3}
            maxLength={500}
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDisputeModal(false)}>Cancel</Button>
            <Button
              variant="warning"
              loading={busy}
              disabled={disputeReason.trim().length < 10}
              onClick={() =>
                runAction(
                  () => claimsApi.dispute(claim.id, disputeReason.trim()),
                  'Dispute submitted to moderators.',
                  () => setDisputeModal(false)
                )
              }
            >
              Submit Dispute
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={escalateModal} onClose={() => setEscalateModal(false)} title="Escalate Suspicious Claim">
        <div className="space-y-4">
          <Textarea
            label="Reason for escalating to moderators"
            required
            rows={3}
            maxLength={500}
            value={escalateReason}
            onChange={(e) => setEscalateReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEscalateModal(false)}>Cancel</Button>
            <Button
              variant="warning"
              loading={busy}
              disabled={escalateReason.trim().length < 10}
              onClick={() =>
                runAction(
                  () => claimsApi.escalate(claim.id, escalateReason.trim()),
                  'Claim escalated to moderators.',
                  () => setEscalateModal(false)
                )
              }
            >
              Escalate
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={withdrawConfirm}
        onClose={() => setWithdrawConfirm(false)}
        onConfirm={() =>
          runAction(() => claimsApi.withdraw(claim.id), 'Claim withdrawn.', () => setWithdrawConfirm(false))
        }
        title="Withdraw claim?"
        message="Are you sure you want to withdraw this claim? You can submit at most 2 re-claims on the same listing."
        confirmLabel="Withdraw"
        loading={busy}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="claim"
        targetId={claim.id}
        targetLabel={`claim on ${claim.listing?.title}`}
      />
    </div>
  );
}
