import { Check, Copy, Link2 } from "lucide-react";
import { useState } from "react";

export function CopyButton({ value, link = false }: { value?: string; link?: boolean }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(link ? window.location.href.split("#")[0] : value ?? "");
      setStatus("已复制");
    } catch {
      setStatus(link ? "请从地址栏复制" : "请选中代码复制");
    }
    window.setTimeout(() => setStatus(""), 2800);
  }
  const Icon = status === "已复制" ? Check : link ? Link2 : Copy;
  return <button type="button" className={link ? "button subtle" : "copy-code"} onClick={copy}><Icon size={15} /><span aria-live="polite">{status || (link ? "复制链接" : "复制代码")}</span></button>;
}
