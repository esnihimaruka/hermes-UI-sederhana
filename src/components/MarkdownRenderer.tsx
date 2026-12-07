import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({
  language,
  code,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-black/10 bg-[#F4F6F8] dark:border-white/10 dark:bg-[#1E1F20]">
      <div className="flex items-center justify-between border-b border-black/5 px-3.5 py-2 text-xs text-[#5F6368] dark:border-white/5 dark:text-[#9AA0A6]">
        <span className="font-mono">{language || 'text'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#444746] transition-colors hover:bg-black/5 dark:text-[#C4C7C5] dark:hover:bg-white/10"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
              <span>Disalin</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed text-[#1F1F1F] dark:text-[#E3E3E3]">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
};

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="rounded-md bg-black/[0.06] px-1.5 py-0.5 font-mono text-[0.875em] text-[#1F1F1F] dark:bg-white/[0.09] dark:text-[#E8EAED]"
        >
          {raw.slice(1, -1)}
        </code>,
      );
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[#111315] dark:text-white">
          {raw.slice(2, -2)}
        </strong>,
      );
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push(
        <em key={key++} className="italic">
          {raw.slice(1, -1)}
        </em>,
      );
    } else if (raw.startsWith('[')) {
      const closeBracket = raw.indexOf(']');
      const label = raw.slice(1, closeBracket);
      const href = match[2];
      tokens.push(
        <a
          key={key++}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#1A73E8] underline decoration-[#1A73E8]/40 underline-offset-2 hover:decoration-[#1A73E8] dark:text-[#8AB4F8] dark:decoration-[#8AB4F8]/40"
        >
          {label}
        </a>,
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
}) => {
  const blocks: React.ReactNode[] = [];
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <CodeBlock
          key={blockKey++}
          language={lang}
          code={codeLines.join('\n')}
        />,
      );
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h1
            key={blockKey++}
            className="mt-4 mb-2 font-display text-xl font-semibold tracking-tight text-[#111315] dark:text-white"
          >
            {renderInline(text)}
          </h1>,
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={blockKey++}
            className="mt-4 mb-1.5 font-display text-lg font-semibold tracking-tight text-[#111315] dark:text-white"
          >
            {renderInline(text)}
          </h2>,
        );
      } else {
        blocks.push(
          <h3
            key={blockKey++}
            className="mt-3 mb-1 font-display text-base font-semibold text-[#111315] dark:text-white"
          >
            {renderInline(text)}
          </h3>,
        );
      }
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(
        <hr
          key={blockKey++}
          className="my-4 border-t border-black/10 dark:border-white/10"
        />,
      );
      i++;
      continue;
    }

    // Blockquote (subtle surface card, no thick left bar)
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={blockKey++}
          className="my-3 rounded-xl border border-black/8 bg-[#F4F6F8] px-4 py-3 text-[15px] leading-relaxed text-[#444746] dark:border-white/8 dark:bg-[#1E1F20] dark:text-[#C4C7C5]"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>,
      );
      continue;
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|/.test(lines[i + 1])
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(line);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={blockKey++}
          className="my-3 overflow-x-auto rounded-xl border border-black/10 dark:border-white/10"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-[#F4F6F8] text-xs font-medium text-[#444746] dark:bg-[#1E1F20] dark:text-[#C4C7C5]">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-3.5 py-2.5">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/6">
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {r.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3.5 py-2 font-normal tabular-nums text-[#1F1F1F] dark:text-[#E3E3E3]"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={blockKey++} className="my-2.5 list-disc space-y-1.5 pl-5">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={blockKey++} className="my-2.5 list-decimal space-y-1.5 pl-5">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trimStart().startsWith('```') &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith('>') &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={blockKey++} className="my-2 leading-[1.65]">
        {renderInline(paraLines.join(' '))}
      </p>,
    );
  }

  return (
    <div className="text-[15.5px] text-[#1F1F1F] dark:text-[#E3E3E3]">
      {blocks}
    </div>
  );
};
