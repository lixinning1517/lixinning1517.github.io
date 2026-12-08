import { cp, lstat, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import yaml from "js-yaml";
import { bundledLanguages, createHighlighter } from "shiki";

const root = fileURLToPath(new URL("./", import.meta.url));
const postsDirectory = join(root, "content", "posts");
const output = join(root, "dist");
const rendererFile = join(root, ".build", "render.mjs");
const jsx = {
  absWorkingDir: root, bundle: true, jsx: "automatic", logLevel: "warning",
  define: { "process.env.BLOG_WRITER_ORIGIN": JSON.stringify(process.env.BLOG_WRITER_ORIGIN ?? "") },
};

await build({
  ...jsx, entryPoints: ["src/render.tsx"], outfile: rendererFile,
  platform: "node", format: "esm", packages: "external",
});
const { parseMarkdown, parseNote, renderPage, toPreview, ATTACHMENT_LINE } = await import(pathToFileURL(rendererFile).href);

// ---- Attachments -----------------------------------------------------------
const WARN_BYTES = 25 * 1024 * 1024;
const MAX_BYTES = 95 * 1024 * 1024; // GitHub rejects files over 100 MB
const fileInfoCache = new Map();

async function fileInfo(key, owner) {
  if (fileInfoCache.has(key)) return fileInfoCache.get(key);
  const absolute = join(root, ...key.split("/"));
  if (relative(join(root, "assets"), absolute).startsWith("..")) throw new Error(owner + " 引用的附件不在 assets 目录内：" + key);
  const info = await stat(absolute).catch(() => null);
  if (!info?.isFile()) throw new Error(owner + " 引用的附件不存在：" + key);
  if (info.size > MAX_BYTES) throw new Error(owner + " 的附件 " + key + " 超过 95 MB，请改用 GitHub Releases 并在文中使用外链。");
  if (info.size > WARN_BYTES) console.warn("⚠ 附件较大（" + (info.size / 1048576).toFixed(1) + " MB）：" + key + "，建议压缩或改用 GitHub Releases。");
  const sha256 = createHash("sha256").update(await readFile(absolute)).digest("hex");
  const result = { size: info.size, sha256 };
  fileInfoCache.set(key, result);
  return result;
}

function localKey(reference, slug) {
  if (/^[a-z]+:/i.test(reference) || reference.startsWith("/api/")) return null;
  let path = reference.replace(/^\.\//, "");
  if (slug && !/^\/?assets\//.test(path)) path = "assets/posts/" + slug + "/" + path;
  if (!/^\/?assets\//.test(path)) return null;
  path = path.replace(/^\//, "").split(/[?#]/)[0];
  try { return decodeURIComponent(path); } catch { return path; }
}

async function collectFiles(note, owner) {
  const keys = [
    ...note.body.split("\n").map((line) => line.match(ATTACHMENT_LINE)?.[2]).filter(Boolean).map((href) => localKey(href)),
    ...(note.attachments ?? []).map((item) => localKey(item.file, note.slug)),
  ].filter(Boolean);
  if (!keys.length) return undefined;
  const files = {};
  for (const key of keys) files[key] = await fileInfo(key, owner);
  return files;
}

// ---- Syntax highlighting (build time, zero client JS) ---------------------
const highlighter = await createHighlighter({ themes: ["github-dark-default", "github-light-default"], langs: [] });

async function highlightBlocks(body) {
  const highlights = {};
  const blocks = parseMarkdown(body);
  for (const [index, block] of blocks.entries()) {
    if (block.kind !== "code") continue;
    const lang = block.language.toLowerCase();
    if (!lang || !(lang in bundledLanguages)) continue;
    if (!highlighter.getLoadedLanguages().includes(lang)) await highlighter.loadLanguage(lang);
    const html = highlighter.codeToHtml(block.text, {
      lang, themes: { dark: "github-dark-default", light: "github-light-default" }, defaultColor: false,
    });
    const inner = html.match(/<code>([\s\S]*)<\/code>/);
    if (inner) highlights[index] = inner[1];
  }
  return Object.keys(highlights).length ? highlights : undefined;
}

async function readPost(file) {
  const slug = file.name.slice(0, -3);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(file.name + " 的文件名须使用小写字母、数字及单个连字符。");
  }
  const source = (await readFile(join(postsDirectory, file.name), "utf8")).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const frontMatter = source.match(/^---[ \t]*\n([\s\S]+?)\n---[ \t]*\n([\s\S]*)$/);
  if (!frontMatter) throw new Error(file.name + " 缺少由 --- 包围的 YAML 信息。");
  const metadata = yaml.load(frontMatter[1], { filename: file.name, schema: yaml.JSON_SCHEMA });
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) throw new Error(file.name + " 的文章信息格式有误。");
  const note = parseNote({ tags: [], ...metadata, body: frontMatter[2], published: true });
  if (!note) throw new Error(file.name + " 的标题、分类、日期、标签、附件或正文有误。请参考写作模板。");
  const full = { ...note, slug, revision: 1, sample: metadata.sample === true };
  const files = await collectFiles(full, file.name);
  const highlights = await highlightBlocks(full.body);
  return { ...full, ...(files ? { files } : {}), ...(highlights ? { highlights } : {}) };
}

const postFiles = (await readdir(postsDirectory, { withFileTypes: true }))
  .filter((file) => file.isFile() && file.name.endsWith(".md"));
if (!postFiles.length) throw new Error("请在 content/posts 中保留至少一篇 Markdown 笔记。");
const posts = (await Promise.all(postFiles.map(readPost)))
  .sort((left, right) => right.date.localeCompare(left.date) || left.slug.localeCompare(right.slug));
const list = posts.filter((post) => !post.sample);
const notes = (list.length ? list : posts).map(toPreview);

// The output is always this project's own generated dist directory.
const previous = await lstat(output).catch((error) => {
  if (error.code !== "ENOENT") throw error;
});
if (previous?.isSymbolicLink()) throw new Error("请将 dist 目录换回项目内的普通目录。");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(join(root, "assets"), join(output, "assets"), { recursive: true });
await build({
  ...jsx, entryPoints: ["src/client.tsx"], outfile: join(output, "assets", "site.js"),
  platform: "browser", format: "iife", target: "es2022", minify: true,
  define: { ...jsx.define, "process.env.NODE_ENV": '"production"' },
});

async function writePage(parts, page) {
  const path = join(output, ...parts, "index.html");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, renderPage({ ...page, notes }));
}

await Promise.all([
  writePage([], { root: "./", view: "home" }),
  writePage(["archives"], { root: "../", view: "archive" }),
  writePage(["tags"], { root: "../", view: "tags" }),
  writePage(["read"], { root: "../", view: "online" }),
  ...posts.map((note) => writePage(["posts", note.slug], { root: "../../", view: "article", note })),
  writeFile(join(output, ".nojekyll"), ""),
]);
console.log("已构建 " + posts.length + " 篇文章，输出目录 dist。");
