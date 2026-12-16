# X Views (X 浏览量)

一个轻量的浏览器扩展与油猴脚本，在 X (Twitter) 时间线、个人主页、搜索和回复列表的帖子操作栏中直接显示浏览量，无需点进帖子详情页查看。支持 **桌面 Chrome / Edge / Brave / Firefox** 及 **iPhone Safari**。

A lightweight Manifest V3 extension & userscript that restores post view counts directly in X (Twitter) timeline action bars without opening each post — works on desktop browsers and iOS Safari.

## 功能特点 / Features

- **桌面扩展版（零额外请求）**：通过 Manifest V3 `world: "MAIN"` 仅被动读取 X 网页自身拉取的接口响应（辅以 React Fiber / `aria-label` 兜底），不主动发起额外请求，不连接第三方服务器。
- **油猴脚本版（兼容 iPhone Safari CSP）**：由于 Safari 扩展无法绕过 `x.com` 的严格 CSP 在页面主环境拦截请求，[x-views.user.js](./x-views.user.js) 采用隔离沙箱（`@inject-into content`），仅对当前屏幕可见的公开帖子通过公开接口 `api.fxtwitter.com` 查询浏览量（不携带任何 X Cookie 或登录凭证，结果会缓存在 `sessionStorage` 中避免重复请求）。
- **原生外观对齐**：采用 X 原生柱状图样式与中英文数字缩写（如 `1.2万` / `66万` / `1.2K`），悬停显示完整精确数字；不撑高操作栏，不会影响 Grok 等其它按钮对齐；若 X 原生已展示浏览量则自动避免重复。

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

### 方式二：Firefox 浏览器扩展（Firefox 128+）

1. 下载本仓库代码（点击页面右上角 `Code` → `Download ZIP` 并解压，或运行 `git clone`）。
2. 在 Firefox 地址栏打开 `about:debugging#/runtime/this-firefox`。
3. 点击 **临时载入附加组件（Load Temporary Add-on...）**，选择解压目录中的 `manifest.json`。
4. 刷新 `https://x.com` 页面即可生效（若未生效，点击工具栏扩展图标确认已授予 `x.com` 站点访问权限）。

> 注：由于 Firefox 正式版限制未签名扩展仅支持临时加载，**重启浏览器后会被自动移除**；如需持久化使用且不想每次重新加载，建议配合 Tampermonkey / Violentmonkey 使用下方油猴脚本。

### 方式三：iPhone Safari（也支持桌面 Tampermonkey / Violentmonkey）

1. 在 iPhone App Store 安装免费开源的 **Userscripts**（或 **Stay**），打开一次 App 确认脚本目录已初始化，并在「设置 → Safari 浏览器 → 扩展」中启用并允许访问网站。
2. 在 Safari 中打开脚本直链：[x-views.user.js (Raw)](https://raw.githubusercontent.com/luojiedev/x-views/main/x-views.user.js)
   - 打开后会直接显示代码文本，属于正常现象。
   - 点 Safari 底部地址栏左侧的 **菜单/扩展图标** → 点 **Userscripts** → 点顶部的 **Tap to install** 安装（或直接下载该 `.user.js` 文件放到「文件」App 的 `我的 iPhone → Userscripts` 目录）。
3. 使用 Safari 打开 `https://x.com` 即可在每条帖子下方看到浏览量。
   - **小技巧**：在 Safari 中点击底部「分享 → 添加到主屏幕」，可像独立 App 一样从桌面启动网页版 X。

> 注：iOS 官方 X App 为封闭原生应用，无法运行浏览器扩展或脚本；该方案适用于 Safari 网页版 X。

---

## 说明 / Notes

- 本工具依赖 X 网页端当前的 DOM 结构；如果 X 后续调整前端结构，可能需要同步更新选择器。
- 2022 年 12 月之前的历史帖子无公开浏览量数据；油猴脚本版对锁推（私密账号）的帖子也无法读取公开浏览量，均会自动隐藏而不显示空占位。

## License

[MIT](./LICENSE)
