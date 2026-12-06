import { cp, lstat, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import yaml from "js-yaml";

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
const { parseNote, renderPage, toPreview } = await import(pathToFileURL(rendererFile).href);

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
  if (!note) throw new Error(file.name + " 的标题、分类、日期、标签或正文有误。请参考写作模板。");
  return { ...note, slug, revision: 1, sample: metadata.sample === true };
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
