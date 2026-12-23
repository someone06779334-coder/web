import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  X,
  MessageCircle,
  Search,
  ArrowLeft,
  Send,
  Copy,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { WebChatIdentity } from './NameGateScreen.tsx';

export interface WebChatMessage {
  id: string;
  roomId: string;
  fromKey: string;
  fromName: string;
  toKey: string;
  text: string;
  createdAt: number;
}

export interface DirectoryUser {
  key: string;
  uid?: string;
  name: string;
  online: boolean;
  lastMessageText: string | null;
  lastMessageAt: number;
  lastFromMe: boolean;
}

interface WebChatDrawerProps {
  open: boolean;
  onClose: () => void;
  identity: WebChatIdentity;
  connected: boolean;
  onlineKeys: Set<string>;
  unreadByKey: Record<string, number>;
  activePartnerKey: string | null;
  onActivePartnerChange: (partnerKey: string | null) => void;
  incomingMessage: WebChatMessage | null;
  typingFromKey: Record<string, boolean>;
  onSendMessage: (toName: string, text: string, id: string) => boolean;
  onSendTyping: (toKey: string, isTyping: boolean) => void;
  onChangeName: () => void;
  directoryVersion?: number;
}

function formatMsgTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function WebChatDrawer({
  open,
  onClose,
  identity,
  connected,
  onlineKeys,
  unreadByKey,
  activePartnerKey,
  onActivePartnerChange,
  incomingMessage,
  typingFromKey,
  onSendMessage,
  onSendTyping,
  onChangeName,
  directoryVersion = 0,
}: WebChatDrawerProps) {
  const [directory, setDirectory] = useState<DirectoryUser[]>([]);
  const [loadingDir, setLoadingDir] = useState(false);
  const [targetInput, setTargetInput] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const [partner, setPartner] = useState<{ key: string; name: string } | null>(null);
  const [messages, setMessages] = useState<WebChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [uidCopied, setUidCopied] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const draftInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const myUid = identity.uid || identity.key;

  const fetchDirectory = async () => {
    setLoadingDir(true);
    try {
      const res = await fetch('/api/webchat/directory', {
        headers: { Authorization: `Bearer ${identity.token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { users?: DirectoryUser[] };
      if (Array.isArray(data.users)) {
        setDirectory(data.users);
      }
    } finally {
      setLoadingDir(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void fetchDirectory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, identity.token, directoryVersion]);

  // Open chat thread whenever activePartnerKey changes
  useEffect(() => {
    if (!open || !activePartnerKey) {
      if (!activePartnerKey) {
        setPartner(null);
        setMessages([]);
      }
      return;
    }

    let cancelled = false;
    setLoadingMsgs(true);
    setSendError('');

    fetch(`/api/webchat/messages?with=${encodeURIComponent(activePartnerKey)}`, {
      headers: { Authorization: `Bearer ${identity.token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load messages.');
        return (await res.json()) as {
          partner?: { key: string; name: string };
          messages?: WebChatMessage[];
        };
      })
      .then((data) => {
        if (cancelled) return;
        if (data.partner) setPartner({ key: data.partner.key, name: data.partner.name });
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      })
      .catch(() => {
        if (!cancelled) setSendError('Could not load conversation.');
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activePartnerKey, identity.token]);

  // Live incoming message reconciliation (idempotent by ID)
  useEffect(() => {
    if (!incomingMessage) return;

    const msgPartnerKey =
      incomingMessage.fromKey === identity.key
        ? incomingMessage.toKey
        : incomingMessage.fromKey;

    if (open && activePartnerKey === msgPartnerKey) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === incomingMessage.id)) return prev;
        return [...prev, incomingMessage];
      });
    }

    if (open) {
      setDirectory((prev) => {
        const exists = prev.some((u) => u.key === msgPartnerKey);
        if (!exists) {
          void fetchDirectory();
          return prev;
        }
        return prev
          .map((u) =>
            u.key === msgPartnerKey
              ? {
                  ...u,
                  lastMessageText: incomingMessage.text,
                  lastMessageAt: incomingMessage.createdAt,
                  lastFromMe: incomingMessage.fromKey === identity.key,
                }
              : u
          )
          .sort((a, b) => b.lastMessageAt - a.lastMessageAt);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingMessage]);

  // Auto-scroll to bottom of active chat
  useEffect(() => {
    if (!open || !partner) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, partner, typingFromKey]);

  // Only auto-focus message input on desktop so mobile keyboard doesn't cover the thread
  useEffect(() => {
    if (!open || !partner) return;
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches) {
      draftInputRef.current?.focus();
    }
  }, [open, partner]);

  const handleLookupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = targetInput.trim();
    if (!q) return;
    setLookupError('');
    setLookingUp(true);
    try {
      const res = await fetch('/api/webchat/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${identity.token}`,
        },
        body: JSON.stringify({ targetName: q }),
      });
      const data = (await res.json()) as {
        found?: boolean;
        key?: string;
        name?: string;
        error?: string;
      };
      if (!res.ok || !data.key || !data.name) {
        setLookupError(
          data.error || `No user with UID "${q}" found.`
        );
        return;
      }
      setTargetInput('');
      setPartner({ key: data.key, name: data.name });
      onActivePartnerChange(data.key);
    } catch {
      setLookupError('Network error. Please try again.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!partner) return;
    onSendTyping(partner.key, val.trim().length > 0);
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      onSendTyping(partner.key, false);
      typingTimerRef.current = null;
    }, 1500);
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!partner) return;
    const text = draft.trim();
    if (!text) return;

    const msgId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const sent = onSendMessage(partner.name, text, msgId);
    if (!sent) {
      setSendError('Connecting to Web chat… please try again in a second.');
      return;
    }

    setSendError('');
    setDraft('');
    onSendTyping(partner.key, false);
    // Optimistically show message right away (deduplicated when server echoes back)
    const roomId = [identity.key, partner.key].sort().join('::');
    setMessages((prev) => [
      ...prev,
      {
        id: msgId,
        roomId,
        fromKey: identity.key,
        fromName: identity.name,
        toKey: partner.key,
        text,
        createdAt: Date.now(),
      },
    ]);
  };

  if (!open) return null;

  const partnerOnline = partner ? onlineKeys.has(partner.key) : false;
  const partnerTyping = partner ? Boolean(typingFromKey[partner.key]) : false;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Web chat"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="silk-weave-in relative z-10 flex h-[100dvh] w-full max-w-full flex-col overflow-x-hidden border-l-0 border-[#FF3B5C]/35 bg-[#0D0F17]/98 shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.92)] backdrop-blur-md sm:h-full sm:max-w-md sm:border-l">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5">
          <div className="flex min-w-0 items-center gap-2">
            {partner ? (
              <button
                type="button"
                onClick={() => onActivePartnerChange(null)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white sm:h-7 sm:w-7"
                aria-label="Back to people"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <MessageCircle className="h-4 w-4 shrink-0 text-[#FF5C7A]" />
            )}
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold tracking-tight text-[#F8FAFC]">
                {partner ? partner.name : 'Web chat'}
              </h2>
              <p className="flex items-center gap-1.5 text-[11px] text-[#98A2B3]">
                {partner ? (
                  <>
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        partnerOnline ? 'bg-emerald-400' : 'bg-[#64748B]'
                      }`}
                    />
                    <span>{partnerTyping ? 'typing…' : partnerOnline ? 'Online' : 'Offline'}</span>
                  </>
                ) : (
                  <>
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        connected ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    <span className="truncate font-mono text-[#F5BE6B]">UID {myUid}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!partner && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(myUid);
                  setUidCopied(true);
                  window.setTimeout(() => setUidCopied(false), 1500);
                }}
                title="Copy your UID"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 px-2 py-1 text-[11px] text-[#CBD5E1] transition-colors hover:border-[#E8A33D]/55 hover:text-[#F5BE6B]"
              >
                {uidCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>{uidCopied ? 'Copied' : 'Copy UID'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white sm:h-7 sm:w-7"
              aria-label="Close Web chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* View 1: Enter someone's name + People Directory */}
        {!partner ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <form
              onSubmit={handleLookupSubmit}
              className="shrink-0 border-b border-white/10 p-4"
            >
              <label
                htmlFor="webchat-lookup-input"
                className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
              >
                Friend&apos;s 6-digit UID
              </label>
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7E8799]" />
                  <input
                    id="webchat-lookup-input"
                    type="text"
                    value={targetInput}
                    onChange={(e) => {
                      setTargetInput(e.target.value);
                      if (lookupError) setLookupError('');
                    }}
                    placeholder="Enter 6-digit UID (e.g. 482913)"
                    className="w-full rounded-xl border border-white/16 bg-[#090B12] py-2 pr-3 pl-9 font-mono text-base text-[#F8FAFC] placeholder:font-sans placeholder:text-[#6B7280] focus:border-[#FF3B5C] focus:outline-none sm:text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookingUp || !targetInput.trim()}
                  className={`cursor-pointer shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2 ${
                    !lookingUp && targetInput.trim()
                      ? 'bg-[#FF2D55] text-white hover:bg-[#FF3B5C]'
                      : 'cursor-not-allowed bg-white/8 text-[#6B7280]'
                  }`}
                >
                  {lookingUp ? '…' : 'Chat'}
                </button>
              </div>
              {lookupError && (
                <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-[#FF3B5C]/40 bg-[#220B12] px-2.5 py-1.5 text-[11px] text-[#FCA5A5]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{lookupError}</span>
                </div>
              )}
            </form>

            <div className="silk-scroll flex-1 overflow-y-auto px-3 py-3">
              <p className="mb-2 px-1 text-[11px] font-medium uppercase tracking-wider text-[#7E8799]">
                Recent chats ({directory.length})
              </p>

              {loadingDir && directory.length === 0 ? (
                <div className="flex justify-center py-8 text-[#7E8799]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : directory.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs leading-relaxed text-[#7E8799]">
                  Share your UID (<span className="font-mono font-semibold text-[#F5BE6B]">{myUid}</span>) or enter someone else&apos;s 6-digit UID above to start chatting.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {directory.map((u) => {
                    const isOnline = onlineKeys.has(u.key) || u.online;
                    const unread = unreadByKey[u.key] ?? 0;
                    return (
                      <li key={u.key}>
                        <button
                          type="button"
                          onClick={() => {
                            setPartner({ key: u.key, name: u.name });
                            onActivePartnerChange(u.key);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-white/8 bg-[#121521]/90 px-3 py-2.5 text-left transition-colors hover:border-[#FF3B5C]/45 hover:bg-[#171A29]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  isOnline ? 'bg-emerald-400' : 'bg-[#475569]'
                                }`}
                              />
                              <span className="truncate text-sm font-medium text-[#F8FAFC]">
                                {u.name}
                              </span>
                            </div>
                            {u.lastMessageText && (
                              <p className="mt-0.5 truncate pl-4 text-xs text-[#98A2B3]">
                                {u.lastFromMe ? 'You: ' : ''}
                                {u.lastMessageText}
                              </p>
                            )}
                          </div>
                          {unread > 0 && (
                            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FF2D55] px-1.5 font-mono text-[10px] font-bold text-white">
                              {unread}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : (
          /* View 2: Live 1-on-1 chat conversation */
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="silk-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
              {loadingMsgs ? (
                <div className="flex justify-center py-8 text-[#7E8799]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#7E8799]">
                  Say hi to <strong className="text-[#E8ECF2]">{partner.name}</strong>! Messages arrive live in real time.
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.fromKey === identity.key;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words [overflow-wrap:anywhere] ${
                          mine
                            ? 'rounded-br-sm border border-[#FF3B5C]/45 bg-[#FF2D55]/22 text-[#FFF1F4]'
                            : 'rounded-bl-sm border border-white/12 bg-[#161925] text-[#E8ECF2]'
                        }`}
                      >
                        {m.text}
                      </div>
                      <span className="mt-0.5 px-1 text-[10px] text-[#64748B]">
                        {formatMsgTime(m.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
              {partnerTyping && (
                <div className="text-xs italic text-[#98A2B3]">
                  {partner.name} is typing…
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {sendError && (
              <div className="mx-4 mb-2 rounded-lg border border-amber-400/40 bg-amber-950/40 px-3 py-1.5 text-[11px] text-amber-200">
                {sendError}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#0A0C12] px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                ref={draftInputRef}
                type="text"
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                placeholder={`Message ${partner.name}…`}
                maxLength={1500}
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#121521] px-3.5 py-2.5 text-base text-[#F8FAFC] placeholder:text-[#6B7280] focus:border-[#FF3B5C] focus:outline-none sm:py-2 sm:text-sm"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-9 sm:w-9 ${
                  draft.trim()
                    ? 'cursor-pointer bg-[#FF2D55] text-white hover:bg-[#FF3B5C]'
                    : 'cursor-not-allowed bg-white/8 text-[#64748B]'
                }`}
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
}
