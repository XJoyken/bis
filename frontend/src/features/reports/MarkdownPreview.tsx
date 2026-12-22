import React from "react";

interface MarkdownPreviewProps {
  markdown: string;
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`code-${keyIdx++}`}
          className="break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`strong-${keyIdx++}`} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`em-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function MarkdownPreview({ markdown }: MarkdownPreviewProps) {
  const lines = markdown.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const trimmed = lines[idx].trim();
    if (!trimmed) {
      idx += 1;
      continue;
    }

    // Markdown Table
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableLines: string[] = [];
      while (idx < lines.length && lines[idx].trim().startsWith("|") && lines[idx].trim().endsWith("|")) {
        tableLines.push(lines[idx].trim());
        idx += 1;
      }
      if (tableLines.length >= 1) {
        const parseRow = (line: string) =>
          line
            .slice(1, -1)
            .split("|")
            .map((cell) => cell.trim());

        const headers = parseRow(tableLines[0]);
        const hasSeparator =
          tableLines.length > 1 &&
          tableLines[1].replace(/[|\-:\s]/g, "").length === 0;
        const bodyRows = tableLines.slice(hasSeparator ? 2 : 1).map(parseRow);

        blocks.push(
          <div key={`table-${idx}`} className="my-3 overflow-x-auto rounded-md border">
            <table className="w-full border-collapse text-xs">
              <thead className="bg-muted/60">
                <tr>
                  {headers.map((h, hIdx) => (
                    <th key={hIdx} className="border-b px-3 py-2 text-left font-semibold">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-muted-foreground">
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3 key={`h3-${idx}`} className="mt-4 text-sm font-semibold text-foreground">
          {renderInline(trimmed.slice(4))}
        </h3>
      );
      idx += 1;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2 key={`h2-${idx}`} className="mt-5 border-b pb-1 text-base font-semibold text-foreground">
          {renderInline(trimmed.slice(3))}
        </h2>
      );
      idx += 1;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1 key={`h1-${idx}`} className="mt-2 text-lg font-bold text-foreground">
          {renderInline(trimmed.slice(2))}
        </h1>
      );
      idx += 1;
      continue;
    }

    // Horizontal rule
    if (trimmed === "---" || trimmed === "***") {
      blocks.push(<hr key={`hr-${idx}`} className="my-4 border-border" />);
      idx += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={`bq-${idx}`}
          className="my-2 border-l-2 border-primary/50 bg-muted/40 py-1.5 pl-3 pr-2 text-xs text-muted-foreground"
        >
          {renderInline(trimmed.slice(2))}
        </blockquote>
      );
      idx += 1;
      continue;
    }

    // Unordered list
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const items: string[] = [];
      while (idx < lines.length && (lines[idx].trim().startsWith("- ") || lines[idx].trim().startsWith("* "))) {
        items.push(lines[idx].trim().slice(2));
        idx += 1;
      }
      blocks.push(
        <ul key={`ul-${idx}`} className="my-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (idx < lines.length && /^\d+\.\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^\d+\.\s+/, ""));
        idx += 1;
      }
      blocks.push(
        <ol key={`ol-${idx}`} className="my-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={`p-${idx}`} className="my-2 text-sm leading-relaxed text-muted-foreground">
        {renderInline(trimmed)}
      </p>
    );
    idx += 1;
  }

  return <div className="space-y-1 break-words">{blocks}</div>;
}
