# X Views (X 浏览量)

一个轻量的浏览器扩展与油猴脚本，在 X (Twitter) 时间线、个人主页、搜索和回复列表的帖子操作栏中直接显示浏览量，无需点进帖子详情页查看。支持 **桌面 Chrome/Edge/Brave** 及 **iPhone Safari**。

A lightweight Manifest V3 extension & userscript that restores post view counts directly in X (Twitter) timeline action bars without opening each post — works on desktop browsers and iOS Safari.

## 功能特点 / Features

- **零额外请求**：仅被动读取 X 网页自身拉取的接口响应（以及页面 React Fiber / `aria-label` 兜底），不主动发起额外 API 请求，不触发限流。
- **原生外观对齐**：采用 X 原生柱状图样式与中英文数字缩写（如 `1.2万` / `66万` / `1.2K`），悬停显示完整精确数字；不撑高操作栏，不会影响 Grok 等其它按钮对齐；若 X 原生已展示浏览量则自动避免重复。
- **极简权限与隐私安全**：扩展仅使用 `storage` 权限保存开关状态，油猴脚本 `@grant none`，不读取 Cookie，不连接任何第三方服务器。
- **桌面与手机均可用**：同时提供 Chrome 扩展与适配手机窄屏的单文件油猴脚本 [x-views.user.js](./x-views.user.js)。

---

## 安装方法 / Installation

### 方式一：桌面浏览器扩展（Chrome / Edge / Brave）

1. 下载本仓库代码（点击页面右上角 `Code` → `Download ZIP` 并解压，或运行 `git clone`）。
2. 打开浏览器扩展管理页面：
   - Chrome：`chrome://extensions/`
   - Edge：`edge://extensions/`
   - Brave：`brave://extensions/`
3. 开启右上角的 **开发者模式（Developer mode）**。
4. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本仓库文件夹。
5. 刷新 `https://x.com` 页面即可生效（点击扩展图标可随时开关）。

### 方式二：iPhone Safari（也支持桌面 Tampermonkey / Violentmonkey）

1. 在 iPhone App Store 安装免费开源的 **Userscripts**（或 **Stay**），并在「设置 → App → Safari 浏览器 → 扩展」中启用并允许访问 `x.com`。
2. 在 Safari 中打开或导入脚本链接：
   - 直接链接：[x-views.user.js (Raw)](https://raw.githubusercontent.com/luojiedev/x-views/main/x-views.user.js)
   - 使用 **Stay** 时点击链接通常可直接识别安装；使用 **Userscripts** 时可点 Safari 地址栏扩展图标 → `Userscripts` → 新建脚本粘贴保存，或将文件存入其指定的 iCloud 脚本目录。
3. 使用 Safari 打开 `https://x.com` 即可在每条帖子下方看到浏览量。
   - **小技巧**：在 Safari 中点击底部「分享 → 添加到主屏幕」，可像独立 App 一样从桌面启动网页版 X。

> 注：iOS 官方 X App 为封闭原生应用，无法运行浏览器扩展或脚本；该方案适用于 Safari 网页版 X。

---

## 说明 / Notes

- 本工具依赖 X 网页端当前的 DOM 结构与 GraphQL 响应字段（`views.count`）；如果 X 后续调整前端结构，可能需要同步更新选择器。
- 2022 年 12 月之前的历史帖子本身无公开浏览量数据，会自动隐藏而不显示空占位。

## License

[MIT](./LICENSE)
