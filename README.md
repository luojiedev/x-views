# X Views (X 浏览量)

一个轻量的 Chrome / Chromium 浏览器扩展，在 X (Twitter) 时间线、个人主页、搜索和回复列表的帖子操作栏中直接显示浏览量，无需点进帖子详情页查看。

A lightweight Manifest V3 browser extension that restores post view counts directly in X (Twitter) timeline action bars without opening each post.

## 功能特点 / Features

- **零额外请求**：仅被动读取 X 网页自身拉取的接口响应（以及页面 React Fiber / `aria-label` 兜底），不主动发起额外 API 请求，不触发限流。
- **原生外观对齐**：采用 X 原生柱状图样式与中英文数字缩写（如 `1.2万` / `66万` / `1.2K`），悬停显示完整精确数字；不撑高操作栏，不会影响 Grok 等其它按钮对齐；若 X 原生已展示浏览量则自动避免重复。
- **极简权限与隐私安全**：仅使用 `storage` 权限保存开关状态，不读取 Cookie，不连接任何第三方服务器。
- **一键开关**：点击扩展图标可随时开启或关闭显示。

## 安装方法 / Installation

1. 下载本仓库代码（点击 GitHub 页面右上角 `Code` → `Download ZIP` 并解压，或运行 `git clone`）。
2. 打开浏览器扩展管理页面：
   - Chrome：`chrome://extensions/`
   - Edge：`edge://extensions/`
   - Brave：`brave://extensions/`
3. 开启右上角的 **开发者模式（Developer mode）**。
4. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本仓库文件夹。
5. 刷新 `https://x.com` 页面即可看到每条帖子操作栏中的浏览量。

## 说明 / Notes

- 本扩展依赖 X 网页端当前的 DOM 结构与 GraphQL 响应字段（`views.count`）；如果 X 后续调整前端结构，可能需要同步更新选择器。
- 2022 年 12 月之前的历史帖子本身无公开浏览量数据，扩展会自动隐藏而不显示空占位。

## License

[MIT](./LICENSE)
