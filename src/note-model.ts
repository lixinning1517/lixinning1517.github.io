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
};

export type Note = NoteInput & { slug: string; revision: number; sample?: boolean };
export type NotePreview = Omit<Note, "body"> & { minutes: number };

export function getCategory(name: string) {
  return categories.find((category) => category.name === name) ?? categories[categories.length - 1];
}

export function displayDate(date: string) {
  return date.replaceAll("-", ".");
}

export function toPreview(note: Note): NotePreview {
  const { body, ...preview } = note;
  const characters = body.match(/[\p{Script=Han}]|\b[\w-]+\b/gu)?.length ?? 0;
  return { ...preview, minutes: Math.max(1, Math.ceil(characters / 220)) };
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
  return { title, category, platform, tags, summary, body, date, published: data.published };
}
