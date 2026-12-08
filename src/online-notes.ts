import type { Note, NotePreview } from "./note-model";

const writerOrigin = (process.env.BLOG_WRITER_ORIGIN || "").replace(/\/+$/, "");
export const WRITER_ENABLED = Boolean(writerOrigin);
export const WRITER_URL = writerOrigin ? writerOrigin + "/write" : "";
const feed = writerOrigin ? writerOrigin + "/api/public-notes" : "";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export function uploadedImageUrl(path: string) {
  if (!writerOrigin) return null;
  const match = path.match(/^\/api\/note-images\/([^/]+)\/([^/]+)$/);
  return match && uuid.test(match[1]) && uuid.test(match[2]) ? writerOrigin + path : null;
}

/** Attachments uploaded through the writer backend (requires the backend to expose /api/note-files). */
export function uploadedFileUrl(path: string) {
  if (!writerOrigin) return null;
  const match = path.match(/^\/api\/note-files\/([^/]+)\/([^/]+)$/);
  return match && uuid.test(match[1]) && uuid.test(match[2]) ? writerOrigin + path : null;
}

export type ResolvedAttachment = { url: string; key?: string; external: boolean };

/**
 * Resolve an attachment reference to a safe URL.
 * - `assets/...` or `/assets/...`: a file in this repository (key = normalized path for build-time info)
 * - bare relative path (front matter only): resolved against assets/posts/<slug>/
 * - `/api/note-files/<uuid>/<uuid>`: uploaded through the writer backend
 * - `https://...`: external link (e.g. GitHub Releases)
 */
export function resolveAttachment(value: string, root: string, slug?: string): ResolvedAttachment | null {
  const uploaded = uploadedFileUrl(value);
  if (uploaded) return { url: uploaded, external: false };
  let path = value.replace(/^\.\//, "");
  if (slug && !/^\/?assets\//.test(path) && !/^[a-z]+:/i.test(path)) path = "assets/posts/" + slug + "/" + path;
  if (/^\/?assets\/[\p{Letter}\p{Number}_./%+-]+$/u.test(path) && !path.split("/").includes("..")) {
    const key = path.replace(/^\//, "");
    return { url: root + key, key: safeDecode(key), external: false };
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? { url: url.href, external: true } : null;
  } catch {
    return null;
  }
}

function safeDecode(value: string) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function noteHref(root: string, note: Pick<Note, "slug" | "online">) {
  return note.online ? root + "read/?note=" + encodeURIComponent(note.slug) : root + "posts/" + note.slug + "/";
}

export async function loadOnlineNotes(signal: AbortSignal): Promise<NotePreview[]> {
  if (!feed) return [];
  const response = await fetch(feed, { signal, credentials: "omit" });
  if (!response.ok) throw new Error("暂时无法加载在线笔记。");
  const result = await response.json() as { notes?: NotePreview[] };
  if (!Array.isArray(result.notes)) throw new Error("在线笔记格式有误。");
  return result.notes.map((note) => ({ ...note, online: true }));
}

export async function loadOnlineNote(slug: string, signal: AbortSignal): Promise<Note | null> {
  if (!feed || !uuid.test(slug)) return null;
  const response = await fetch(feed + "?note=" + encodeURIComponent(slug), { signal, credentials: "omit" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("暂时无法加载这篇笔记。");
  const result = await response.json() as { note: Note };
  return { ...result.note, online: true };
}
