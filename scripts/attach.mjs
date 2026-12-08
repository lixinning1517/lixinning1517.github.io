#!/usr/bin/env node
// Copy attachments into assets/posts/<slug>/files/ and print Markdown you can paste.
// Usage: npm run attach -- <slug> <file-or-folder> [more files...] [--list]
//   --list   print a front matter `attachments:` block instead of inline 📎 links
import { copyFile, mkdir, readdir, stat, open } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const asList = args.includes("--list");
const [slug, ...inputs] = args.filter((arg) => arg !== "--list");

if (!slug || !inputs.length) {
  console.error("用法：npm run attach -- <文章 slug> <文件或文件夹> [...更多文件] [--list]");
  console.error("例如：npm run attach -- ctfshow-pwn-036 D:\\ctf\\pwn036\\exp.py D:\\ctf\\pwn036\\pwn.zip");
  process.exit(1);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error("slug 只能包含小写字母、数字和单个连字符，例如 ctfshow-pwn-036。");
  process.exit(1);
}

const target = join(root, "assets", "posts", slug, "files");
await mkdir(target, { recursive: true });

async function expand(path) {
  const info = await stat(path);
  if (!info.isDirectory()) return [path];
  const entries = await readdir(path, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => join(path, entry.name));
}

async function isElf(path) {
  const handle = await open(path, "r");
  try {
    const { buffer } = await handle.read(Buffer.alloc(4), 0, 4, 0);
    return buffer.toString("latin1") === "\x7fELF";
  } finally {
    await handle.close();
  }
}

const safeName = (name) => name.normalize("NFC").replace(/\s+/g, "-").replace(/[^\p{Letter}\p{Number}_.+-]/gu, "_");
const lines = [];
for (const input of inputs) {
  for (const file of await expand(resolve(input))) {
    const name = safeName(basename(file));
    const size = (await stat(file)).size;
    if (size > 95 * 1024 * 1024) {
      console.error("✗ " + name + " 超过 95 MB，GitHub 无法存放，请上传到 GitHub Releases 后在文中使用外链。");
      continue;
    }
    await copyFile(file, join(target, name));
    const hints = [];
    if (size > 25 * 1024 * 1024) hints.push("文件较大，建议压缩");
    if (!name.includes(".") && await isElf(file)) hints.push("ELF 无扩展名，建议打包为 zip 再上传，避免浏览器拦截");
    console.log("✓ " + name + " (" + (size / 1024).toFixed(1) + " KB)" + (hints.length ? "  ⚠ " + hints.join("；") : ""));
    lines.push(asList
      ? "  - file: \"files/" + name + "\"\n    title: \"" + name + "\""
      : "[📎 " + name + "](/assets/posts/" + slug + "/files/" + encodeURI(name) + ")");
  }
}

if (lines.length) {
  console.log("\n复制下面的内容到 content/posts/" + slug + ".md：\n");
  console.log(asList ? "attachments:\n" + lines.join("\n") : lines.join("\n\n"));
}
