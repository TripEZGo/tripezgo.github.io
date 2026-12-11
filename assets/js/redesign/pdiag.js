/* 隱私區的資料流向圖：照 App 引導頁最新的 PrivacyDiagram（App/iOS/Modules/OnboardingArt/.../Diagrams/PrivacyDiagram.swift）用 HTML＋SVG 刻
   （使用者 2026-12-11「只在你的 iPhone 與 iCloud 用 iPhone Onboarding 最新的流程動畫」）。
   - 版面：設計規格 380×420，整張等比縮放、置中。左 iPhone →（備份）→ 正中 iCloud →（同步）→ 右 iPad；iCloud 往下 →（共享）→ 旅伴三顆人頭。
   - 順序：節點一直畫著；捲進畫面後 0.8 秒 iPhone 新增一列（主色）、三條虛線畫出來、用途標籤淡入 → 再 1.2 秒資料開始流 →
     再 2.6 秒第一份抵達：iPad 也出現那一列、旅伴打勾，兩者彈一下。之後資料一直循環地流（捲出畫面就暫停）。
   - 資料：每 3.2 秒一圈，一對兩份（往 iPad、往旅伴）出發時錯開 0.07 圈，兩對錯開半圈；只在 iPhone 起點淡入、終點淡出，經過 iCloud 不跳點。
   - 減少動態：直接停在最後一格，資料不動。
   - iCloud：App 用系統符號 lock.icloud.fill（只能在 Apple 平台的 App 裡用），網頁不能照搬，這裡自己畫一朵實心雲＋鎖。
   一般 script，在 home.js 之前跑：把原本的 .flow（home.js 的 flow 示範）換成這張圖。 */
