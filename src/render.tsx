import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { Site, type SitePage } from "./site";
export { parseNote, toPreview, ATTACHMENT_LINE } from "./note-model";
export { parseMarkdown } from "./markdown-blocks";

// Runs before first paint so the stored theme and accent never flash. Dark + Cyan is the default.
const themeScript = "try{var t=localStorage.getItem('theme'),a=localStorage.getItem('accent');document.documentElement.dataset.theme=t==='light'?'light':'dark';document.documentElement.dataset.accent=a==='violet'?'violet':'cyan'}catch(e){document.documentElement.dataset.theme='dark';document.documentElement.dataset.accent='cyan'}";

function PageDocument({ page, content }: { page: SitePage; content: string }) {
  const title = page.note?.title ?? (page.view === "archive" ? "笔记归档" : page.view === "tags" ? "笔记标签" : page.view === "online" ? "阅读笔记" : "");
  // Encode markup-significant characters inside the inert data script.
  const data = JSON.stringify(page).replaceAll("<", "\\u003c");
  return <html lang="zh-CN" data-theme="dark" data-accent="cyan" suppressHydrationWarning>
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="color-scheme" content="dark light" />
      <meta name="theme-color" content="#06080d" />
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <meta name="description" content={page.note?.summary || "整理 CTF 刷题笔记、解题思路与复盘。"} />
      <title>{title ? title + " · 解题手记" : "解题手记"}</title>
      <link rel="icon" href={page.root + "assets/favicon.svg"} />
      <link rel="stylesheet" href={page.root + "assets/style.css"} />
      <script defer src={page.root + "assets/site.js"} />
    </head>
    <body>
      <div id="site" dangerouslySetInnerHTML={{ __html: content }} />
      <script type="application/json" id="page-data" dangerouslySetInnerHTML={{ __html: data }} />
    </body>
  </html>;
}

export function renderPage(page: SitePage) {
  return "<!doctype html>" + renderToStaticMarkup(<PageDocument page={page} content={renderToString(<Site {...page} />)} />);
}
