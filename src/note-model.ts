export const categories = [
  { name: "Web", tone: "web", icon: "globe" },
  { name: "Pwn", tone: "pwn", icon: "terminal" },
  { name: "Reverse", tone: "reverse", icon: "layers" },
  { name: "Crypto", tone: "crypto", icon: "lock" },
  { name: "Misc", tone: "misc", icon: "grid" },
  { name: "算法", tone: "algorithm", icon: "branch" },
  { name: "其他", tone: "misc", icon: "book" },
] as const;

export type NoteInput = {
  title: string;
  category: string;
  platform: string;
  tags: string[];
  summary: string;
  body: string;
  date: string;
  published: boolean;
  attachments?: AttachmentMeta[];
};

/** Front matter attachment entry. `file` is relative to assets/posts/<slug>/ or an https URL. */
export type AttachmentMeta = { file: string; title?: string; note?: string };
/** Build-time facts about a local attachment, keyed by its normalized assets/... path. */
export type FileInfo = { size: number; sha256: string };

export type Note = NoteInput & {
  slug: string;
  sample?: boolean;
  online?: boolean;
  files?: Record<string, FileInfo>;
  highlights?: Record<number, string>;
};
export type NotePreview = Omit<Note, "body" | "files" | "highlights" | "attachments"> & { minutes: number; fileCount: number };

export const ATTACHMENT_LINE = /^\s*\[\u{1F4CE}\s*([^\]\n]*)\]\(([^)\s]+)\)\s*$/u;

/** Number of attachments a note exposes (front matter list + standalone 📎 links in the body). */
export function countAttachments(note: Pick<NoteInput, "body" | "attachments">) {
  const inline = note.body.split("\n").filter((line) => ATTACHMENT_LINE.test(line)).length;
  return inline + (note.attachments?.length ?? 0);
}

export function getCategory(name: string) {
  return categories.find((category) => category.name === name) ?? categories[categories.length - 1];
}

export function displayDate(date: string) {
  return date.replaceAll("-", ".");
}

export function toPreview(note: Note): NotePreview {
  const { body, files: _files, highlights: _highlights, attachments, ...preview } = note;
  const characters = body.match(/[\p{Script=Han}]|\b[\w-]+\b/gu)?.length ?? 0;
  return { ...preview, minutes: Math.max(1, Math.ceil(characters / 220)), fileCount: countAttachments({ body, attachments }) };
}

export function parseNote(input: unknown): NoteInput | null {
  if (!input || typeof input !== "object") return null;
  const data = input as Record<string, unknown>;
  const getString = (name: string) => typeof data[name] === "string" ? data[name].trim() : "";
  const title = getString("title");
  const category = getString("category");
  const platform = getString("platform");
  const summary = getString("summary");
  const body = getString("body");
  const date = getString("date");
  const parsedDate = new Date(date + "T00:00:00Z");
  if (!title || title.length > 100 || platform.length > 40 || summary.length > 220 || !body || body.length > 80000) return null;
  if (!categories.some((item) => item.name === category) || typeof data.published !== "boolean") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== date) return null;
  if (!Array.isArray(data.tags) || data.tags.length > 10 || data.tags.some((tag) => typeof tag !== "string" || tag.length > 24)) return null;
  const tags = [...new Set((data.tags as string[]).map((tag) => tag.trim()).filter(Boolean))];
  const attachments = parseAttachments(data.attachments);
  if (attachments === null) return null;
  return { title, category, platform, tags, summary, body, date, published: data.published, ...(attachments.length ? { attachments } : {}) };
}

function parseAttachments(value: unknown): AttachmentMeta[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 20) return null;
  const result: AttachmentMeta[] = [];
  for (const item of value) {
    const entry = typeof item === "string" ? { file: item } : item;
    if (!entry || typeof entry !== "object") return null;
    const { file, title, note } = entry as Record<string, unknown>;
    if (typeof file !== "string" || !file.trim() || file.length > 300 || file.split(/[\\/]/).includes("..")) return null;
    if (title !== undefined && (typeof title !== "string" || title.length > 80)) return null;
    if (note !== undefined && (typeof note !== "string" || note.length > 200)) return null;
    result.push({ file: file.trim(), ...(title ? { title: title.trim() } : {}), ...(note ? { note: note.trim() } : {}) });
  }
  return result;
}
