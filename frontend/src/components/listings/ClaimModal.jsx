import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { claimsApi } from '../../api/claims';
import { usersApi } from '../../api/users';
import { useToast } from '../../context/ToastContext';
import { COPY } from '../../content/copy';
import { extractApiError, extractFieldErrors } from '../../utils/formatters';
import { Button, FileDropzone, Input, Modal, SafetyBanner, Select, Textarea } from '../ui';

export function ClaimModal({ open, onClose, listing, onSuccess }) {
  const toast = useToast();
  const navigate = useNavigate();

  const isOffer = listing?.type === 'lost';
  const [statement, setStatement] = useState('');
  const [nonPublicMarks, setNonPublicMarks] = useState('');
  const [nonPublicContents, setNonPublicContents] = useState('');
  const [lostListingId, setLostListingId] = useState('');
  const [myLostListings, setMyLostListings] = useState([]);
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setStatement('');
    setNonPublicMarks('');
    setNonPublicContents('');
    setLostListingId('');
    setEvidenceFiles([]);
    setError('');
    setFieldErrors({});
  }, [open, listing?.id]);

  useEffect(() => {
    if (!open || isOffer) return;
    usersApi
      .getMyListings({ status: 'active', limit: 20 })
      .then((res) => {
        const items = (res?.data?.items || []).filter((l) => l.type === 'lost');
        setMyLostListings(items);
      })
      .catch(() => {});
  }, [open, isOffer]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    if (statement.trim().length < 20) {
      setFieldErrors({ statement: 'Please write at least 20 characters explaining why this item is yours.' });
      return;
    }
    if (!nonPublicMarks.trim()) {
      setFieldErrors({ nonPublicMarks: 'Please describe at least one non-public identifying detail.' });
      return;
    }

    const answers = [
      { prompt: 'Non-public marks, engraving, or serial fragment', answer: nonPublicMarks.trim() },
    ];
    if (nonPublicContents.trim()) {
      answers.push({ prompt: 'Contents, lock screen, or inside details', answer: nonPublicContents.trim() });
    }

    setSubmitting(true);
    try {
      const claim = await claimsApi.create(
        listing.id,
        {
          statement: statement.trim(),
          answers,
          lostListingId: lostListingId || null,
        },
        evidenceFiles.map((x) => x.file)
      );
      toast.success(isOffer ? 'Offer submitted privately.' : 'Claim submitted privately.');
      onClose();
      if (onSuccess) onSuccess(claim);
      else navigate(`/claims/${claim.id}`);
    } catch (err) {
      setError(extractApiError(err));
      setFieldErrors(extractFieldErrors(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isOffer ? 'I found this item (Submit offer)' : 'This is mine (Submit ownership claim)'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <SafetyBanner dismissible={false} />

        <div className="rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs font-medium text-warning-700">
          {COPY.safety.claimWarning}
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700">
          <p className="font-semibold text-neutral-900">Listing summary: {listing?.title}</p>
          <p className="mt-1 line-clamp-3">{listing?.description}</p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
            {error}
          </div>
        )}

        <Textarea
          label={isOffer ? 'Describe where and how you found this item' : 'Why is this item yours?'}
          required
          rows={4}
          minLength={20}
          maxLength={1000}
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          error={fieldErrors.statement}
          placeholder={
            isOffer
              ? 'Describe the condition and non-public details of the item you found (20 to 1000 chars)...'
              : 'Explain when/where you lost it and why it belongs to you (20 to 1000 chars)...'
          }
        />

        <Input
          label="Non-public identifying details (marks, contents, serial fragment, lock screen)"
          required
          maxLength={300}
          value={nonPublicMarks}
          onChange={(e) => setNonPublicMarks(e.target.value)}
          error={fieldErrors.nonPublicMarks}
          placeholder="e.g. Tiny scratch near clasp, blue gym card inside, initials on tag"
        />

        <Input
          label="Additional private detail (optional)"
          maxLength={300}
          value={nonPublicContents}
          onChange={(e) => setNonPublicContents(e.target.value)}
          placeholder="Any other detail only the real owner/finder would know"
        />

        {!isOffer && myLostListings.length > 0 && (
          <Select
            label="Link one of your active lost reports (optional)"
            value={lostListingId}
            onChange={(e) => setLostListingId(e.target.value)}
          >
            <option value="">None</option>
            {myLostListings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </Select>
        )}

        <FileDropzone
          label="Supporting evidence photos (optional, max 3 — visible only to participants & moderators)"
          maxFiles={3}
          items={evidenceFiles}
          onChange={setEvidenceFiles}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isOffer ? 'Submit Offer' : 'Submit Claim'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
