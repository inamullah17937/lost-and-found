import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCheck, Flag, Send } from 'lucide-react';
import { Badge, Button, SafetyBanner } from '../ui';
import { ReportModal } from '../listings/ReportModal';
import { COPY } from '../../content/copy';
import { formatAbsoluteTime, formatRelativeTime } from '../../utils/formatters';
import { detectPossibleContactInText } from '../../utils/validators';

export function MessageThread({
  conversation,
  messages = [],
  currentUserId,
  onSend,
  onToggleBlock,
  sending,
}) {
  const [body, setBody] = useState('');
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation?.id]);

  const handleAttemptSend = async (confirmContactShare = false) => {
    const trimmed = body.trim();
    if (!trimmed) return;
    if (!confirmContactShare && detectPossibleContactInText(trimmed)) {
      setNeedsConfirm(true);
      return;
    }
    const result = await onSend(trimmed, confirmContactShare);
    if (result === 'CONTACT_WARNING') {
      setNeedsConfirm(true);
      return;
    }
    if (result) {
      setBody('');
      setNeedsConfirm(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAttemptSend(false);
    }
  };

  if (!conversation) return null;

  const otherSuspended = conversation.counterpart?.status && conversation.counterpart.status !== 'active';
  const disabledSend = conversation.isBlocked || conversation.isReadOnly || otherSuspended;

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/messages"
            aria-label="Back to conversations"
            className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100 md:hidden"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm sm:text-base font-bold text-neutral-900">
                {conversation.counterpart?.displayName || 'Member'}
              </h2>
              <Badge tone="blue">{conversation.context === 'claim' ? 'Claim chat' : 'Inquiry'}</Badge>
            </div>
            {conversation.listing && (
              <Link
                to={`/listings/${conversation.listing.slug}`}
                className="block truncate text-xs text-primary-700 hover:underline"
              >
                {conversation.listing.title}
              </Link>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {conversation.claimId && (
            <Link to={`/claims/${conversation.claimId}`}>
              <Button size="sm" variant="secondary">
                View Claim
              </Button>
            </Link>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={onToggleBlock}
            title={conversation.isBlockedByMe ? 'Unblock conversation' : 'Block conversation'}
          >
            <Ban className="h-4 w-4 text-neutral-600" aria-hidden="true" />
            <span className="hidden sm:inline">{conversation.isBlockedByMe ? 'Unblock' : 'Block'}</span>
          </Button>
        </div>
      </div>

      {/* Pinned safety banner */}
      <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-2.5">
        <SafetyBanner />
        {otherSuspended && (
          <p className="mt-2 rounded-lg bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700">
            This member&apos;s account is currently suspended or deactivated. New messages cannot be sent.
          </p>
        )}
        {conversation.isReadOnly && (
          <p className="mt-2 rounded-lg bg-neutral-200 px-3 py-2 text-xs font-medium text-neutral-700">
            This conversation is read-only because the listing was closed over 14 days ago.
          </p>
        )}
        {conversation.isBlocked && (
          <p className="mt-2 rounded-lg bg-danger-50 px-3 py-2 text-xs font-medium text-danger-700">
            This conversation is blocked. New messages cannot be sent.
          </p>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-3 bg-neutral-50 p-4">
        {messages.map((m) => {
          const isMine = String(m.senderId) === String(currentUserId);
          return (
            <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
              <div className="group flex items-end gap-1.5 max-w-[85%] sm:max-w-[75%]">
                {!isMine && (
                  <button
                    type="button"
                    onClick={() => setReportTarget({ id: m.id, preview: m.body })}
                    aria-label="Report message"
                    title="Report message"
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-danger-600 transition cursor-pointer"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <div
                  dir="auto"
                  className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words shadow-sm ${
                    isMine
                      ? 'bg-primary-600 text-white rounded-br-sm'
                      : 'bg-white text-neutral-900 border border-neutral-200 rounded-bl-sm'
                  }`}
                >
                  {m.body}
                </div>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-400">
                <time dateTime={m.createdAt} title={formatAbsoluteTime(m.createdAt)}>
                  {formatRelativeTime(m.createdAt)}
                </time>
                {isMine && (
                  <span className="inline-flex items-center gap-0.5" title={m.readAt ? 'Read' : 'Sent'}>
                    <CheckCheck
                      className={`h-3.5 w-3.5 ${m.readAt ? 'text-primary-600' : 'text-neutral-400'}`}
                      aria-hidden="true"
                    />
                    <span>{m.readAt ? 'Read' : 'Sent'}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-neutral-200 bg-white p-3 sm:p-4">
        {needsConfirm && (
          <div role="alert" className="mb-3 rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-700 space-y-2">
            <p className="font-semibold">{COPY.safety.contactShareWarning}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="warning" loading={sending} onClick={() => handleAttemptSend(true)}>
                Send anyway
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setNeedsConfirm(false)}>
                Edit message
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="chat-composer" className="sr-only">
              Write a message
            </label>
            <textarea
              id="chat-composer"
              dir="auto"
              rows={2}
              maxLength={1000}
              disabled={disabledSend || sending}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setNeedsConfirm(false);
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                disabledSend
                  ? 'Messaging is unavailable in this conversation.'
                  : 'Type a message... (Enter to send, Shift+Enter for new line)'
              }
              className="block w-full resize-none rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 placeholder-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200 disabled:bg-neutral-100"
            />
            <div className="mt-1 flex justify-between text-[11px] text-neutral-400">
              <span>Enter to send · Shift+Enter newline</span>
              <span>{body.length} / 1000</span>
            </div>
          </div>
          <Button
            onClick={() => handleAttemptSend(false)}
            disabled={disabledSend || !body.trim()}
            loading={sending}
            aria-label="Send message"
            className="mb-5"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
      </div>

      <ReportModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="message"
        targetId={reportTarget?.id}
        targetLabel="this message"
      />
    </div>
  );
}
