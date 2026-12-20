import { useState, useMemo, useEffect } from 'react';
import { X, Trash2, Search, Plus } from 'lucide-react';
import type { ChatThread } from '../types.ts';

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
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Chat history">
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        className="h-full flex-1 bg-black/55 backdrop-blur-[2px]"
        aria-label="Close history"
      />

      {/* Drawer */}
      <aside className="flex h-full w-full max-w-[340px] flex-col border-l border-white/12 bg-[#0D0F16]">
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

        <div className="silk-scroll flex-1 overflow-y-auto px-2 py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[#8D97A8]">
              {threads.length === 0
                ? 'Your saved conversations will appear here.'
                : 'No chats match your search.'}
            </div>
          ) : (
            <ul className="space-y-1">
              {filtered.map((thread) => {
                const isActive = thread.id === activeThreadId;
                const questionCount = thread.messages.filter((m) => m.role === 'user').length;
                return (
                  <li key={thread.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectThread(thread.id);
                        onClose();
                      }}
                      className={`min-w-0 flex-1 cursor-pointer rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
                        isActive
                          ? 'bg-[#171A24] text-[#F8FAFC]'
                          : 'text-[#C5CEDB] hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div className="truncate text-sm font-medium">{thread.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#7E8798] tabular-nums">
                        <span>{formatRelative(thread.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {questionCount} {questionCount === 1 ? 'question' : 'questions'}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteThread(thread.id)}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#7E8798] opacity-60 transition-colors hover:bg-white/8 hover:text-[#FCA5A5] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
                      aria-label={`Delete ${thread.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
