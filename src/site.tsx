import { Archive, BookOpen, Home, Search, Tags, Users } from "lucide-react";
import { NoteIndex } from "./note-index";
import { Article } from "./article";
import type { Note, NotePreview } from "./note-model";

export type SitePage = {
  root: string;
  view: "home" | "archive" | "tags" | "article";
  notes: NotePreview[];
  note?: Note;
};

export function Site({ root, view, notes, note }: SitePage) {
  return <>
    <a className="skip-link" href="#main-content">跳到正文</a>
    <header className="site-header">
      <div className="wrap navigation">
        <a className="brand" href={root} aria-label="解题手记首页"><span className="brand-mark" aria-hidden="true"><BookOpen size={20} strokeWidth={2} /><i /></span><span>解题手记</span></a>
        <nav className="nav-links" aria-label="站点导航">
          <a href={root} aria-current={view === "home" ? "page" : undefined}><Home size={16} />首页</a>
          <a href={root + "archives/"} aria-current={view === "archive" ? "page" : undefined}><Archive size={16} />归档</a>
          <a href={root + "tags/"} aria-current={view === "tags" ? "page" : undefined}><Tags size={16} />标签</a>
          <a className="association-link" href="https://solve-notes-club.qingcen666.chatgpt.site/"><Users size={16} />协会入口</a>
        </nav>
        <div className="nav-actions">
          <a href={root + "?focus=search#notes-list"} className="icon-button" aria-label="搜索笔记"><Search size={20} /></a>
        </div>
      </div>
    </header>
    {view === "article" && note ? <Article root={root} note={note} notes={notes} />
      : view !== "article" && <NoteIndex root={root} view={view} notes={notes} />}
    <footer className="site-footer"><div className="wrap"><span><BookOpen size={16} /> 解题手记</span><span>CTF · 刷题笔记与复盘</span></div></footer>
  </>;
}
