import { ArrowLeft, BookOpen, CalendarDays, Clock3, List, Paperclip } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { AttachmentCard } from "./attachment";
import { CopyButton } from "./copy-button";
import { Markdown } from "./markdown";
import { parseMarkdown } from "./markdown-blocks";
import { displayDate, getCategory, toPreview, type Note, type NotePreview } from "./note-model";
import { noteHref, resolveAttachment } from "./online-notes";

function useReadingProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const article = document.querySelector(".article-card");
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.6;
      setProgress(Math.min(1, Math.max(0, -rect.top / Math.max(total, 1))));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); cancelAnimationFrame(frame); };
  }, []);
  return progress;
}

function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState("");
  const key = ids.join("|");
  useEffect(() => {
    if (!ids.length || !("IntersectionObserver" in window)) return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting));
      const first = ids.find((id) => visible.get(id));
      if (first) setActive(first);
    }, { rootMargin: "0px 0px -70% 0px" });
    ids.forEach((id) => { const element = document.getElementById(id); if (element) observer.observe(element); });
    return () => observer.disconnect();
  }, [key]);
  return active;
}

export function Article({ root, note, notes }: { root: string; note: Note; notes: NotePreview[] }) {
  const { minutes, fileCount } = toPreview(note);
  const blocks = parseMarkdown(note.body);
  const headings = blocks.filter((block) => block.kind === "heading");
  const attachments = (note.attachments ?? []).map((item) => ({ item, resolved: resolveAttachment(item.file, root, note.slug) }));
  const toc = [...headings.map((item) => ({ id: item.id, text: item.text, depth: item.depth })), ...(attachments.length ? [{ id: "attachments", text: "附件下载", depth: 2 }] : [])];
  const related = notes.filter((item) => item.slug !== note.slug)
    .sort((a, b) => Number(b.category === note.category) - Number(a.category === note.category)).slice(0, 3);
  const progress = useReadingProgress();
  const active = useActiveHeading(toc.map((item) => item.id));
  const tone = getCategory(note.category).tone;

  function handleBack(event: MouseEvent<HTMLAnchorElement>) {
    try {
      if (window.history.length > 1 && document.referrer && new URL(document.referrer).origin === window.location.origin) {
        event.preventDefault();
        window.history.back();
      }
    } catch { /* fall back to href */ }
  }

  return <main id="main-content" className="wrap site-main post-main">
    <div className="reading-progress" aria-hidden="true" style={{ transform: "scaleX(" + progress + ")" }} />
    <div className="post-topbar">
      <a className="back-btn" href={root + "#notes-list"} onClick={handleBack}><ArrowLeft size={16} /><span>返回上一级</span></a>
      <nav className="trail" aria-label="当前位置"><a href={root}>~</a><span>/</span><a href={root + "archives/"}>notes</a><span>/</span><span>{note.category.toLowerCase()}</span></nav>
    </div>
    <header className={"post-hero hero-tone-" + tone}>
      <div className="post-hero-inner">
        <div className="note-meta">
          <a href={root + "?category=" + encodeURIComponent(note.category) + "#notes-list"} className={"category-label tone-" + tone}>{note.category}</a>
          {note.platform && <span className="meta-pill">{note.platform}</span>}
          {note.sample && <span className="post-marker">示例笔记</span>}
        </div>
        <h1>{note.title}</h1>
        {note.summary && <p>{note.summary}</p>}
        <div className="post-date">
          <time dateTime={note.date}><CalendarDays size={16} />{displayDate(note.date)}</time>
          <span><Clock3 size={16} />{minutes} 分钟阅读</span>
          {fileCount > 0 && <a href={attachments.length ? "#attachments" : "#main-content"}><Paperclip size={16} />{fileCount} 个附件</a>}
        </div>
      </div>
    </header>
    <div className="index-grid post-grid">
      <article className="article-card">
        <div className="article-tools">
          <div className="chip-row">{note.tags.map((tag) => <a key={tag} className="mini-tag" href={root + "tags/?tag=" + encodeURIComponent(tag)}>{"#" + tag}</a>)}</div>
          <CopyButton link />
        </div>
        {toc.length > 1 && <details className="mobile-toc"><summary><List size={18} />文章目录</summary><nav aria-label="移动端文章目录">{toc.map((item) => <a key={item.id} href={"#" + item.id}>{item.text}</a>)}</nav></details>}
        <Markdown blocks={blocks} root={root} files={note.files} highlights={note.highlights} />
        {attachments.length > 0 && <section className="attachments-section" id="attachments" aria-labelledby="attachments-title">
          <h2 id="attachments-title"><Paperclip size={20} />附件下载</h2>
          <div className="attachment-list">
            {attachments.map(({ item, resolved }) => resolved && <AttachmentCard key={item.file} resolved={resolved} label={item.file.split("/").pop() ?? item.file} title={item.title} note={item.note} info={resolved.key ? note.files?.[resolved.key] : undefined} />)}
          </div>
        </section>}
        <div className="article-footer-nav">
          <a className="back-btn" href={root + "#notes-list"} onClick={handleBack}><ArrowLeft size={16} /><span>返回上一级</span></a>
        </div>
      </article>
      <aside className="side-stack post-sidebar">
        {toc.length > 1 && <section className="side-card toc">
          <h2><List size={19} />文章目录</h2>
          <nav aria-label="文章目录">{toc.map((item) => <a key={item.id} href={"#" + item.id} data-depth={item.depth} className={active === item.id ? "is-active" : undefined}>{item.text}</a>)}</nav>
        </section>}
        {related.length > 0 && <section className="side-card related"><h2><BookOpen size={18} />更多笔记</h2>{related.map((item) => <a href={noteHref(root, item)} key={item.slug}><span className={"related-dot tone-" + getCategory(item.category).tone} />{item.title}</a>)}</section>}
      </aside>
    </div>
  </main>;
}
