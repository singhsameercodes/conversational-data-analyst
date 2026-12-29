import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownAnswerProps {
  content: string;
}

/**
 * Normalize common inline LLM markdown patterns (e.g. `foo: - **Bar**`) onto
 * separate lines so react-markdown renders clean bullet lists.
 */
function normalizeMarkdown(raw: string): string {
  return raw
    .replace(/([:.?!])\s+-\s+(?=\*\*|[A-Z])/g, "$1\n- ")
    .replace(/\s+-\s+(?=\*\*[^*]+\*\*)/g, "\n- ");
}

export function MarkdownAnswer({ content }: MarkdownAnswerProps) {
  const normalized = normalizeMarkdown(content);

  return (
    <div className="min-w-0 flex-1 text-sm text-slate-100 leading-relaxed space-y-2 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="text-base font-bold text-white mt-2 mb-1">{children}</h3>
          ),
          h2: ({ children }) => (
            <h4 className="text-sm font-bold text-white mt-2 mb-1">{children}</h4>
          ),
          h3: ({ children }) => (
            <h5 className="text-sm font-semibold text-slate-100 mt-1.5 mb-0.5">
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="text-slate-100 leading-relaxed">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-slate-200">{children}</em>,
          ul: ({ children }) => (
            <ul className="list-disc list-inside space-y-1 text-slate-200 pl-1">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside space-y-1 text-slate-200 pl-1">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-blue-500/60 pl-3 text-slate-300 italic">
              {children}
            </blockquote>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className?.includes("language-"));
            if (isBlock) {
              return (
                <pre className="rounded-lg bg-slate-950 border border-slate-800 p-3 overflow-x-auto text-xs font-mono text-slate-200">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="rounded bg-slate-800/90 border border-slate-700/70 px-1.5 py-0.5 font-mono text-[12px] text-blue-300">
                {children}
              </code>
            );
          },
          a: ({ href, children }) => {
            const safeHref =
              href && /^https?:\/\//i.test(href) ? href : undefined;
            if (!safeHref) return <span>{children}</span>;
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 underline hover:text-blue-300"
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-950 border-b border-slate-800 text-slate-300">
              {children}
            </thead>
          ),
          th: ({ children }) => <th className="px-3 py-2 font-semibold">{children}</th>,
          td: ({ children }) => (
            <td className="px-3 py-1.5 border-t border-slate-800/70">{children}</td>
          ),
          hr: () => <hr className="border-slate-800 my-2" />,
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
