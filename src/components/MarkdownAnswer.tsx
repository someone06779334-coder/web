import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ language, code }: { language?: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <div className="my-3.5 overflow-hidden rounded-lg border border-white/12 bg-[#0B0D14]">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-xs text-[#98A2B3]">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-2 py-0.5 text-xs text-[#C5CEDB] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          aria-label={copied ? 'Code copied' : 'Copy code'}
        >
          {copied ? (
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
      </div>
      <pre className="silk-scroll overflow-x-auto p-3.5 font-mono text-[0.83rem] leading-relaxed text-white">
        <code className="silk-text-glow">{code}</code>
      </pre>
    </div>
  );
}

interface MarkdownAnswerProps {
  content: string;
  isStreaming?: boolean;
}

export function MarkdownAnswer({ content, isStreaming = false }: MarkdownAnswerProps) {
  return (
    <div className="web-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            const safeHref =
              typeof href === 'string' && /^(https?:\/\/|mailto:)/i.test(href)
                ? href
                : undefined;
            if (!safeHref) {
              return <span>{children}</span>;
            }
            return (
              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children }) {
            const match = /language-([\w-]+)/.exec(className || '');
            const text = String(children ?? '').replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');
            if (isBlock) {
              return <CodeBlock language={match?.[1]} code={text} />;
            }
            return <code>{children}</code>;
          },
          table({ children }: { children?: ReactNode }) {
            return (
              <div className="silk-scroll my-3 overflow-x-auto rounded-lg border border-white/10">
                <table>{children}</table>
              </div>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
      {isStreaming && <span className="silk-caret" aria-hidden="true" />}
    </div>
  );
}
