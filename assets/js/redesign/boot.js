/* 首頁 2026-12 改版（Apple 風格；設計稿 agent-notes/redesign-2026/wip-12，使用者 2026-12-11 定稿）。
   restructure.js、pdiag.js 是一般 script，解析到就跑（比 home.js 這支 module 掛手機早）；
   其餘等 load 依序跑：copy（標題）→ ob（引導頁文案）→ copyrev（文案 review）→ nav（書籤）→ banner（最上方輪播）
   → mates（旅伴共編動畫）→ insp（分享進靈感）→ homew（主頁小工具）→ fit（標題縮放）。
   各支的版本號跟這支一樣（tools/stamp-home.mjs 依 assets/js/redesign/ 的內容雜湊蓋）。 */
(() => {
  const v = new URL(document.currentScript.src).searchParams.get('v') || '';
  const q = ['copy', 'ob', 'copyrev', 'nav', 'banner', 'mates', 'insp', 'homew', 'fit'];
  const next = () => {
    const n = q.shift(); if (!n) return;
    const s = document.createElement('script'); s.src = `/assets/js/redesign/${n}.js?v=${v}`; s.onload = s.onerror = next; document.body.append(s);
  };
  if (document.readyState === 'complete') next(); else addEventListener('load', next);
})();
