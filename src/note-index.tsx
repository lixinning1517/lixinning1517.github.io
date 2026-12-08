import { Archive, BookOpen, CalendarDays, Clock3, FileText, FolderOpen, ListFilter, Paperclip, Search, Tag, Tags, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { categories, displayDate, getCategory, type NotePreview } from "./note-model";
import { CategoryIcon } from "./category-icon";
import { MatrixRain } from "./effects";
import { OPEN_PALETTE } from "./command-palette";
import { noteHref } from "./online-notes";

type View = "home" | "archive" | "tags";
type Props = {
  notes: NotePreview[];
  root: string;
  view: View;
  feedError: boolean;
};

function NoteCard({ note, root }: { note: NotePreview; root: string }) {
  return <article className={"note-card card-tone-" + getCategory(note.category).tone}>
    <CategoryIcon name={note.category} />
    <div className="note-card-content">
      <div className="note-meta">
        <span className={"category-label tone-" + getCategory(note.category).tone}>{note.category}</span>
        {note.platform && <span>{note.platform}</span>}
        <time dateTime={note.date}><CalendarDays size={13} />{displayDate(note.date)}</time>
        {note.sample && <span className="sample-label">示例</span>}
      </div>
      <h3><a href={noteHref(root, note)}>{note.title}</a></h3>
      {note.summary && <p>{note.summary}</p>}
      <div className="note-bottom">
        <div className="chip-row">{note.tags.map((tag) => <a className="mini-tag" key={tag} href={root + "tags/?tag=" + encodeURIComponent(tag)}>{"#" + tag}</a>)}</div>
        <span className="duration"><Clock3 size={13} />{note.minutes} 分钟</span>
        {(note.fileCount ?? 0) > 0 && <span className="file-badge" title="含附件"><Paperclip size={13} />{note.fileCount}</span>}
      </div>
    </div>
  </article>;
}

export function NoteIndex({ notes, root, view, feedError }: Props) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const searchField = useRef<HTMLInputElement>(null);
  const counts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  notes.forEach((note) => {
    counts.set(note.category, (counts.get(note.category) ?? 0) + 1);
    note.tags.forEach((item) => tagCounts.set(item, (tagCounts.get(item) ?? 0) + 1));
  });
  const tags = [...tagCounts].sort((a, b) => b[1] - a[1]);
  const shownCategories = categories.filter((item, index) => index < 5 || counts.has(item.name));
  const searchTerms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = notes.filter((note) => {
    const fields = [note.title, note.summary, note.category, note.platform, ...note.tags].join(" ").toLowerCase();
    return (!category || note.category === category) && (!tag || note.tags.includes(tag)) && searchTerms.every((term) => fields.includes(term));
  });
  const years = [...new Set(filtered.map((note) => note.date.slice(0, 4)))];
  const title = view === "archive" ? "笔记归档" : view === "tags" ? "笔记标签" : "最新笔记";
  const reset = () => { setSearch(""); setCategory(""); setTag(""); };
  const browse = (selected: string) => {
    setCategory(selected);
    setTag("");
    document.getElementById("notes-list")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    setCategory(query.get("category") ?? "");
    setTag(query.get("tag") ?? "");
    if (query.get("focus") === "search") searchField.current?.focus();
  }, []);

  return <main className="wrap site-main" id="main-content">
    {view === "home" ? <div className="hero-wrap">
      <section className="hero" aria-labelledby="hero-title">
        <MatrixRain />
        <div className="hero-grid" aria-hidden="true" />
        <div className="terminal">
          <div className="terminal-bar" aria-hidden="true"><span className="code-dots"><i /><i /><i /></span><span>root@ctf: ~/writeups — zsh</span></div>
          <div className="terminal-body">
            <p className="prompt" aria-hidden="true"><span className="ps1">root@ctf</span>:<span className="path">~/writeups</span>$ <span className="typed">cat README.md</span></p>
            <div className="hero-kicker"><span></span> CTF WRITEUP JOURNAL</div>
            <h1 id="hero-title" className="glitch" data-text="解题手记">解题手记</h1>
            <p className="hero-lead">记录每一道题的思路、踩坑与复盘。<span className="hero-sub">Pwn · Reverse · Web · Crypto · Misc</span></p>
            <div className="hero-actions">
              <a href="#notes-list" className="button hero-button"><BookOpen size={18} />浏览笔记</a>
              <button type="button" className="button ghost-button" onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE))}><Search size={17} />快速搜索<kbd>Ctrl K</kbd></button>
            </div>
            <p className="prompt prompt-idle" aria-hidden="true"><span className="ps1">root@ctf</span>:<span className="path">~/writeups</span>$ <span className="cursor" /></p>
          </div>
        </div>
      </section>
      <div className="stats" aria-label="笔记统计">
        <div><FileText size={21} /><strong>{notes.length}</strong><span>篇笔记</span></div>
        <div><FolderOpen size={21} /><strong>{counts.size}</strong><span>个分类</span></div>
        <div><Tag size={21} /><strong>{tags.length}</strong><span>个标签</span></div>
        <div><Paperclip size={21} /><strong>{notes.reduce((sum, note) => sum + (note.fileCount ?? 0), 0)}</strong><span>个附件</span></div>
      </div>
    </div> : <div className="inner-heading">
      <span className="inner-heading-icon">{view === "archive" ? <Archive size={24} /> : <Tags size={24} />}</span>
      <div><h1>{title}</h1><p>{view === "archive" ? "按时间回看已发布的笔记。" : "按知识点查找相关笔记。"}</p></div>
    </div>}

    <div className="index-grid" id="notes-list">
      <section className="results-panel" aria-label={title}>
        {feedError && <p className="feed-notice" role="status">在线笔记暂时无法加载，请稍后刷新。</p>}
        <div className="section-header">
          {view === "home" ? <h2><span></span>{title}</h2> : <h2><span></span>笔记列表</h2>}
          <label className="search-box">
            <Search size={17} /><span className="sr-only">搜索笔记</span>
            <input type="search" ref={searchField} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索标题、标签…" />
          </label>
        </div>
        {view === "tags" ? <div className="filters" aria-label="标签筛选">
          <button type="button" aria-pressed={!tag} onClick={() => { setTag(""); setCategory(""); }}>全部标签</button>
          {tags.map(([item, count]) => <button type="button" key={item} aria-pressed={tag === item} onClick={() => { setTag(tag === item ? "" : item); setCategory(""); }}>{"#" + item} <span className="filter-count">{count}</span></button>)}
        </div> : <div className="filters" aria-label="分类筛选">
          <button type="button" aria-pressed={!category} onClick={() => { setCategory(""); setTag(""); }}>全部</button>
          {shownCategories.map((item) => <button type="button" key={item.name} aria-pressed={category === item.name} onClick={() => { setCategory(item.name); setTag(""); }}>{item.name}</button>)}
        </div>}
        {((view === "tags" && category) || search || tag || category) && <div className="active-filters"><span aria-live="polite">{filtered.length} 篇笔记{category ? " · " + category : ""}{tag ? " · #" + tag : ""}</span><button type="button" onClick={reset}><X size={14} />清除筛选</button></div>}
        {filtered.length === 0 ? <div className="empty-state"><Search size={27} /><h3>没有找到相关笔记</h3><button className="button subtle" type="button" onClick={reset}>查看全部</button></div>
          : view === "archive" ? <div className="archive-list">{years.map((year) => <section key={year}><h3>{year} 年</h3>{filtered.filter((note) => note.date.startsWith(year)).map((note) => <a href={noteHref(root, note)} key={note.slug}><time dateTime={note.date}>{displayDate(note.date).slice(5)}</time><strong>{note.title}</strong><span>{note.category}</span></a>)}</section>)}</div>
          : <div className="note-stack">{filtered.map((note) => <NoteCard key={note.slug} note={note} root={root} />)}</div>}
      </section>
      <aside className="side-stack" aria-label="笔记索引">
        <section className="side-card">
          <h2><ListFilter size={19} />分类浏览</h2>
          <div className="category-list">{shownCategories.map((item) => <button type="button" key={item.name} aria-pressed={category === item.name} onClick={() => browse(category === item.name ? "" : item.name)}>
            <CategoryIcon name={item.name} size={15} /><span>{item.name}</span><small>{counts.get(item.name) ?? 0}</small>
          </button>)}</div>
        </section>
        <section className="side-card tags-card">
          <h2><Tag size={18} />笔记标签</h2>
          <div className="chip-row">{tags.map(([item]) => <a key={item} className="mini-tag" href={root + "tags/?tag=" + encodeURIComponent(item)}>{"#" + item}</a>)}</div>
        </section>
      </aside>
    </div>
  </main>;
}
