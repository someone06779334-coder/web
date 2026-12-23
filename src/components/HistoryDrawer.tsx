import { useState, useMemo, useEffect } from 'react';
import {
  X,
  Trash2,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react';
import type { ChatMessage, ChatThread } from '../types.ts';
import { MarkdownAnswer } from './MarkdownAnswer.tsx';

function formatRelative(ts: number): string {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface QAPair {
  question: ChatMessage;
  answer: ChatMessage | null;
}

function buildQAPairs(messages: ChatMessage[]): QAPair[] {
  const pairs: QAPair[] = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role === 'user') {
      const next = messages[i + 1];
      const byParent = messages.find((m) => m.role === 'assistant' && m.parentId === msg.id);
      const answer = byParent ?? (next && next.role === 'assistant' ? next : null);
      pairs.push({ question: msg, answer });
    }
  }
  return pairs;
}

interface HistoryDrawerProps {
  open: boolean;
  threads: ChatThread[];
  activeThreadId: string | null;
  onClose: () => void;
  onSelectThread: (id: string) => void;
  onDeleteThread: (id: string) => void;
  onNewChat: () => void;
}

export function HistoryDrawer({
  open,
  threads,
  activeThreadId,
  onClose,
  onSelectThread,
  onDeleteThread,
  onNewChat,
}: HistoryDrawerProps) {
  const [query, setQuery] = useState('');
  const [expandedThreadId, setExpandedThreadId] = useState<string | null>(null);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...threads].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, query]);

  useEffect(() => {
    if (!open) {
      setPendingDelete(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingDelete) {
          e.stopPropagation();
          setPendingDelete(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, pendingDelete]);

  if (!open) return null;

  const handleToggleThread = (thread: ChatThread) => {
    if (expandedThreadId === thread.id) {
      setExpandedThreadId(null);
      setExpandedQuestionId(null);
      return;
    }
    const pairs = buildQAPairs(thread.messages);
    setExpandedThreadId(thread.id);
    // Open the first question's answer right away so tapping a history item shows the answer immediately
    setExpandedQuestionId(pairs[0]?.question.id ?? null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (expandedThreadId === pendingDelete.id) {
      setExpandedThreadId(null);
      setExpandedQuestionId(null);
    }
    onDeleteThread(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Chat history"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={() => {
          if (pendingDelete) {
            setPendingDelete(null);
          } else {
            onClose();
          }
        }}
        className="h-full flex-1 bg-black/55 backdrop-blur-[2px]"
        aria-label="Close history"
      />

      {/* Drawer */}
      <aside className="relative flex h-full w-full max-w-[380px] flex-col border-l border-white/12 bg-[#0D0F16]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">History</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onClose();
              }}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#E8A33D] transition-colors hover:bg-white/6 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
              aria-label="Close history drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-white/10 px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7E8798]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search past chats"
              className="w-full rounded-lg border border-white/10 bg-[#131620] py-2 pr-3 pl-9 text-base text-[#E8ECF2] placeholder:text-[#7E8798] focus:border-[#E8A33D]/60 focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div className="silk-scroll flex-1 overflow-y-auto px-2.5 py-2.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[#8D97A8]">
              {threads.length === 0
                ? 'Your saved conversations will appear here.'
                : 'No chats match your search.'}
            </div>
          ) : (
            <ul className="space-y-1.5">
              {filtered.map((thread) => {
                const isActive = thread.id === activeThreadId;
                const isExpanded = expandedThreadId === thread.id;
                const pairs = buildQAPairs(thread.messages);
                const questionCount = pairs.length;
                return (
                  <li
                    key={thread.id}
                    className={`rounded-xl border transition-colors ${
                      isExpanded
                        ? 'border-[#E8A33D]/35 bg-[#12151F]'
                        : isActive
                          ? 'border-white/12 bg-[#151822]'
                          : 'border-transparent bg-transparent hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="group flex items-center gap-1 p-1">
                      <button
                        type="button"
                        onClick={() => handleToggleThread(thread)}
                        aria-expanded={isExpanded}
                        className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
                      >
                        <span className="mt-0.5 shrink-0 text-[#8D97A8]">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-[#F5BE6B]" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-medium ${
                              isExpanded ? 'text-[#F8FAFC] break-words' : 'truncate text-[#D6DCE5]'
                            }`}
                          >
                            {thread.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#7E8798] tabular-nums">
                            <span>{formatRelative(thread.updatedAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {questionCount} {questionCount === 1 ? 'question' : 'questions'}
                            </span>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ id: thread.id, title: thread.title })
                        }
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#7E8798] opacity-70 transition-colors hover:bg-[#220B12] hover:text-[#FCA5A5] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
                        aria-label={`Delete ${thread.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-white/8 px-3 pt-2.5 pb-3">
                        {pairs.length === 0 ? (
                          <p className="text-xs text-[#8D97A8]">
                            No questions saved in this chat yet.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {pairs.map(({ question, answer }, idx) => {
                              const showAnswer =
                                pairs.length === 1 || expandedQuestionId === question.id;
                              const answerText = answer?.content?.trim() ?? '';
                              return (
                                <div
                                  key={question.id}
                                  className="overflow-hidden rounded-lg border border-white/8 bg-[#0B0D14]"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedQuestionId(
                                        showAnswer && pairs.length > 1 ? null : question.id
                                      )
                                    }
                                    aria-expanded={showAnswer}
                                    className="flex w-full cursor-pointer items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
                                  >
                                    <span className="mt-0.5 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#F5BE6B]">
                                      Q{pairs.length > 1 ? idx + 1 : ''}
                                    </span>
                                    <span className="min-w-0 flex-1 text-xs leading-relaxed text-[#F1F5F9] break-words">
                                      {question.content}
                                    </span>
                                    {pairs.length > 1 && (
                                      <span className="mt-0.5 shrink-0 text-[#7E8798]">
                                        {showAnswer ? (
                                          <ChevronDown className="h-3.5 w-3.5" />
                                        ) : (
                                          <ChevronRight className="h-3.5 w-3.5" />
                                        )}
                                      </span>
                                    )}
                                  </button>

                                  {showAnswer && (
                                    <div className="border-t border-white/8 bg-[#0E111A] px-3 py-2.5 text-xs leading-relaxed text-[#CBD5E1]">
                                      <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                                        Answer
                                      </div>
                                      {answer?.error ? (
                                        <p className="text-[#FCA5A5]">{answer.error}</p>
                                      ) : answerText ? (
                                        <div className="silk-scroll max-h-60 overflow-y-auto pr-1 text-[0.8rem]">
                                          <MarkdownAnswer content={answerText} />
                                        </div>
                                      ) : (
                                        <p className="italic text-[#7E8798]">
                                          No answer saved for this question.
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectThread(thread.id);
                              onClose();
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E8A33D]/40 bg-[#E8A33D]/10 px-3 py-1.5 text-xs font-medium text-[#F5BE6B] transition-colors hover:bg-[#E8A33D]/20 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
                          >
                            <span>Open full chat</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 2-step delete confirmation dialog inside the History drawer */}
        {pendingDelete && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-5 backdrop-blur-xs"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="history-delete-title"
            aria-describedby="history-delete-desc"
          >
            <div className="silk-weave-in w-full max-w-[300px] rounded-2xl border border-[#FF3B5C]/60 bg-[#10121B] p-5 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.95),0_0_30px_-12px_rgba(255,45,85,0.45)]">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FF3B5C]/40 bg-[#220B12] text-[#FF5C7A]">
                  <AlertTriangle className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="history-delete-title"
                    className="font-display text-sm font-semibold text-[#F8FAFC]"
                  >
                    You sure you want to delete this?
                  </h3>
                  <p
                    id="history-delete-desc"
                    className="mt-1 truncate text-xs text-[#98A2B3]"
                    title={pendingDelete.title}
                  >
                    {pendingDelete.title}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDelete(null)}
                  className="flex-1 cursor-pointer rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 cursor-pointer rounded-xl bg-[#FF2D55] px-3 py-2 text-xs font-semibold text-white shadow-[0_0_16px_-4px_rgba(255,45,85,0.75)] transition-colors hover:bg-[#FF3B5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5C7A]"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
