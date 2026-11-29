import type { CSSProperties } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownViewProps {
  content: string;
  className?: string;
  style?: CSSProperties;
}

/** Render chat and note text without executing HTML or loading remote images. */
export function MarkdownView({ content, className = '', style }: MarkdownViewProps) {
  if (!content) return null;

  return (
    <div className={`markdown-content ${className}`} style={style}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
          img: ({ alt }) => <span>{alt || ''}</span>,
          table: ({ node: _node, ...props }) => <div className="markdown-table-wrap"><table {...props} /></div>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
