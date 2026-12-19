import React, { useState } from 'react';
import { reportsApi } from '../../api/reports';
import { useToast } from '../../context/ToastContext';
import { REPORT_REASONS } from '../../utils/constants';
import { extractApiError } from '../../utils/formatters';
import { Button, Modal, Select, Textarea } from '../ui';

export function ReportModal({ open, onClose, targetType, targetId, targetLabel }) {
  const toast = useToast();
  const [reason, setReason] = useState('spam');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await reportsApi.create({
        targetType,
        targetId,
        reason,
        description: description.trim(),
      });
      toast.success('Report submitted. Moderators will review it confidentially.');
      setDescription('');
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Report ${targetType}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-neutral-600">
          Reporting <strong className="text-neutral-900">{targetLabel || targetType}</strong>. Your
          identity as the reporter is never revealed to the reported member.
        </p>

        {error && (
          <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
            {error}
          </div>
        )}

        <Select label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)}>
          {REPORT_REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>

        <Textarea
          label="Additional details (optional)"
          maxLength={500}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain why you are reporting this content..."
        />

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            Submit Report
          </Button>
        </div>
      </form>
    </Modal>
  );
}
