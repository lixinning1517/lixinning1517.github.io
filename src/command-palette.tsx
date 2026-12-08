import { CornerDownLeft, FileText, Paperclip, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CategoryIcon } from "./category-icon";
import { displayDate, type NotePreview } from "./note-model";
import { noteHref } from "./online-notes";

export const OPEN_PALETTE = "open-command-palette";

function score(note: NotePreview, terms: string[]) {
  if (!terms.length) return 1;
  const title = note.title.toLowerCase();
  const rest = [note.summary, note.category, note.platform, ...note.tags].join(" ").toLowerCase();
  let total = 0;
  for (const term of terms) {
    if (title.includes(term)) total += title.startsWith(term) ? 6 : 4;
    else if (note.tags.some((tag) => tag.toLowerCase() === term)) total += 3;
    else if (rest.includes(term)) total += 1;
    else return 0;
  }
  return total;
}

export function CommandPalette({ notes, root }: { notes: NotePreview[]; root: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
      if ((event.key === "k" || event.key === "K") && (event.ctrlKey || event.metaKey)) { event.preventDefault(); setOpen((value) => !value); }
      else if (event.key === "/" && !typing && !open) { event.preventDefault(); setOpen(true); }
    };
    const external = () => setOpen(true);
    window.addEventListener("keydown", key);
    window.addEventListener(OPEN_PALETTE, external);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener(OPEN_PALETTE, external); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelected(0);
    const previous = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => input.current?.focus());
    document.documentElement.classList.add("palette-open");
    return () => { document.documentElement.classList.remove("palette-open"); previous?.focus?.(); };
  }, [open]);

  const results = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return notes.map((note) => ({ note, rank: score(note, terms) })).filter((item) => item.rank > 0)
      .sort((a, b) => b.rank - a.rank || b.note.date.localeCompare(a.note.date)).slice(0, 8).map((item) => item.note);
  }, [notes, query]);

  useEffect(() => { list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }); }, [selected]);

  if (!open) return null;

  const go = (note?: NotePreview) => { if (note) window.location.href = noteHref(root, note); };
  const onKey = (event: ReactKeyboardEvent) => {
    if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown") { event.preventDefault(); setSelected((value) => Math.min(value + 1, results.length - 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setSelected((value) => Math.max(value - 1, 0)); }
    else if (event.key === "Enter") go(results[selected]);
  };

  return <div className="palette-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
    <div className="palette" role="dialog" aria-modal="true" aria-label="搜索笔记" onKeyDown={onKey}>
      <label className="palette-input">
        <span className="palette-prompt" aria-hidden="true">❯</span>
        <span className="sr-only">搜索笔记</span>
        <input ref={input} value={query} onChange={(event) => { setQuery(event.target.value); setSelected(0); }}
          placeholder="grep 标题 / 标签 / 分类…" role="combobox" aria-expanded="true" aria-controls="palette-results"
          aria-activedescendant={results[selected] ? "palette-" + results[selected].slug : undefined} />
        <kbd>Esc</kbd>
      </label>
      {results.length ? <ul className="palette-results" id="palette-results" role="listbox" ref={list}>
        {results.map((note, index) => <li key={note.slug} id={"palette-" + note.slug} role="option" aria-selected={index === selected}
          onMouseMove={() => setSelected(index)} onClick={() => go(note)}>
          <CategoryIcon name={note.category} size={16} />
          <span className="palette-title"><strong>{note.title}</strong><small>{note.category} · {displayDate(note.date)}{note.tags.length ? " · #" + note.tags.slice(0, 3).join(" #") : ""}</small></span>
          {(note.fileCount ?? 0) > 0 && <span className="palette-files" title="含附件"><Paperclip size={13} />{note.fileCount}</span>}
          <CornerDownLeft size={15} className="palette-enter" />
        </li>)}
      </ul> : <div className="palette-empty"><FileText size={22} /><span>没有匹配的笔记：<code>{query}</code></span></div>}
      <div className="palette-footer"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 打开</span><span><Search size={12} /> {notes.length} 篇笔记</span></div>
    </div>
  </div>;
}
