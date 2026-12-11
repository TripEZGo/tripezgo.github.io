/* 標題一行放完：放不下就照比例縮字，不換行（使用者 2026-12-10）。字級上限是 CSS 給的大小。 */
(() => {
  const els = [...document.querySelectorAll('[data-fit]')];
  const fit = () => els.forEach((el) => {
    el.style.removeProperty('font-size');
    const base = parseFloat(getComputedStyle(el).fontSize);
    const w = el.clientWidth;
    if (el.scrollWidth > w) el.style.setProperty('font-size', Math.max(14, Math.floor(base * w / el.scrollWidth * 0.94)) + 'px', 'important');
  });
  // 手機外框：機身邊框、圓角、側鍵都照手機實際寬度（--wpx）算，視窗一變就重量，外框才不會變形
  const frames = () => document.querySelectorAll('.ph.shot.phone').forEach((f) => f.style.setProperty('--wpx', f.clientWidth + 'px'));
  const all = () => { frames(); fit(); };
  all();
  (document.fonts?.ready || Promise.resolve()).then(all);
  addEventListener('resize', all);
  addEventListener('load', all);
})();
