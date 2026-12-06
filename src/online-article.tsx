import { BookOpen, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Article } from "./article";
import { loadOnlineNote } from "./online-notes";
import type { Note, NotePreview } from "./note-model";

type Result = { status: "loading" | "missing" | "error" } | { status: "ready"; note: Note };

export function OnlineArticle({ root, notes }: { root: string; notes: NotePreview[] }) {
  const [result, setResult] = useState<Result>({ status: "loading" });
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const slug = new URLSearchParams(window.location.search).get("note") ?? "";
    loadOnlineNote(slug, controller.signal).then((note) => {
      if (controller.signal.aborted) return;
      setResult(note ? { status: "ready", note } : { status: "missing" });
      if (note) document.title = note.title + " · 解题手记";
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ status: "error" });
    });
    return () => controller.abort();
  }, [attempt]);

  if (result.status === "ready") return <Article root={root} note={result.note} notes={notes} />;

  return <main id="main-content" className="wrap site-main">
    <section className="empty-state reader-state" aria-live="polite">
      {result.status === "loading" ? <LoaderCircle size={24} aria-hidden="true" /> : <BookOpen size={24} aria-hidden="true" />}
      <h1>{result.status === "loading" ? "正在加载笔记…" : result.status === "missing" ? "找不到这篇笔记" : "暂时无法加载笔记"}</h1>
      {result.status === "error" && <button type="button" className="button subtle" onClick={() => {
        setResult({ status: "loading" });
        retry((previous) => previous + 1);
      }}>重试</button>}
      <a className="button subtle" href={root}>返回博客</a>
    </section>
  </main>;
}
