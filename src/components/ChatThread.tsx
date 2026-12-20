import { memo, useState, useCallback } from 'react';
import { Check, Copy, ExternalLink, RotateCcw, AlertCircle } from 'lucide-react';
import type { ChatMessage, ResponseMode } from '../types.ts';
import { MarkdownAnswer } from './MarkdownAnswer.tsx';
import { WebMark } from './WebMark.tsx';
import { WebWeavingLoader } from './WebWeavingLoader.tsx';

function formatElapsed(ms?: number): string | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

function modeLabel(mode?: ResponseMode): string {
  if (mode === 'verified') return 'Verified';
  if (mode === 'deep') return 'Deep';
  return 'Fast';
}

interface MessageRowProps {
  msg: ChatMessage;
  copied: boolean;
  onCopy: (msg: ChatMessage) => void;
  onRetry: (assistantMsgId: string) => void;
  onInspectInMap: (msgId: string) => void;
}

const MessageRow = memo(function MessageRow({
  msg,
  copied,
  onCopy,
  onRetry,
  onInspectInMap,
}: MessageRowProps) {
  if (msg.role === 'user') {
    return (
      <div className="silk-weave-in relative flex items-start gap-4 pl-0">
        <div className="relative z-10 mt-2 flex h-7 w-7 shrink-0 items-center justify-center">
          <span className="h-2.5 w-2.5 rounded-full border border-[#D6DCE5]/65 bg-[#090A0F]" />
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <div className="inline-block max-w-[92%] rounded-xl border border-[#FF2D55]/30 bg-[#17111A]/90 px-4 py-2.5 text-[0.95rem] leading-relaxed backdrop-blur-sm">
            <p className="silk-text-glow whitespace-pre-wrap break-words">{msg.content}</p>
          </div>
        </div>
      </div>
    );
  }

  const elapsedText = formatElapsed(msg.elapsedMs);
  const firstTokenText = formatElapsed(msg.firstTokenMs);
  const hasContent = msg.content.trim().length > 0;
  const isWaitingFirstToken = Boolean(msg.isStreaming && !hasContent && !msg.error);

  return (
    <div className="silk-weave-in relative flex items-start gap-4 pl-0">
      {/* Live vertical silk filament traveling into the active streaming node */}
      {msg.isStreaming && (
        <div
          className="pointer-events-none absolute -top-6 bottom-2 left-[13px] w-px overflow-hidden"
          aria-hidden="true"
        >
          <div className="silk-flow-runner" />
        </div>
      )}

      <div
        className={`relative z-10 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-[#0D0F16] transition-colors ${
          msg.isStreaming
            ? 'border-[#E8A33D]/70 shadow-[0_0_16px_-2px_rgba(232,163,61,0.55)]'
            : 'border-white/14'
        }`}
      >
        <WebMark
          size={16}
          active={Boolean(msg.isStreaming || hasContent)}
          className="text-[#D6DCE5]"
        />
      </div>

      <div
        className={`relative min-w-0 flex-1 overflow-hidden rounded-xl border bg-[#0F1119]/88 px-5 py-4 backdrop-blur-md transition-colors ${
          msg.isStreaming ? 'border-[#E8A33D]/28' : 'border-white/10'
        }`}
      >
        {/* Crisp gliding amber silk edge while answer flows */}
        {msg.isStreaming && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden bg-white/5"
            aria-hidden="true"
          >
            <div className="silk-edge-glide h-full w-2/5 bg-gradient-to-r from-transparent via-[#F5BE6B] to-transparent" />
          </div>
        )}

        {msg.error ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2.5 text-sm text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-relaxed">{msg.error}</p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onRetry(msg.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#E8ECF2] transition-colors hover:border-[#E8A33D]/50 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : isWaitingFirstToken ? (
          <WebWeavingLoader
            label={
              msg.mode === 'verified'
                ? 'Checking sources…'
                : msg.mode === 'deep'
                  ? 'Reasoning through question…'
                  : 'Connecting thread…'
            }
          />
        ) : (
          <MarkdownAnswer content={msg.content} isStreaming={msg.isStreaming} />
        )}

        {/* Grounded web citations (unboxed clean links) */}
        {!msg.error && msg.sources && msg.sources.length > 0 && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="mb-1.5 text-xs font-medium text-[#98A2B3]">Sources</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {msg.sources.map((src, idx) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex max-w-[260px] items-center gap-1 text-xs text-[#D6DCE5] transition-colors hover:text-[#F5BE6B]"
                >
                  <span className="font-mono text-[#E8A33D]/85 tabular-nums">[{idx + 1}]</span>
                  <span className="truncate">{src.title || getHostname(src.url)}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-50 group-hover:opacity-100" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Live streaming indicator (only once text is arriving) or quiet final metadata */}
        {msg.isStreaming && hasContent && !msg.error && (
          <div className="mt-3 flex items-center gap-2 border-t border-white/8 pt-2 text-xs text-[#98A2B3]">
            <span>Streaming</span>
            {firstTokenText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">First token {firstTokenText}</span>
              </>
            )}
          </div>
        )}

        {!msg.isStreaming && !msg.error && hasContent && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-xs text-[#8D97A8]">
            <div className="flex flex-wrap items-center gap-2">
              <span>{modeLabel(msg.mode)}</span>
              {elapsedText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{elapsedText}</span>
                </>
              )}
              {msg.sources && msg.sources.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {msg.sources.length} {msg.sources.length === 1 ? 'source' : 'sources'}
                  </span>
                </>
              )}
              {msg.note && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#98A2B3]">{msg.note}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onInspectInMap(msg.id)}
                className="cursor-pointer whitespace-nowrap shrink-0 text-[#98A2B3] transition-colors hover:text-[#F5BE6B] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
              >
                View on web
              </button>
              <button
                type="button"
                onClick={() => onCopy(msg)}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 text-[#98A2B3] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
                aria-label={copied ? 'Answer copied' : 'Copy answer'}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E8A33D]" />
                    <span className="text-[#F5BE6B]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

interface ChatThreadProps {
  messages: ChatMessage[];
  onRetry: (assistantMsgId: string) => void;
  onInspectInMap: (msgId: string) => void;
}

export function ChatThread({ messages, onRetry, onInspectInMap }: ChatThreadProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = useCallback(async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-8 sm:px-6">
      <div className="relative space-y-6">
        {/* Continuous vertical silk spine connecting all Q&A nodes */}
        <div
          className="pointer-events-none absolute top-4 bottom-4 left-[13px] w-px bg-gradient-to-b from-transparent via-white/16 to-white/10"
          aria-hidden="true"
        />

        {messages.map((msg) => (
          <MessageRow
            key={msg.id}
            msg={msg}
            copied={copiedId === msg.id}
            onCopy={handleCopy}
            onRetry={onRetry}
            onInspectInMap={onInspectInMap}
          />
        ))}
      </div>
    </div>
  );
}
