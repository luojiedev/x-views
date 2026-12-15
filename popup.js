const ZH = /^zh/i.test(chrome.i18n.getUILanguage());
const T = (zh, en) => (ZH ? zh : en);

document.documentElement.lang = T("zh-CN", "en");
document.getElementById("title").textContent = T("X 浏览量", "X Views");
document.getElementById("desc").textContent = T(
  "在 X 时间线帖子操作栏中直接显示推文浏览量，无需点进详情页。",
  "Show post view counts directly in the X timeline action bar."
);
document.getElementById("label").textContent = T("显示浏览量", "Show view counts");

const toggle = document.getElementById("toggle");
chrome.storage.local.get("enabled").then((s) => {
  toggle.checked = s.enabled !== false;
});
toggle.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: toggle.checked });
});
