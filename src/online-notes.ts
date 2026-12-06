import type { Note, NotePreview } from "./note-model";

const writerOrigin = process.env.BLOG_WRITER_ORIGIN || "https://solve-notes-editor.qingcen666.chatgpt.site";
export const WRITER_URL = writerOrigin + "/write";
const feed = writerOrigin + "/api/public-notes";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export function uploadedImageUrl(path: string) {
  const match = path.match(/^\/api\/note-images\/([^/]+)\/([^/]+)$/);
  return match && uuid.test(match[1]) && uuid.test(match[2]) ? writerOrigin + path : null;
}

export function noteHref(root: string, note: Pick<Note, "slug" | "online">) {
  return note.online ? root + "read/?note=" + encodeURIComponent(note.slug) : root + "posts/" + note.slug + "/";
}

export async function loadOnlineNotes(signal: AbortSignal): Promise<NotePreview[]> {
  const response = await fetch(feed, { signal, credentials: "omit" });
  if (!response.ok) throw new Error("暂时无法加载在线笔记。");
  const result = await response.json() as { notes?: NotePreview[] };
  if (!Array.isArray(result.notes)) throw new Error("在线笔记格式有误。");
  return result.notes.map((note) => ({ ...note, online: true }));
}

export async function loadOnlineNote(slug: string, signal: AbortSignal): Promise<Note | null> {
  if (!uuid.test(slug)) return null;
  const response = await fetch(feed + "?note=" + encodeURIComponent(slug), { signal, credentials: "omit" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("暂时无法加载这篇笔记。");
  const result = await response.json() as { note: Note };
  return { ...result.note, online: true };
}
