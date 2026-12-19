import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { conversationsApi } from '../../api/conversations';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../context/NotificationContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../utils/formatters';
import { Card, ErrorState, Skeleton } from '../../components/ui';
import { ConversationList } from '../../components/chat/ConversationList';
import { MessageThread } from '../../components/chat/MessageThread';

export default function MessagesPage() {
  useDocumentTitle('Messages', 'Private in-app conversations.');
  const { conversationId } = useParams();
  const { user } = useAuth();
  const { refreshCounts } = useNotifications();
  const toast = useToast();

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadList = useCallback(async () => {
    try {
      const list = await conversationsApi.list();
      setConversations(list || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadThread = useCallback(
    async (convId, silent = false) => {
      if (!convId) {
        setActiveConv(null);
        setMessages([]);
        return;
      }
      if (!silent) setLoadingThread(true);
      try {
        const res = await conversationsApi.getMessages(convId, {});
        setActiveConv(res.conversation);
        setMessages(res.messages || []);
        refreshCounts();
      } catch (err) {
        if (!silent) toast.error(extractApiError(err));
      } finally {
        if (!silent) setLoadingThread(false);
      }
    },
    [refreshCounts, toast]
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    loadThread(conversationId, false);
    if (!conversationId) return undefined;
    // FR-MSG-05: Short poll every 10 seconds on open threads
    const timer = setInterval(() => {
      loadThread(conversationId, true);
      loadList();
    }, 10000);
    return () => clearInterval(timer);
  }, [conversationId, loadThread, loadList]);

  const handleSend = async (body, confirmContactShare) => {
    setSending(true);
    try {
      const msg = await conversationsApi.sendMessage(conversationId, {
        body,
        confirmContactShare,
      });
      setMessages((prev) => [...prev, msg]);
      loadList();
      return true;
    } catch (err) {
      const hasContactCode = err?.response?.data?.error?.details?.some(
        (d) => d.code === 'CONTACT_WARNING'
      );
      if (hasContactCode) return 'CONTACT_WARNING';
      toast.error(extractApiError(err));
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async () => {
    try {
      const res = await conversationsApi.toggleBlock(conversationId);
      toast.info(res.blocked ? 'Conversation blocked.' : 'Conversation unblocked.');
      loadThread(conversationId, true);
      loadList();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (error) return <ErrorState message={error} onRetry={loadList} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-neutral-900">Private Messages</h1>

      <Card className="grid h-[72vh] min-h-[480px] overflow-hidden md:grid-cols-3">
        {/* Conversation list (hidden on mobile when thread open) */}
        <div
          className={`border-r border-neutral-200 overflow-y-auto ${
            conversationId ? 'hidden md:block' : 'block'
          }`}
        >
          {loadingList ? (
            <div className="p-4 space-y-3">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : (
            <ConversationList conversations={conversations} activeId={conversationId} />
          )}
        </div>

        {/* Thread view */}
        <div className={`md:col-span-2 flex flex-col h-full overflow-hidden ${conversationId ? 'block' : 'hidden md:flex'}`}>
          {!conversationId ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-neutral-500">
              <MessageSquare className="mb-3 h-10 w-10 text-neutral-300" aria-hidden="true" />
              <p className="text-sm font-medium text-neutral-700">Select a conversation</p>
              <p className="mt-1 text-xs">Your in-app chats keep your email and phone number private.</p>
            </div>
          ) : loadingThread ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-12" />
              <Skeleton className="h-32" />
            </div>
          ) : (
            <MessageThread
              conversation={activeConv}
              messages={messages}
              currentUserId={user?.id}
              onSend={handleSend}
              onToggleBlock={handleToggleBlock}
              sending={sending}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
