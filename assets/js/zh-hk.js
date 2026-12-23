/* 香港繁中頁（<html lang="zh-Hant-HK">）的用詞轉換器。規則在 zh-hk-vocab.js（tools/home-i18n-hk.py 從 tools/zh-hk-vocab.json 產生）。
 *
 * 為什麼要有它：/zh-hk/ 的靜態頁在建置時就換成香港用詞了（tools/home-i18n-hk.py），但首頁有幾支腳本
 * （assets/js/redesign/*.js、home.js、promo.js、demos/）會在頁面上重畫標題、示範、公告，它們的字串表只有
 * 台灣繁中（zh）一欄；香港頁讀的是那一欄，畫出來就是台灣用詞，會蓋掉已經換好的靜態字。
 * 這裡把「畫出來之後」的字也換成香港用詞，規則與建置時是同一份，所以結果一致。
 *
 *   tzHk.hk(text)    一段字 → 香港用詞（冪等：換過的再換一次不變）
 *   tzHk.deep(value) 字串、陣列、物件、回傳字串的函式，整個換掉（promo.js 的分享文案走這個，那些字不經過 DOM）
 *
 * 在 Node 載入時（tools/announcements.mjs、測試）只提供上面兩個函式，不碰 document。 */
(() => {
  const rules = (globalThis.tzHkRules || []).map(([pattern, replacement]) => [new RegExp(pattern, 'g'), replacement]);
  const hk = (text) => rules.reduce((t, [re, replacement]) => t.replace(re, replacement), String(text));
  const deep = (value) => {
    if (typeof value === 'string') return hk(value);
    if (typeof value === 'function') return (...args) => deep(value(...args));
    if (Array.isArray(value)) return value.map(deep);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v)]));
    return value;
  };
  globalThis.tzHk = { hk, deep };

  if (typeof document === 'undefined' || document.documentElement.lang !== 'zh-Hant-HK') return;

  const ATTRS = ['alt', 'aria-label', 'title', 'placeholder'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA']);
  const text = (node) => {
    if (SKIP.has(node.parentNode?.nodeName)) return;
    const next = hk(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;   // 沒變就不寫：寫了會再觸發自己
  };
  const attrs = (el) => {
    for (const name of ATTRS) {
      const value = el.getAttribute?.(name);
      if (value) { const next = hk(value); if (next !== value) el.setAttribute(name, next); }
    }
  };
  const walk = (root) => {
    if (root.nodeType === Node.TEXT_NODE) return text(root);
    if (root.nodeType !== Node.ELEMENT_NODE || SKIP.has(root.nodeName)) return;
    attrs(root);
    const tree = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (SKIP.has(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    for (let n = tree.nextNode(); n; n = tree.nextNode()) { if (n.nodeType === Node.TEXT_NODE) text(n); else attrs(n); }
  };
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') text(r.target);
      else if (r.type === 'attributes') attrs(r.target);
      else r.addedNodes.forEach(walk);
    }
  });
  const start = () => {
    walk(document.documentElement);
    document.title = hk(document.title);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  // 腳本放在 <head>：先盯住還在解析中的文件，解析完再把整頁掃一遍
  if (document.readyState === 'loading') {
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    document.addEventListener('DOMContentLoaded', () => { walk(document.documentElement); document.title = hk(document.title); }, { once: true });
  } else start();
})();