(() => {
  const old = document.querySelector('#privacy .flow[data-demo="flow"]');
  if (!old) return;
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  // App 的 Localizable.xcstrings（onboardingart.privacy.*）
  const S = {
    zh: { mates: '旅伴', backup: '備份', sync: '同步', share: '共享' },
    en: { mates: 'Companions', backup: 'Backup', sync: 'Sync', share: 'Share' },
    ja: { mates: '旅の仲間', backup: 'バックアップ', sync: '同期', share: '共有' },
    ko: { mates: '동행', backup: '백업', sync: '동기화', share: '공유' },
    hans: { mates: '旅伴', backup: '备份', sync: '同步', share: '共享' },
  }[L];

  // 畫布寬度 W 跟著版面放寬（使用者 2026-12-11「可以放寬一點」）：380 是 App 的設計規格；寬螢幕不是整張放大，
  // 而是 iPhone、iPad 往兩邊拉開、線變長（最寬 680），字與裝置維持原大小附近。高度不變。
  let W = 380;
  const H = 420, ROW = 120;
  const phoneSize = { w: 50, h: 96 }, padSize = { w: 68, h: 96 }, cloudHalf = 28, headLarge = 62;
  const line = (a, b) => ({ from: a, to: b, at: (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }), len: Math.hypot(b.x - a.x, b.y - a.y) });
  let cloud, phone, pad, mates, backup, sync, share;
  const geom = () => {
    cloud = { x: W / 2, y: ROW }; phone = { x: 26, y: ROW }; pad = { x: W - 34, y: ROW }; mates = { x: W / 2, y: 326 };
    backup = line({ x: phone.x + phoneSize.w / 2 + 4, y: ROW }, { x: cloud.x - cloudHalf - 4, y: ROW });
    sync = line({ x: cloud.x + cloudHalf + 4, y: ROW }, { x: pad.x - padSize.w / 2 - 4, y: ROW });
    share = line({ x: cloud.x, y: ROW + 66 }, { x: mates.x, y: mates.y - headLarge / 2 - 8 });
  };
  geom();
  const CYCLE = 3200, STAGGER = 0.07, FADE = 0.08;

  // 圖示：線條圖示（Lucide 樣式，ISC），和 App 的 DesignIcon 同一路
  const ICON = {
    up: '<path d="M12 13v8"/><path d="m8 17 4-4 4 4"/><path d="M20.4 15.6A5 5 0 0 0 18 6h-1.3A8 8 0 1 0 4 14.3"/>',
    sync: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    doc: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
  };
  const svgIcon = (k, size) => `<svg class="pd-ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICON[k]}</svg>`;

  // 小裝置：螢幕裡兩列舊行程，新的一列用主色（.is-new 才出現）
  const device = (cls, size, corner, island, inset, label) => {
    const w = size.w - 2 * inset - 8;
    const row = (share, extra = '') => `<div class="pd-row ${extra}"><i class="pd-bar"></i><div><i class="pd-l1" style="width:${w * share}px"></i><i class="pd-l2" style="width:${w * share * 0.6}px"></i></div></div>`;
    return `<div class="pd-node pd-dev ${cls}" style="width:${size.w}px;height:${size.h}px;border-radius:${corner}px;padding:8px ${inset}px 0">
      <i class="${island ? 'pd-island' : 'pd-cam'}"></i>${row(0.78)}${row(0.6)}${row(0.66, 'pd-new')}
      <span class="pd-label">${label}</span></div>`;
  };
  const head = (size) => `<span class="pd-head" style="width:${size}px;height:${size}px;--s:${size}px"><i></i><b></b></span>`;
  const chip = (icon, text, ln, vertical) => {
    const m = ln.at(0.5);
    const max = vertical ? 160 : ln.len - 16;
    return `<span class="pd-chip" data-max="${max}" style="left:${m.x}px;top:${m.y}px">${svgIcon(icon, 15)}<span>${text}</span></span>`;
  };
  const path = (ln) => `M${ln.from.x} ${ln.from.y}L${ln.to.x} ${ln.to.y}`;

  const box = document.createElement('div');
  box.className = 'pdiag';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', old.getAttribute('aria-label') || '');
  const canvasHTML = () => `<div class="pd-canvas" style="width:${W}px;height:${H}px">
    <svg class="pd-lines" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <defs>${[backup, sync, share].map((ln, i) => `<mask id="pdm${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path d="${path(ln)}" stroke="#fff" stroke-width="6" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" class="pd-trim"/></mask>`).join('')}</defs>
      ${[backup, sync, share].map((ln, i) => `<path d="${path(ln)}" mask="url(#pdm${i})" class="pd-link"/>`).join('')}
    </svg>
    <div class="pd-packets" aria-hidden="true">${[0, 1, 2, 3].map(() => `<span class="pd-packet">${svgIcon('doc', 12)}</span>`).join('')}</div>
    <div class="pd-chips">${chip('up', S.backup, backup)}${chip('sync', S.sync, sync)}${chip('users', S.share, share, true)}</div>
    <div class="pd-node pd-cloud" style="left:${cloud.x}px;top:${cloud.y}px">
      <svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true"><path class="pd-cloud-body" d="M50.5 42H15a13 13 0 0 1-2.4-25.8A17.5 17.5 0 0 1 46.3 13 14.5 14.5 0 0 1 50.5 42z"/>
        <rect class="pd-lock" x="25" y="22" width="14" height="11" rx="2.5"/><path class="pd-shackle" d="M27.5 22v-3.2a4.5 4.5 0 0 1 9 0V22" fill="none" stroke-width="2.6"/></svg>
      <span class="pd-label pd-label-bg">iCloud</span></div>
    <div class="pd-at" style="left:${phone.x}px;top:${phone.y}px">${device('pd-phone', phoneSize, 14, true, 7, 'iPhone')}</div>
    <div class="pd-at" style="left:${pad.x}px;top:${pad.y}px">${device('pd-pad', padSize, 11, false, 9, 'iPad')}</div>
    <div class="pd-at" style="left:${mates.x}px;top:${mates.y}px"><div class="pd-node pd-mates"><span class="pd-heads">${head(50)}${head(headLarge)}${head(50)}<span class="pd-ok">${svgIcon('check', 12)}</span></span><span class="pd-label">${S.mates}</span></div></div>
  </div>`;
  box.innerHTML = `<div class="pd-stage">${canvasHTML()}</div>`;
  old.replaceWith(box);

  let packets = [...box.querySelectorAll('.pd-packet')];
  // 線段放不下「圖示＋字」就只留字（App 的 ViewThatFits）
  const fitChips = () => box.querySelectorAll('.pd-chip').forEach((c) => {
    c.classList.remove('no-icon');
    if (c.offsetWidth > +c.dataset.max) c.classList.add('no-icon');
  });
  // 整張等比縮放、置中
  const stage = box.querySelector('.pd-stage');
  const scale = () => {
    const want = Math.round(Math.min(680, Math.max(380, stage.clientWidth / 1.1)));
    if (Math.abs(want - W) > 12) {   // 寬度級距變了：重畫畫布（狀態在 box 的 data-phase 上，不會重播）
      W = want; geom(); stage.innerHTML = canvasHTML(); packets = [...box.querySelectorAll('.pd-packet')]; fitChips();
    }
    const k = Math.min(stage.clientWidth / W, 1.2);
    stage.style.setProperty('--k', k); stage.style.setProperty('--hw', W / 2 + 'px'); stage.style.height = H * k + 'px';
  };
  new ResizeObserver(scale).observe(stage);
  scale();
  (document.fonts?.ready || Promise.resolve()).then(fitChips);
  fitChips();

  // 資料沿著 iPhone → iCloud 入口 → 分支起點 → 分支終點 等速走
  const legsTo = (branch) => [backup, line(backup.to, branch.from), branch];
  const pointOn = (u, branch) => {
    const legs = legsTo(branch); let d = u * legs.reduce((s, l) => s + l.len, 0);
    for (let i = 0; i < legs.length; i++) {
      if (d <= legs[i].len || i === legs.length - 1) return legs[i].at(legs[i].len ? Math.min(1, d / legs[i].len) : 1);
      d -= legs[i].len;
    }
    return branch.to;
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let phase = 0, flowStart = 0, raf = 0, visible = false, started = false;
  const setPhase = (p) => { phase = p; box.dataset.phase = ['shown', 'edited', 'flowing', 'delivered'][p]; };
  const draw = (now) => {
    const t = now - flowStart;
    packets.forEach((el, slot) => {
      const elapsed = t / CYCLE - Math.floor(slot / 2) * 0.5 - (slot % 2) * STAGGER;
      const u = ((Math.max(0, elapsed) % 1) + 1) % 1;
      const p = pointOn(u, slot % 2 === 0 ? sync : share);
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      el.style.opacity = elapsed < 0 ? 0 : Math.min(1, Math.min(u, 1 - u) / FADE);
    });
  };
  const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };
  const run = () => { cancelAnimationFrame(raf); if (phase >= 2 && visible && !reduce.matches) raf = requestAnimationFrame(loop); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const play = async () => {
    if (reduce.matches) { setPhase(3); packets.forEach((el) => (el.style.opacity = 0)); return; }
    setPhase(0);
    await wait(800); setPhase(1);
    await wait(1200); flowStart = performance.now(); setPhase(2); run();
    await wait(2600); setPhase(3);
    box.classList.add('is-pulse'); await wait(350); box.classList.remove('is-pulse');
  };
  new IntersectionObserver((es) => es.forEach((e) => {
    visible = e.isIntersecting;
    if (visible && !started) { started = true; play(); }
    run();
  }), { threshold: 0.4 }).observe(box);
  reduce.addEventListener?.('change', () => { if (reduce.matches) { setPhase(3); cancelAnimationFrame(raf); packets.forEach((el) => (el.style.opacity = 0)); } else run(); });
  setPhase(0);
})();
