import { Binary, Check, Download, ExternalLink, Eye, EyeOff, File, FileArchive, FileCode, FileImage, FileText, Hash, LoaderCircle, Network } from "lucide-react";
import { useState } from "react";
import type { FileInfo } from "./note-model";
import type { ResolvedAttachment } from "./online-notes";

const groups: { tone: string; label: string; icon: typeof File; exts: string[] }[] = [
  { tone: "archive", label: "ARCHIVE", icon: FileArchive, exts: ["zip", "7z", "rar", "tar", "gz", "tgz", "xz", "bz2"] },
  { tone: "code", label: "CODE", icon: FileCode, exts: ["py", "c", "cc", "cpp", "h", "hpp", "js", "ts", "sh", "rs", "go", "java", "php", "rb", "asm", "s", "sage", "json", "yml", "yaml"] },
  { tone: "binary", label: "BINARY", icon: Binary, exts: ["", "elf", "bin", "exe", "dll", "so", "out", "o", "apk", "dex", "wasm", "pyc"] },
  { tone: "net", label: "PCAP", icon: Network, exts: ["pcap", "pcapng", "cap"] },
  { tone: "image", label: "IMAGE", icon: FileImage, exts: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"] },
  { tone: "doc", label: "DOC", icon: FileText, exts: ["pdf", "txt", "md", "log", "doc", "docx", "csv", "conf", "ini"] },
];
const previewable = new Set(["py", "c", "cc", "cpp", "h", "hpp", "js", "ts", "sh", "rs", "go", "java", "php", "rb", "asm", "s", "sage", "json", "yml", "yaml", "txt", "md", "log", "csv", "conf", "ini"]);
const PREVIEW_LIMIT = 256 * 1024;

export function fileExtension(name: string) {
  const base = name.split(/[?#]/)[0].split("/").pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

function lastSegment(url: string) {
  const raw = (url.split(/[?#]/)[0].split("/").pop() ?? "").trim();
  try { return decodeURIComponent(raw); } catch { return raw; }
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return value.toFixed(value >= 100 ? 0 : 1) + " " + units[unit];
}

type Props = {
  resolved: ResolvedAttachment;
  label: string;
  title?: string;
  note?: string;
  info?: FileInfo;
};

export function AttachmentCard({ resolved, label, title, note, info }: Props) {
  const urlSegment = lastSegment(resolved.url);
  const isUuidSegment = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(urlSegment);
  const fileName = (isUuidSegment && label ? label : urlSegment) || label;
  const ext = fileExtension(fileName) || fileExtension(label);
  const group = resolved.external && !ext ? undefined : groups.find((item) => item.exts.includes(ext));
  const Icon = group?.icon ?? File;
  const name = label || fileName;
  const [preview, setPreview] = useState<{ status: "idle" | "loading" | "error" } | { status: "ready"; text: string; truncated: boolean }>({ status: "idle" });
  const [copied, setCopied] = useState(false);
  const canPreview = !resolved.external && previewable.has(ext) && (!info || info.size <= PREVIEW_LIMIT * 4);

  async function togglePreview() {
    if (preview.status === "ready" || preview.status === "loading") { setPreview({ status: "idle" }); return; }
    setPreview({ status: "loading" });
    try {
      const response = await fetch(resolved.url, { credentials: "omit" });
      if (!response.ok) throw new Error(String(response.status));
      const text = await response.text();
      setPreview({ status: "ready", text: text.slice(0, PREVIEW_LIMIT), truncated: text.length > PREVIEW_LIMIT });
    } catch {
      setPreview({ status: "error" });
    }
  }

  async function copyHash() {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(info.sha256);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  }

  return <div className={"attachment-card tone-file-" + (group?.tone ?? "other")}>
    <div className="attachment-main">
      <span className="attachment-icon" aria-hidden="true"><Icon size={22} /><small>{ext ? ext.toUpperCase().slice(0, 5) : resolved.external ? "LINK" : "FILE"}</small></span>
      <div className="attachment-text">
        <strong title={fileName}>{name}</strong>
        <span className="attachment-meta">
          {title && <span>{title}</span>}
          {info && <span>{formatSize(info.size)}</span>}
          {resolved.external && <span>外部链接</span>}
          {info && <button type="button" className="attachment-hash" onClick={copyHash} title={"SHA-256: " + info.sha256}>
            {copied ? <Check size={12} /> : <Hash size={12} />}<code>{copied ? "已复制 SHA-256" : "sha256 " + info.sha256.slice(0, 10) + "…"}</code>
          </button>}
        </span>
        {note && <span className="attachment-note">{note}</span>}
      </div>
      <div className="attachment-actions">
        {canPreview && <button type="button" className="attachment-btn ghost" onClick={togglePreview} aria-expanded={preview.status === "ready"}>
          {preview.status === "loading" ? <LoaderCircle size={15} className="spin" /> : preview.status === "ready" ? <EyeOff size={15} /> : <Eye size={15} />}
          <span>{preview.status === "ready" ? "收起" : "预览"}</span>
        </button>}
        {resolved.external
          ? <a className="attachment-btn" href={resolved.url} target="_blank" rel="noreferrer"><ExternalLink size={15} /><span>打开</span></a>
          : <a className="attachment-btn" href={resolved.url} download={fileName}><Download size={15} /><span>下载</span></a>}
      </div>
    </div>
    {preview.status === "error" && <p className="attachment-error">预览加载失败，请直接下载。</p>}
    {preview.status === "ready" && <pre className="attachment-preview"><code>{preview.text}{preview.truncated ? "\n\n… 文件较大，仅显示前 256 KB" : ""}</code></pre>}
  </div>;
}
