import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { conversationsApi } from '../../api/conversations';
import { useToast } from '../../context/ToastContext';
import { COPY } from '../../content/copy';
import { extractApiError } from '../../utils/formatters';
import { detectPossibleContactInText } from '../../utils/validators';
import { Button, Modal, SafetyBanner, Textarea } from '../ui';

export function InquiryModal({ open, onClose, listing }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [body, setBody] = useState('');
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submitMessage = async (confirmContactShare = false) => {
    setError('');
    if (!body.trim()) {
      setError('Please enter a message.');
      return;
    }
    if (!confirmContactShare && detectPossibleContactInText(body)) {
      setNeedsConfirm(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await conversationsApi.startInquiry(listing.id, {
        body: body.trim(),
        confirmContactShare,
      });
      toast.success('Inquiry sent.');
      onClose();
      navigate(`/messages/${res.conversation.id}`);
    } catch (err) {
      const hasContactCode = err?.response?.data?.error?.details?.some(
        (d) => d.code === 'CONTACT_WARNING'
      );
      if (hasContactCode) {
        setNeedsConfirm(true);
      } else {
        setError(extractApiError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Send Private Inquiry">
      <div className="space-y-4">
        <SafetyBanner dismissible={false} />
        <p className="text-xs text-neutral-600">
          Sending an inquiry regarding <strong className="text-neutral-900">{listing?.title}</strong>.
          Your email and phone number are never shared unless you type them.
        </p>

        {error && (
          <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
            {error}
          </div>
        )}

        <Textarea
          label="Message"
          required
          maxLength={1000}
          rows={4}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setNeedsConfirm(false);
          }}
          placeholder="Ask a clarifying question about the listing..."
          hint={`${body.length} / 1000 characters`}
        />

        {needsConfirm && (
          <div role="alert" className="rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-700 space-y-2">
            <p className="font-semibold">{COPY.safety.contactShareWarning}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="warning" loading={submitting} onClick={() => submitMessage(true)}>
                Send anyway
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setNeedsConfirm(false)}>
                Edit message
              </Button>
            </div>
          </div>
        )}

        {!needsConfirm && (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button loading={submitting} onClick={() => submitMessage(false)}>
              Send Inquiry
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
