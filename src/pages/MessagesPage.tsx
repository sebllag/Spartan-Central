import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, Flag, Send } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { ReportModal, WorkspaceShell } from '../components/Layout';

interface ConversationSummary {
  id: string;
  type: string;
  title: string;
  isBlocked: boolean;
  lastMessage: string;
  unreadCount: number;
  participants: Array<{ id: string; name: string; username: string }>;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  createdAt: string;
}

export function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('c'));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeBlocked, setActiveBlocked] = useState(false);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    const res = await apiRequest<{ conversations: ConversationSummary[] }>('/api/conversations');
    setConversations(res.conversations);
    if (!selectedId && res.conversations[0]) {
      setSelectedId(res.conversations[0].id);
    }
  }, [selectedId]);

  const loadMessages = useCallback(async (convId: string) => {
    setError('');
    try {
      const res = await apiRequest<{
        conversation: { isBlocked: boolean };
        messages: ChatMessage[];
      }>(`/api/conversations/${encodeURIComponent(convId)}/messages`);
      setMessages(res.messages);
      setActiveBlocked(res.conversation.isBlocked);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) {
      void loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setError('');
    if (!body.trim()) {
      setError('Message cannot be empty.');
      return;
    }
    try {
      await apiRequest(`/api/conversations/${encodeURIComponent(selectedId)}/messages`, {
        method: 'POST',
        body: { body },
      });
      setBody('');
      await Promise.all([loadMessages(selectedId), loadConversations()]);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const toggleBlock = async () => {
    if (!selectedId) return;
    await apiRequest(`/api/conversations/${encodeURIComponent(selectedId)}/block`, {
      method: 'POST',
      body: { block: !activeBlocked },
    });
    await Promise.all([loadMessages(selectedId), loadConversations()]);
  };

  const activeConv = conversations.find((c) => c.id === selectedId);

  return (
    <WorkspaceShell title="Messages" subtitle="Direct, project, skill exchange, and collaboration group conversations.">
      <div className="grid lg:grid-cols-12 rounded-xl border border-slate-200 bg-white overflow-hidden min-h-[560px]">
        {/* Conversation List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h2 className="font-display text-sm font-bold text-slate-900">Conversations ({conversations.length})</h2>
          </div>
          {conversations.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No conversations yet. Message a student from any service or project page.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedId(c.id);
                  setSearchParams({ c: c.id });
                }}
                className={`w-full text-left p-4 hover:bg-slate-50 transition-colors ${
                  selectedId === c.id ? 'bg-slate-100' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 truncate">{c.title || 'Conversation'}</p>
                  {c.unreadCount > 0 && (
                    <span className="font-mono text-xs font-bold text-[#0055A2] tabular-nums">
                      {c.unreadCount} new
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {c.type.replace(/_/g, ' ')} · {c.participants.map((p) => p.name).join(', ')}
                </p>
                {c.lastMessage && (
                  <p className="mt-1 text-xs text-slate-600 truncate">{c.lastMessage}</p>
                )}
              </button>
            ))
          )}
        </div>

        {/* Message Thread */}
        <div className="lg:col-span-8 flex flex-col">
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              Select a conversation to read and send messages.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5 bg-slate-50">
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-slate-900 truncate">{activeConv.title}</h2>
                  <p className="text-xs text-slate-500 truncate">
                    {activeConv.participants.map((p) => p.name).join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleBlock}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>{activeBlocked ? 'Unblock Thread' : 'Block Thread'}</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[420px]">
                {messages.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">No messages yet. Start the conversation below.</p>
                ) : (
                  messages.map((m) => {
                    const isMe = m.senderId === user?.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                            isMe
                              ? 'bg-[#0055A2] text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-900'
                          }`}
                        >
                          <p className={`text-[11px] mb-1 ${isMe ? 'text-blue-100' : 'text-slate-500'}`}>
                            {m.senderName} · {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        </div>
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => setReportTarget(m.id)}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-600"
                          >
                            <Flag className="h-3 w-3" />
                            <span>Report</span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="border-t border-slate-200 p-4 space-y-2">
                {error && <p role="alert" className="text-xs font-medium text-rose-700">{error}</p>}
                {activeBlocked ? (
                  <p className="text-xs text-slate-500">This conversation is blocked. Unblock it to send messages.</p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Message body"
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Write a message to your SJSU peer..."
                      className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A]"
                    >
                      <Send className="h-4 w-4" />
                      <span>Send</span>
                    </button>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </div>

      <ReportModal
        open={Boolean(reportTarget)}
        contentType="MESSAGE"
        contentId={reportTarget || ''}
        onClose={() => setReportTarget(null)}
      />
    </WorkspaceShell>
  );
}
