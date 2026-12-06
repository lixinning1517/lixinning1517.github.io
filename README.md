# 解题手记 · GitHub Pages 版

这是公开博客前端，保留首页、分类、标签、搜索、归档和独立文章页。GitHub Actions 负责发布前端，公开笔记也可以由写作后台即时发布。

## 首次发布

1. 在 GitHub 新建一个公开空仓库。如果你希望像参考站一样让 `/posts/` 直接跟在域名后面，仓库名用 `你的用户名.github.io`。如果已有同名仓库，另外建一个 `solve-notes` 即可用 `https://你的用户名.github.io/solve-notes/`。
2. 在这个目录打开 PowerShell，替换下列命令中的用户名和仓库名，然后推送源码。

   ```powershell
   git init -b main
   git add .
   git commit -m "初始化解题手记"
   git remote add origin https://github.com/你的用户名/你的仓库名.git
   git push -u origin main
   ```

3. 打开仓库的 **Settings → Pages**，把 **Build and deployment → Source** 设为 **GitHub Actions**。回到 **Actions**，打开「发布到 GitHub Pages」，点击 **Run workflow** 触发首次发布。发布完成后，**Settings → Pages** 会显示地址。

[GitHub Pages 官方发布说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 在线写作

在博客顶部点「写笔记」，使用站主的 ChatGPT 账号登录，编辑 Markdown 后点「发布到公开博客」。博客会从写作后台读取已发布笔记。草稿和文章也可以在「管理笔记」里继续编辑。

## 仓库中的 Markdown 笔记

把 [写作模板](content/template.md) 复制到 `content/posts/`，例如 `content/posts/my-first-note.md`。文件名决定文章链接 `/posts/my-first-note/`。分类可用 `Web`、`Pwn`、`Reverse`、`Crypto`、`Misc`、`算法` 和 `其他`。正文可以加入标题、代码块、表格和图片。截图可放在 `assets/` 下，用 `![截图](assets/my-screenshot.png)` 引用。

也可以直接在 GitHub 网页的 `content/posts/` 里选择 **Add file → Create new file**，粘贴模板并填写正文。提交到 `main` 后，Actions 会更新网页。首篇正式笔记发布后，首页会展示正式笔记，示例仍可通过原链接打开。

博客也会继续展示仓库里的正式文章。在线笔记由写作后台存储，仓库里的 Markdown 源文件可由访客查看。

## 本地预览

使用 Node.js 22 或以上版本。在项目目录执行下列命令。

```powershell
npm.cmd ci
npm.cmd run build
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

打开 `http://127.0.0.1:4173/`。每次修改笔记后运行 `npm.cmd run build` 生成最新页面。
