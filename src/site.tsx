import { Archive, BookOpen, Home, PenLine, Search, Tags, Terminal } from "lucide-react";
import { useEffect, useState } from "react";
import { NoteIndex } from "./note-index";
import { Article } from "./article";
import { OnlineArticle } from "./online-article";
import { CommandPalette, OPEN_PALETTE } from "./command-palette";
import { AccentToggle, SiteEffects, ThemeToggle } from "./effects";
import { loadOnlineNotes, WRITER_ENABLED, WRITER_URL } from "./online-notes";
import type { Note, NotePreview } from "./note-model";

export type SitePage = {
  root: string;
  view: "home" | "archive" | "tags" | "article" | "online";
  notes: NotePreview[];
  note?: Note;
};

export function Site({ root, view, notes, note }: SitePage) {
  const [online, setOnline] = useState<NotePreview[]>([]);
  const [feedError, setFeedError] = useState(false);

  useEffect(() => {
    if (!WRITER_ENABLED) return;
    const controller = new AbortController();
    loadOnlineNotes(controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setOnline(loaded);
    }).catch(() => {
      if (!controller.signal.aborted) setFeedError(true);
    });
    return () => controller.abort();
  }, []);

  const listed = online.length
    ? [...online, ...notes.filter((item) => !item.sample)].sort((a, b) => b.date.localeCompare(a.date))
    : notes;

  return <>
    <a className="skip-link" href="#main-content">跳到正文</a>
    <div className="bg-orbs" aria-hidden="true"><i /><i /><i /></div>
    <header className="site-header">
      <div className="wrap navigation">
        <a className="brand" href={root} aria-label="解题手记首页">
          <span className="brand-mark" aria-hidden="true"><Terminal size={19} strokeWidth={2.2} /><i /></span>
          <span className="brand-text">解题手记<small>~/writeups</small></span>
        </a>
        <nav className="nav-links" aria-label="站点导航">
          <a href={root} aria-current={view === "home" ? "page" : undefined}><Home size={16} />首页</a>
          <a href={root + "archives/"} aria-current={view === "archive" ? "page" : undefined}><Archive size={16} />归档</a>
          <a href={root + "tags/"} aria-current={view === "tags" ? "page" : undefined}><Tags size={16} />标签</a>
        </nav>
        <div className="nav-actions">
          <a href={root + "?focus=search#notes-list"} className="search-trigger" aria-label="搜索笔记（Ctrl + K）"
            onClick={(event) => { event.preventDefault(); window.dispatchEvent(new Event(OPEN_PALETTE)); }}>
            <Search size={16} /><span>搜索</span><kbd>Ctrl K</kbd>
          </a>
          <AccentToggle />
          <ThemeToggle />
          {WRITER_ENABLED && <a href={WRITER_URL} className="button blog-write"><PenLine size={16} /><span>写笔记</span></a>}
        </div>
      </div>
    </header>
    {view === "article" && note && <Article root={root} note={note} notes={listed} />}
    {view === "online" && <OnlineArticle root={root} notes={listed} />}
    {view !== "article" && view !== "online" && <NoteIndex root={root} view={view} notes={listed} feedError={feedError} />}
    <footer className="site-footer">
      <div className="wrap">
        <span><BookOpen size={16} /> 解题手记</span>
        <span className="footer-mono">CTF · 刷题笔记与复盘 <b>//</b> EOF</span>
      </div>
    </footer>
    <CommandPalette notes={listed} root={root} />
    <SiteEffects />
  </>;
}
