"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Renders model markdown (bold, lists, links) with theme-aware styling — fixes raw ** / ## showing.
export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-[15px] leading-relaxed text-ink-soft [&_p]:mb-3 [&_ul]:mb-3 [&_ol]:mb-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          strong: (p) => <strong className="font-semibold text-ink" {...p} />,
          h1: (p) => <h3 className="mb-2 mt-3 text-base font-semibold text-ink" {...p} />,
          h2: (p) => <h3 className="mb-2 mt-3 text-base font-semibold text-ink" {...p} />,
          h3: (p) => <h4 className="mb-1.5 mt-3 text-[15px] font-semibold text-ink" {...p} />,
          ul: (p) => <ul className="ml-5 list-disc space-y-1" {...p} />,
          ol: (p) => <ol className="ml-5 list-decimal space-y-1" {...p} />,
          li: (p) => <li className="text-ink-soft" {...p} />,
          a: (p) => <a className="text-brand hover:underline" target="_blank" rel="noreferrer" {...p} />,
          code: (p) => <code className="rounded bg-surface-2 px-1 py-0.5 text-[13px] text-ink" {...p} />,
          blockquote: (p) => <blockquote className="border-l-2 border-line pl-3 italic text-muted" {...p} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
