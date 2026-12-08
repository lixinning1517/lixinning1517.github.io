import { createElement, type ReactNode } from "react";
import { AttachmentCard } from "./attachment";
import { CopyButton } from "./copy-button";
import type { Block } from "./markdown-blocks";
import type { FileInfo } from "./note-model";
import { resolveAttachment, uploadedFileUrl, uploadedImageUrl } from "./online-notes";

function safeUrl(value: string, image: boolean, root: string) {
  const uploaded = image ? uploadedImageUrl(value) : uploadedFileUrl(value);
  if (uploaded) return uploaded;
  if (/^\/?assets\/[\p{Letter}\p{Number}_./%#?&=+-]+$/u.test(value)) {
    return root + value.replace(/^\//, "");
  }
  if (!image && value.startsWith("#")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (!image && url.protocol === "http:") ? url.href : null;
  } catch {
    return null;
  }
}

function inline(text: string, root: string): ReactNode[] {
  const pattern = /(\x60+)([^\x60]+)\1|(!?)\[([^\]\n]*)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|(?<!\*)\*([^*\n]+)\*(?!\*)/g;
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index;
    if (end < at) parts.push(text.slice(end, at));
    if (match[1]) parts.push(<code key={at}>{match[2]}</code>);
    else if (match[5]) {
      const url = safeUrl(match[5], match[3] === "!", root);
      if (!url) parts.push(match[0]);
      else if (match[3]) parts.push(<img key={at} loading="lazy" referrerPolicy="no-referrer" src={url} alt={match[4]} />);
      else parts.push(<a key={at} href={url} rel="noreferrer">{match[4]}</a>);
    } else if (match[6]) parts.push(<strong key={at}>{match[6]}</strong>);
    else parts.push(<em key={at}>{match[7]}</em>);
    end = at + match[0].length;
  }
  if (end < text.length) parts.push(text.slice(end));
  return parts;
}

type Context = { root: string; files?: Record<string, FileInfo>; highlights?: Record<number, string> };

function renderBlock(block: Block, index: number, { root, files, highlights }: Context) {
  const format = (text: string) => inline(text, root);
  switch (block.kind) {
    case "heading": return createElement("h" + block.depth, { id: block.id, key: index }, format(block.text));
    case "code": {
      const html = highlights?.[index];
      return <div className="code-block" key={index}>
        <div className="code-bar"><span className="code-dots" aria-hidden="true"><i /><i /><i /></span><span className="code-lang">{block.language || "text"}</span><CopyButton value={block.text} /></div>
        {html ? <pre className="shiki-pre"><code dangerouslySetInnerHTML={{ __html: html }} /></pre> : <pre><code>{block.text}</code></pre>}
      </div>;
    }
    case "attachment": {
      const resolved = resolveAttachment(block.href, root);
      if (!resolved) return <p key={index}>{block.label}</p>;
      return <AttachmentCard key={index} resolved={resolved} label={block.label} info={resolved.key ? files?.[resolved.key] : undefined} />;
    }
    case "list": return createElement(block.ordered ? "ol" : "ul", { key: index }, block.items.map((item, at) => <li key={at}>{format(item)}</li>));
    case "table": return <div className="table-wrap" key={index}><table><thead><tr>{block.rows[0].map((cell, i) => <th scope="col" key={i}>{format(cell)}</th>)}</tr></thead><tbody>{block.rows.slice(1).map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{format(cell)}</td>)}</tr>)}</tbody></table></div>;
    case "quote": return <blockquote key={index}>{format(block.text)}</blockquote>;
    case "rule": return <hr key={index} />;
    case "paragraph": return <p key={index}>{format(block.text)}</p>;
  }
}

export function Markdown({ blocks, ...context }: { blocks: Block[] } & Context) {
  return <div className="markdown-body">{blocks.map((block, index) => renderBlock(block, index, context))}</div>;
}
