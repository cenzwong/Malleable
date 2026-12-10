import type { ReactNode } from "react";

function inlineMarkdown(text: string): ReactNode[] {
  const result: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) result.push(text.slice(cursor, index));
    const token = match[0];
    if (token.startsWith("**")) result.push(<strong key={`${index}-strong`}>{token.slice(2, -2)}</strong>);
    else result.push(<code key={`${index}-code`}>{token.slice(1, -1)}</code>);
    cursor = index + token.length;
  }
  if (cursor < text.length) result.push(text.slice(cursor));
  return result;
}

export function MarkdownBlock({ source, compact = false }: { source: string; compact?: boolean }) {
  const blocks = source.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  return (
    <div className={compact ? "markdown-block markdown-block--compact" : "markdown-block"}>
      {blocks.map((block, index) => {
        const heading = /^(#{1,3})\s+(.+)$/.exec(block);
        if (heading) {
          const level = heading[1]!.length;
          const content = inlineMarkdown(heading[2]!);
          if (level === 1) return <h2 key={index}>{content}</h2>;
          if (level === 2) return <h3 key={index}>{content}</h3>;
          return <h4 key={index}>{content}</h4>;
        }
        if (block.split("\n").every((line) => /^[-*]\s+/.test(line))) {
          return <ul key={index}>{block.split("\n").map((line, itemIndex) => <li key={itemIndex}>{inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>)}</ul>;
        }
        return <p key={index}>{inlineMarkdown(block.replace(/\n/g, " "))}</p>;
      })}
    </div>
  );
}
