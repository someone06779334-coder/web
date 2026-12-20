import { useMemo, useState } from 'react';
import { ExternalLink, X, CornerDownRight, Copy, Check } from 'lucide-react';
import type { ChatMessage } from '../types.ts';
import { MarkdownAnswer } from './MarkdownAnswer.tsx';
import { WebMark } from './WebMark.tsx';
import { WebWeavingLoader } from './WebWeavingLoader.tsx';

interface ExchangeNode {
  id: string;
  index: number;
  question: ChatMessage;
  answer?: ChatMessage;
  x: number;
  y: number;
  angle: number;
  ring: number;
}

function truncateLabel(text: string, maxLen = 28): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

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

interface RadialWebMapProps {
  messages: ChatMessage[];
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  onAskPrompt: (prompt: string) => void;
  onFocusComposer: () => void;
}

const EMPTY_NODES = [
  'Explain quantum entanglement simply',
  'Write a fast binary search in TypeScript',
  'Why is the sky blue at sunset?',
  'Compare solar vs wind energy costs',
];

export function RadialWebMap({
  messages,
  selectedNodeId,
  onSelectNode,
  onAskPrompt,
  onFocusComposer,
}: RadialWebMapProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const nodes = useMemo<ExchangeNode[]>(() => {
    const exchanges: Array<{ question: ChatMessage; answer?: ChatMessage }> = [];
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (m.role === 'user') {
        const next = messages[i + 1];
        exchanges.push({
          question: m,
          answer: next?.role === 'assistant' ? next : undefined,
        });
      }
    }

    const total = exchanges.length;
    const cx = 420;
    const cy = 280;

    return exchanges.map((ex, idx) => {
      const ring = Math.floor(idx / 6);
      const posInRing = idx % 6;
      const countInRing = Math.min(6, total - ring * 6);
      const radius = 148 + ring * 82;
      const baseAngle = -Math.PI / 2 + (posInRing / Math.max(1, countInRing)) * Math.PI * 2 + ring * 0.42;
      return {
        id: ex.answer?.id ?? ex.question.id,
        index: idx + 1,
        question: ex.question,
        answer: ex.answer,
        x: cx + Math.cos(baseAngle) * radius,
        y: cy + Math.sin(baseAngle) * radius,
        angle: baseAngle,
        ring,
      };
    });
  }, [messages]);

  const activeNode =
    nodes.find((n) => n.id === selectedNodeId || n.question.id === selectedNodeId) ?? null;

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col lg:flex-row">
      {/* Interactive SVG radial spider web */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <svg
          viewBox="0 0 840 560"
          className="h-full max-h-[640px] w-full max-w-[920px] select-none"
          role="img"
          aria-label="Radial spider web map of conversation questions and answers"
        >
          <defs>
            <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E8A33D" stopOpacity="0.24" />
              <stop offset="60%" stopColor="#E8A33D" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#090A0F" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Local web geometry centered on (420, 280) */}
          <circle cx="420" cy="280" r="180" fill="url(#hubGlow)" />

          {[1, 2, 3].map((rIdx) => {
            const rad = 75 + rIdx * 68;
            const spokes = 12;
            let d = '';
            for (let s = 0; s < spokes; s++) {
              const a1 = (s / spokes) * Math.PI * 2 - Math.PI / 2;
              const a2 = ((s + 1) / spokes) * Math.PI * 2 - Math.PI / 2;
              const x1 = 420 + Math.cos(a1) * rad;
              const y1 = 280 + Math.sin(a1) * rad;
              const x2 = 420 + Math.cos(a2) * rad;
              const y2 = 280 + Math.sin(a2) * rad;
              const mx = (x1 + x2) * 0.5;
              const my = (y1 + y2) * 0.5;
              const cx = mx + (420 - mx) * 0.1;
              const cy = my + (280 - my) * 0.1;
              d += s === 0 ? `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}` : ` Q ${cx} ${cy} ${x2} ${y2}`;
            }
            return (
              <path
                key={rIdx}
                d={`${d} Z`}
                fill="none"
                stroke="rgba(214,220,229,0.13)"
                strokeWidth="1"
              />
            );
          })}

          {Array.from({ length: 12 }).map((_, s) => {
            const a = (s / 12) * Math.PI * 2 - Math.PI / 2;
            return (
              <line
                key={s}
                x1="420"
                y1="280"
                x2={420 + Math.cos(a) * 285}
                y2={280 + Math.sin(a) * 285}
                stroke="rgba(214,220,229,0.1)"
                strokeWidth="0.9"
              />
            );
          })}

          {/* Silk connections between sequential conversation nodes and hub */}
          {nodes.map((node, i) => {
            const isSelected = activeNode?.id === node.id;
            const isNodeStreaming = Boolean(node.answer?.isStreaming);
            const prev = nodes[i - 1];
            return (
              <g key={`links-${node.id}`}>
                <line
                  x1="420"
                  y1="280"
                  x2={node.x}
                  y2={node.y}
                  stroke={isSelected || isNodeStreaming ? '#E8A33D' : 'rgba(214,220,229,0.28)'}
                  strokeOpacity={isNodeStreaming ? 0.4 : 1}
                  strokeWidth={isSelected || isNodeStreaming ? 1.8 : 1.1}
                />
                {isNodeStreaming && (
                  <line
                    x1="420"
                    y1="280"
                    x2={node.x}
                    y2={node.y}
                    stroke="#F5BE6B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    className="spoke-silk-flow"
                  />
                )}
                {prev && (
                  <path
                    d={`M ${prev.x} ${prev.y} Q ${(prev.x + node.x) * 0.5 + (420 - (prev.x + node.x) * 0.5) * 0.16} ${(prev.y + node.y) * 0.5 + (280 - (prev.y + node.y) * 0.5) * 0.16} ${node.x} ${node.y}`}
                    fill="none"
                    stroke="rgba(232,163,61,0.22)"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                )}
              </g>
            );
          })}

          {/* Empty state starter nodes arranged on the web */}
          {nodes.length === 0 &&
            EMPTY_NODES.map((prompt, idx) => {
              const a = -Math.PI / 2 + idx * (Math.PI / 2) + Math.PI / 4;
              const nx = 420 + Math.cos(a) * 165;
              const ny = 280 + Math.sin(a) * 145;
              return (
                <g
                  key={prompt}
                  className="cursor-pointer"
                  onClick={() => onAskPrompt(prompt)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onAskPrompt(prompt);
                    }
                  }}
                >
                  <line
                    x1="420"
                    y1="280"
                    x2={nx}
                    y2={ny}
                    stroke="rgba(214,220,229,0.22)"
                    strokeWidth="1"
                  />
                  <circle cx={nx} cy={ny} r="6" fill="#171A24" stroke="#E8A33D" strokeWidth="1.5" />
                  <text
                    x={nx}
                    y={ny + 22}
                    textAnchor="middle"
                    fill="#D6DCE5"
                    fontSize="12"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {truncateLabel(prompt, 32)}
                  </text>
                </g>
              );
            })}

          {/* Center hub node: Web */}
          <g>
            <circle cx="420" cy="280" r="32" fill="#0F1119" stroke="#E8A33D" strokeWidth="1.5" />
            <circle cx="420" cy="280" r="4" fill="#E8A33D" />
            <text
              x="420"
              y="328"
              textAnchor="middle"
              fill="#F2F5F9"
              fontSize="13"
              fontWeight="600"
              fontFamily="Outfit, sans-serif"
            >
              Web
            </text>
          </g>

          {/* Interactive conversation nodes */}
          {nodes.map((node) => {
            const isSelected = activeNode?.id === node.id;
            const isStreaming = Boolean(node.answer?.isStreaming);
            const labelOnRight = Math.cos(node.angle) >= -0.15;
            const textAnchor = Math.abs(Math.cos(node.angle)) < 0.2 ? 'middle' : labelOnRight ? 'start' : 'end';
            const textX =
              textAnchor === 'middle' ? node.x : labelOnRight ? node.x + 18 : node.x - 18;
            const textY = textAnchor === 'middle' ? (node.y < 280 ? node.y - 18 : node.y + 24) : node.y + 4;

            return (
              <g
                key={node.id}
                className="cursor-pointer transition-opacity"
                onClick={() => onSelectNode(node.id)}
                role="button"
                tabIndex={0}
                aria-label={`Question ${node.index}: ${node.question.content}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNode(node.id);
                  }
                }}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isSelected ? 15 : 12}
                  fill={isSelected ? '#231C10' : '#131620'}
                  stroke={isSelected || isStreaming ? '#E8A33D' : '#98A2B3'}
                  strokeWidth={isSelected ? 2 : 1.3}
                />
                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  fill={isSelected ? '#F5BE6B' : '#E8ECF2'}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {node.index}
                </text>
                <text
                  x={textX}
                  y={textY}
                  textAnchor={textAnchor}
                  fill={isSelected ? '#F8FAFC' : '#C5CEDB'}
                  fontSize="12"
                  fontWeight={isSelected ? '600' : '400'}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {truncateLabel(node.question.content, 28)}
                </text>
              </g>
            );
          })}
        </svg>

        {nodes.length > 0 && !activeNode && (
          <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-[#98A2B3]">
            Select any numbered node on the web to read its full answer.
          </p>
        )}
      </div>

      {/* Side inspection sheet for the selected node */}
      {activeNode && (
        <aside className="silk-scroll flex max-h-[55%] w-full shrink-0 flex-col border-t border-white/12 bg-[#0D0F16]/95 backdrop-blur-md lg:h-full lg:max-h-full lg:w-[400px] lg:border-t-0 lg:border-l">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs text-[#98A2B3]">
              <WebMark size={15} active className="text-[#E8A33D]" />
              <span className="font-mono tabular-nums text-[#E8ECF2]">Node {activeNode.index}</span>
              {activeNode.answer?.elapsedMs && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatElapsed(activeNode.answer.elapsedMs)}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectNode(null)}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
              aria-label="Close node panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="silk-scroll flex-1 overflow-y-auto px-5 py-4">
            <h3 className="silk-text-glow font-display text-base font-semibold leading-snug">
              {activeNode.question.content}
            </h3>

            <div className="my-4 h-px bg-white/10" />

            {activeNode.answer ? (
              activeNode.answer.error ? (
                <p className="text-sm text-[#FCA5A5]">{activeNode.answer.error}</p>
              ) : activeNode.answer.isStreaming && !activeNode.answer.content.trim() ? (
                <WebWeavingLoader
                  label={
                    activeNode.answer.mode === 'verified'
                      ? 'Checking sources…'
                      : activeNode.answer.mode === 'deep'
                        ? 'Reasoning through question…'
                        : 'Connecting thread…'
                  }
                />
              ) : (
                <MarkdownAnswer
                  content={activeNode.answer.content}
                  isStreaming={activeNode.answer.isStreaming}
                />
              )
            ) : (
              <WebWeavingLoader label="Connecting thread…" />
            )}

            {activeNode.answer?.sources && activeNode.answer.sources.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <div className="mb-1.5 text-xs font-medium text-[#98A2B3]">Sources</div>
                <div className="flex flex-col gap-1.5">
                  {activeNode.answer.sources.map((src, idx) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#D6DCE5] hover:text-[#F5BE6B]"
                    >
                      <span className="font-mono text-[#E8A33D]">[{idx + 1}]</span>
                      <span className="truncate">{src.title || getHostname(src.url)}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/10 px-5 py-3">
            <button
              type="button"
              onClick={onFocusComposer}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#E8A33D] px-3 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5BE6B]"
            >
              <CornerDownRight className="h-3.5 w-3.5" />
              <span>Ask follow-up</span>
            </button>

            {activeNode.answer?.content && (
              <button
                type="button"
                onClick={() => handleCopy(activeNode.answer!.content, activeNode.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/14 px-3 py-1.5 text-xs text-[#D6DCE5] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
              >
                {copiedId === activeNode.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E8A33D]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
