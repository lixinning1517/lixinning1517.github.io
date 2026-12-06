import { BookOpen, CalendarDays, Clock3, List } from "lucide-react";
import { CopyButton } from "./copy-button";
import { Markdown } from "./markdown";
import { parseMarkdown } from "./markdown-blocks";
import { displayDate, getCategory, toPreview, type Note, type NotePreview } from "./note-model";
import { noteHref } from "./online-notes";

export function Article({ root, note, notes }: { root: string; note: Note; notes: NotePreview[] }) {
  const { minutes } = toPreview(note);
  const blocks = parseMarkdown(note.body);
  const headings = blocks.filter((block) => block.kind === "heading");
  const related = notes.filter((item) => item.slug !== note.slug)
    .sort((a, b) => Number(b.category === note.category) - Number(a.category === note.category)).slice(0, 3);

  return <main id="main-content" className="wrap site-main post-main">
    <nav className="trail" aria-label="当前位置"><a href={root}>首页</a><span>/</span><a href={root + "archives/"}>笔记</a><span>/</span><span>{note.category}</span></nav>
    <header className="post-hero">
      <div className="post-hero-inner">
        <div className="note-meta">
          <a href={root + "?category=" + encodeURIComponent(note.category) + "#notes-list"} className={"category-label tone-" + getCategory(note.category).tone}>{note.category}</a>
          {note.platform && <span>{note.platform}</span>}
          {note.sample && <span className="post-marker">示例笔记</span>}
        </div>
        <h1>{note.title}</h1>
        {note.summary && <p>{note.summary}</p>}
        <div className="post-date"><time dateTime={note.date}><CalendarDays size={16} />{displayDate(note.date)}</time><span><Clock3 size={16} />{minutes} 分钟阅读</span></div>
      </div>
    </header>
    <div className="index-grid post-grid">
      <article className="article-card">
        <div className="article-tools">
          <div className="chip-row">{note.tags.map((tag) => <a key={tag} className="mini-tag" href={root + "tags/?tag=" + encodeURIComponent(tag)}>{"#" + tag}</a>)}</div>
          <CopyButton link />
        </div>
        {headings.length > 1 && <details className="mobile-toc"><summary><List size={18} />文章目录</summary><nav aria-label="移动端文章目录">{headings.map((item) => <a key={item.id} href={"#" + item.id}>{item.text}</a>)}</nav></details>}
        <Markdown blocks={blocks} root={root} />
      </article>
      <aside className="side-stack post-sidebar">
        {headings.length > 1 && <section className="side-card toc">
          <h2><List size={19} />文章目录</h2>
          <nav aria-label="文章目录">{headings.map((item) => <a key={item.id} href={"#" + item.id} data-depth={item.depth}>{item.text}</a>)}</nav>
        </section>}
        {related.length > 0 && <section className="side-card related"><h2><BookOpen size={18} />更多笔记</h2>{related.map((item) => <a href={noteHref(root, item)} key={item.slug}>{item.title}</a>)}</section>}
      </aside>
    </div>
  </main>;
}
