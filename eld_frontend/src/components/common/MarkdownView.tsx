import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

function safeUrlTransform(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }
  const compact = trimmed.replace(/[\u0000-\u0020]+/g, '');
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(compact)) {
    return trimmed;
  }
  try {
    const parsed = new URL(compact);
    return SAFE_PROTOCOLS.has(parsed.protocol.toLowerCase()) ? trimmed : '';
  } catch {
    return '';
  }
}

export function MarkdownView({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={{
          a: ({ href, children }) => {
            const safeHref = href ? safeUrlTransform(href) : '';
            if (!safeHref) {
              return <span>{children}</span>;
            }
            const isExternal = /^https?:/i.test(safeHref);
            return (
              <a
                href={safeHref}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
          img: ({ alt }) => (alt ? <span>{alt}</span> : null),
          table: ({ children }) => (
            <div className="markdown-table-wrap">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
