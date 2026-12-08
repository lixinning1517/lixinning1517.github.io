import { ATTACHMENT_LINE } from "./note-model";

export type Block =
  | { kind: "heading"; text: string; depth: number; id: string }
  | { kind: "paragraph" | "quote"; text: string }
  | { kind: "code"; text: string; language: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; rows: string[][] }
  | { kind: "attachment"; label: string; href: string }
  | { kind: "rule" };

const fence = /^ {0,3}(~~~+|\x60{3,})\s*([\w+-]*)\s*$/;
const heading = /^ {0,3}(#{1,6})\s+(.+)$/;
const bullet = /^ {0,3}([-+*]|\d+\.)\s+(.+)$/;
const rule = /^ {0,3}(?:([-*_])\s*)\1\s*\1(?:\s*\1)*\s*$/;
const quote = /^\s*>\s?/;
const tableLine = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*(?:\s*:?-{3,}:?)?\s*$/;
const tableCells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((part) => part.trim());

export function parseMarkdown(markdown: string) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let index = 0;
  let count = 0;
  const isTable = (position: number) => lines[position]?.includes("|") && tableLine.test(lines[position + 1] ?? "");
  const startsBlock = (position: number) => {
    const line = lines[position];
    return !line?.trim() || ATTACHMENT_LINE.test(line) || fence.test(line) || heading.test(line) || rule.test(line) || bullet.test(line) || quote.test(line) || isTable(position);
  };

  while (index < lines.length) {
    const line = lines[index++];
    if (!line.trim()) continue;
    const codeStart = line.match(fence);
    if (codeStart) {
      const content: string[] = [];
      const close = new RegExp("^ {0,3}" + codeStart[1][0] + "{" + codeStart[1].length + ",}\\s*$");
      while (index < lines.length && !close.test(lines[index])) content.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push({ kind: "code", text: content.join("\n"), language: codeStart[2] });
      continue;
    }
    const attachment = line.match(ATTACHMENT_LINE);
    if (attachment) {
      blocks.push({ kind: "attachment", label: attachment[1].trim(), href: attachment[2] });
      continue;
    }
    const title = line.match(heading);
    if (title) {
      blocks.push({ kind: "heading", depth: Math.max(2, title[1].length), text: title[2].replace(/\s+#+\s*$/, ""), id: "section-" + ++count });
      continue;
    }
    if (rule.test(line)) {
      blocks.push({ kind: "rule" });
      continue;
    }
    if (quote.test(line)) {
      const content = [line.replace(quote, "")];
      while (index < lines.length && quote.test(lines[index])) content.push(lines[index++].replace(quote, ""));
      blocks.push({ kind: "quote", text: content.join("\n") });
      continue;
    }
    if (isTable(index - 1)) {
      const rows = [tableCells(line)];
      index++;
      while (index < lines.length && lines[index].includes("|")) rows.push(tableCells(lines[index++]));
      blocks.push({ kind: "table", rows });
      continue;
    }
    const item = line.match(bullet);
    if (item) {
      const ordered = /\d/.test(item[1]);
      const items = [item[2]];
      let next = lines[index]?.match(bullet);
      while (next && /\d/.test(next[1]) === ordered && !rule.test(lines[index])) {
        items.push(next[2]);
        next = lines[++index]?.match(bullet);
      }
      blocks.push({ kind: "list", ordered, items });
      continue;
    }
    const text = [line.trim()];
    while (index < lines.length && !startsBlock(index)) text.push(lines[index++].trim());
    blocks.push({ kind: "paragraph", text: text.join("\n") });
  }
  return blocks;
}
