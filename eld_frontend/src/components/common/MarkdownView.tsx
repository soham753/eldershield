import React from 'react';

interface MarkdownViewProps {
  content: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Parses inline markdown: bold, italic, code, links.
 * Handles streaming safely (e.g. unclosed markers at the end).
 */
function renderInline(text: string): React.ReactNode[] {
  const elements: React.ReactNode[] = [];
  // Regex to match code, bold-italic, bold, italic, links
  const inlineRegex =
    /(`[^`]+`|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|_[^_]+_|\[[^\]]+\]\([^)]+\))/g;

  const parts = text.split(inlineRegex);

  parts.forEach((part, idx) => {
    if (!part) return;

    // Inline code: `code`
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      elements.push(
        <code
          key={idx}
          style={{
            fontFamily: 'ui-monospace, monospace',
            fontSize: '0.85em',
            background: 'rgba(15, 23, 42, 0.08)',
            padding: '0.12rem 0.35rem',
            borderRadius: '0.3rem',
            color: '#0f172a',
            fontWeight: 600,
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
      return;
    }

    // Bold + Italic: ***text***
    if (part.startsWith('***') && part.endsWith('***') && part.length >= 6) {
      elements.push(
        <strong key={idx}>
          <em>{renderInline(part.slice(3, -3))}</em>
        </strong>
      );
      return;
    }

    // Bold: **text** or __text__
    if (
      (part.startsWith('**') && part.endsWith('**') && part.length >= 4) ||
      (part.startsWith('__') && part.endsWith('__') && part.length >= 4)
    ) {
      elements.push(
        <strong key={idx} style={{ fontWeight: 700, color: 'inherit' }}>
          {renderInline(part.slice(2, -2))}
        </strong>
      );
      return;
    }

    // Italic: *text* or _text_
    if (
      (part.startsWith('*') && part.endsWith('*') && part.length >= 2) ||
      (part.startsWith('_') && part.endsWith('_') && part.length >= 2)
    ) {
      elements.push(
        <em key={idx} style={{ fontStyle: 'italic' }}>
          {renderInline(part.slice(1, -1))}
        </em>
      );
      return;
    }

    // Link: [label](url)
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      elements.push(
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: '#2563EB',
            textDecoration: 'underline',
            fontWeight: 600,
          }}
        >
          {label}
        </a>
      );
      return;
    }

    // Plain text (handles streaming dangling markers gracefully)
    let cleanText = part;
    if (cleanText.endsWith('**') && !cleanText.startsWith('**')) {
      cleanText = cleanText.slice(0, -2);
    }
    elements.push(cleanText);
  });

  return elements;
}

/**
 * Resilient, zero-dependency, elder-friendly Markdown renderer.
 * Handles headings, bold/italics, bulleted & numbered lists, blockquotes,
 * code blocks, alert callouts, and multi-line breaks.
 */
export function MarkdownView({ content, className = '', style }: MarkdownViewProps) {
  if (!content) return null;

  // Split lines and normalize CRLF to LF
  const rawLines = content.replace(/\r\n/g, '\n').split('\n');

  const blocks: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBlockLanguage = '';
  let codeBlockLines: string[] = [];

  let inList = false;
  let listType: 'ul' | 'ol' = 'ul';
  let listItems: string[] = [];

  let inBlockquote = false;
  let blockquoteLines: string[] = [];

  const flushList = (key: string) => {
    if (!inList || listItems.length === 0) return;
    if (listType === 'ul') {
      blocks.push(
        <ul
          key={`ul-${key}`}
          style={{
            margin: '0.4rem 0 0.6rem 1.25rem',
            paddingLeft: '0.5rem',
            listStyleType: 'disc',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.25rem',
          }}
        >
          {listItems.map((item, i) => (
            <li key={i} style={{ lineHeight: 1.5 }}>
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
    } else {
      blocks.push(
        <ol
          key={`ol-${key}`}
          style={{
            margin: '0.4rem 0 0.6rem 1.25rem',
            paddingLeft: '0.5rem',
            listStyleType: 'decimal',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.25rem',
          }}
        >
          {listItems.map((item, i) => (
            <li key={i} style={{ lineHeight: 1.5 }}>
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
    }
    inList = false;
    listItems = [];
  };

  const flushBlockquote = (key: string) => {
    if (!inBlockquote || blockquoteLines.length === 0) return;
    const text = blockquoteLines.join(' ');
    const isWarning =
      text.includes('🚨') ||
      text.includes('⚠️') ||
      text.toLowerCase().includes('warning') ||
      text.toLowerCase().includes('caution');

    blocks.push(
      <blockquote
        key={`quote-${key}`}
        style={{
          margin: '0.5rem 0',
          padding: '0.55rem 0.85rem',
          borderLeft: isWarning ? '4px solid #EF4444' : '4px solid #3B82F6',
          backgroundColor: isWarning ? 'rgba(239, 68, 68, 0.08)' : 'rgba(59, 130, 246, 0.08)',
          borderRadius: '0 0.5rem 0.5rem 0',
          color: isWarning ? '#991B1B' : '#1E40AF',
          fontSize: '0.92em',
          lineHeight: 1.5,
        }}
      >
        {renderInline(text)}
      </blockquote>
    );
    inBlockquote = false;
    blockquoteLines = [];
  };

  rawLines.forEach((line, index) => {
    const trimmed = line.trim();

    // 1. Fenced Code Blocks (```)
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        // Closing code block
        blocks.push(
          <div
            key={`code-${index}`}
            style={{
              margin: '0.5rem 0',
              padding: '0.75rem 1rem',
              backgroundColor: '#0F172A',
              color: '#F8FAFC',
              borderRadius: '0.65rem',
              overflowX: 'auto',
              fontFamily: 'ui-monospace, monospace',
              fontSize: '0.82rem',
              lineHeight: 1.45,
            }}
          >
            {codeBlockLanguage && (
              <div
                style={{
                  fontSize: '0.7rem',
                  textTransform: 'uppercase',
                  color: '#94A3B8',
                  marginBottom: '0.4rem',
                  letterSpacing: '0.05em',
                  fontWeight: 700,
                }}
              >
                {codeBlockLanguage}
              </div>
            )}
            <pre style={{ margin: 0, whiteSpace: 'pre' }}>
              <code>{codeBlockLines.join('\n')}</code>
            </pre>
          </div>
        );
        inCodeBlock = false;
        codeBlockLanguage = '';
        codeBlockLines = [];
      } else {
        // Opening code block
        flushList(`before-code-${index}`);
        flushBlockquote(`before-code-${index}`);
        inCodeBlock = true;
        codeBlockLanguage = trimmed.slice(3).trim();
        codeBlockLines = [];
      }
      return;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      return;
    }

    // 2. Blockquotes (> ...)
    if (trimmed.startsWith('>')) {
      flushList(`before-quote-${index}`);
      inBlockquote = true;
      blockquoteLines.push(trimmed.replace(/^>\s*/, ''));
      return;
    } else if (inBlockquote) {
      flushBlockquote(`quote-${index}`);
    }

    // 3. Unordered Lists (- , * , • )
    const bulletMatch = trimmed.match(/^[-*•+]\s+(.*)$/);
    if (bulletMatch) {
      if (inList && listType !== 'ul') {
        flushList(`switch-list-${index}`);
      }
      inList = true;
      listType = 'ul';
      listItems.push(bulletMatch[1]);
      return;
    }

    // 4. Ordered Lists (1. , 2. )
    const numberMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (numberMatch) {
      if (inList && listType !== 'ol') {
        flushList(`switch-list-${index}`);
      }
      inList = true;
      listType = 'ol';
      listItems.push(numberMatch[1]);
      return;
    }

    // If we were in a list and hit a non-list line, flush it
    if (inList) {
      flushList(`end-list-${index}`);
    }

    // Empty lines / paragraph breaks
    if (!trimmed) {
      return;
    }

    // 5. Horizontal Rules (---, ***, ___)
    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`hr-${index}`}
          style={{
            margin: '0.75rem 0',
            border: 0,
            borderTop: '1px solid rgba(148, 163, 184, 0.25)',
          }}
        />
      );
      return;
    }

    // 6. Headings (#, ##, ###, ####)
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h4-${index}`}
          style={{
            margin: '0.65rem 0 0.25rem',
            fontSize: '0.96rem',
            fontWeight: 700,
            color: 'inherit',
          }}
        >
          {renderInline(trimmed.slice(4))}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push(
        <h3
          key={`h3-${index}`}
          style={{
            margin: '0.75rem 0 0.35rem',
            fontSize: '1.05rem',
            fontWeight: 700,
            color: 'inherit',
          }}
        >
          {renderInline(trimmed.slice(3))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      blocks.push(
        <h2
          key={`h2-${index}`}
          style={{
            margin: '0.85rem 0 0.45rem',
            fontSize: '1.18rem',
            fontWeight: 800,
            color: 'inherit',
          }}
        >
          {renderInline(trimmed.slice(2))}
        </h2>
      );
      return;
    }

    // 7. Regular paragraph with inline elements
    blocks.push(
      <p
        key={`p-${index}`}
        style={{
          margin: '0.35rem 0',
          lineHeight: 1.55,
        }}
      >
        {renderInline(line)}
      </p>
    );
  });

  // Flush any pending list or blockquote at the end
  flushList('eof');
  flushBlockquote('eof');

  // Handle open code block during live streaming
  if (inCodeBlock && codeBlockLines.length > 0) {
    blocks.push(
      <div
        key="code-streaming-eof"
        style={{
          margin: '0.5rem 0',
          padding: '0.75rem 1rem',
          backgroundColor: '#0F172A',
          color: '#F8FAFC',
          borderRadius: '0.65rem',
          overflowX: 'auto',
          fontFamily: 'ui-monospace, monospace',
          fontSize: '0.82rem',
          lineHeight: 1.45,
        }}
      >
        <pre style={{ margin: 0, whiteSpace: 'pre' }}>
          <code>{codeBlockLines.join('\n')}</code>
        </pre>
      </div>
    );
  }

  return (
    <div
      className={`markdown-content ${className}`}
      style={{
        wordBreak: 'break-word',
        ...style,
      }}
    >
      {blocks}
    </div>
  );
}
