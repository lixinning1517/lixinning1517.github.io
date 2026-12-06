import { Archive, BookOpen, Home, PenLine, Search, Tags } from "lucide-react";
import { useEffect, useState } from "react";
import { NoteIndex } from "./note-index";
import { Article } from "./article";
import { OnlineArticle } from "./online-article";
import { loadOnlineNotes, WRITER_URL } from "./online-notes";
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
    <header className="site-header">
      <div className="wrap navigation">
        <a className="brand" href={root} aria-label="解题手记首页"><span className="brand-mark" aria-hidden="true"><BookOpen size={20} strokeWidth={2} /><i /></span><span>解题手记</span></a>
        <nav className="nav-links" aria-label="站点导航">
          <a href={root} aria-current={view === "home" ? "page" : undefined}><Home size={16} />首页</a>
          <a href={root + "archives/"} aria-current={view === "archive" ? "page" : undefined}><Archive size={16} />归档</a>
          <a href={root + "tags/"} aria-current={view === "tags" ? "page" : undefined}><Tags size={16} />标签</a>
        </nav>
        <div className="nav-actions">
          <a href={root + "?focus=search#notes-list"} className="icon-button" aria-label="搜索笔记"><Search size={20} /></a>
          <a href={WRITER_URL} className="button blog-write"><PenLine size={16} /><span>写笔记</span></a>
        </div>
      </div>
    </header>
    {view === "article" && note && <Article root={root} note={note} notes={listed} />}
    {view === "online" && <OnlineArticle root={root} notes={listed} />}
    {view !== "article" && view !== "online" && <NoteIndex root={root} view={view} notes={listed} feedError={feedError} />}
    <footer className="site-footer"><div className="wrap"><span><BookOpen size={16} /> 解题手记</span><span>CTF · 刷题笔记与复盘</span></div></footer>
  </>;
}
