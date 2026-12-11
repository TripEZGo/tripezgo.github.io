/* 和旅伴一起編：照 App 引導頁的 MatesShowcase（App/iOS/Modules/OnboardingArt/.../Screens/MatesScreenMock.swift）用網站的 HTML 畫面演
   （使用者 2026-12-11「左邊成員畫面換成 onboarding 共編流程動畫」）。
   左前＝你、右後＝旅伴，同一趟旅程的第 2 天（calendar.html?day=2，兩支都是真的 HTML 畫面）：
   1. 你那支手指點下午的空檔，新的一則（下午茶）在空檔由上往下長出來
   2. 稍後旅伴那支同一個空檔跳出同一則
   3. 你那支手指點分頁列的「地圖」，換成地圖分頁（map-demo.html?focus=mates）；接著旅伴那支也點「地圖」。兩支都留著，不合併：
      你那支看到小安的位置，小安那支看到你的位置（兩人的藍點與對方的頭像圖釘互換，同一張地圖上的同兩個地點）
   4. 你那支手指點小安的頭像圖釘 → 旅伴卡（面板縮小、地圖區放大）；點卡上的步行鈕 → 步行路線從你的藍點畫到小安那裡。停一下，從頭再來
   （使用者 2026-12-11：對象改成小安；不要合併成同一個畫面，改成顯示彼此位置；縮小 bottom sheet、放大地圖區塊）
   捲出畫面就停；減少動態：不播，直接停在最後那一格（地圖、旅伴卡、路線）。
   手機由 home.js 掛（data-screen-page＝mates-me／mates-them，稿裡的 SCREEN_OF 多兩筆、不跑自動示範）；點了照樣放大自己操作。 */
(() => {
  const sec = document.getElementById('mates');
  const me = sec?.querySelector('figure[data-screen="mates-me"]'), them = sec?.querySelector('figure[data-screen="mates-them"]');
  if (!me || !them) return;
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  const SL = { zh: 'zh-Hant-TW', en: 'en', ja: 'ja', ko: 'ko', hans: 'zh-Hans' }[L];
  // App 的 Localizable.xcstrings（onboardingart.mates.you／name）；新排進去的那一則是這一天的空檔適合的下午茶
  const YOU = { zh: '你', en: 'You', ja: 'あなた', ko: '나', hans: '你' }[L];
  // 旅伴＝小安（App 引導頁 onboardingart.mates.name）。地圖畫面（map-static.js 的 MATE_NAMES）本來的第一位旅伴改名成小安
  const MATE = { zh: '小安', en: 'Amy', ja: 'あや', ko: '민지', hans: '小安' }[L];
  const MAP_MATE = { zh: '小雯', en: 'Mia', ja: '美咲', ko: '지우', hans: '小雯' }[L];   // 地圖畫面原本的旅伴名（screens/map-static.js 的 MATE_NAMES[0]；簡中照繁中跑）
  // 新排進去的那一則：第 2 天最後一則（晚餐，19:47 結束）之後真的空著的那一段（中間的空檔都有路程，不能放）；跟引導頁一樣排在最後一則後面、沒有地點
  const NEW = {
    zh: ['飯後甜點：紅葉饅頭', '20:15 – 21:15 · 60 分'], en: ['Dessert: momiji manju', '20:15 – 21:15 · 60 min'],
    ja: ['デザート：もみじ饅頭', '20:15 – 21:15 · 60 分'], ko: ['디저트: 모미지 만주', '20:15 – 21:15 · 60분'], hans: ['饭后甜点：红叶馒头', '20:15 – 21:15 · 60 分'],
  }[L];
  const HOUR0 = 110, HOUR = 66, TOP = HOUR0 + HOUR * 20.25, HGT = HOUR;   // calendar.html 的格線：00:00 在 110px、一小時 66px

  // 名牌（你／旅伴），掛在手機下面
  const tag = (f, text, mine) => { const t = document.createElement('span'); t.className = 'mt-tag' + (mine ? ' is-me' : ''); t.textContent = text; f.append(t); return t; };
  tag(me, YOU, true); tag(them, MATE, false);
  const duo = me.parentElement; duo.classList.add('mt-duo');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const doc = (f) => f.querySelector('iframe')?.contentDocument;
  let visible = false, run = 0;

  // 手勢：同 autoplay.js 的手指＋漣漪
  const HAND_CSS = `.mt-hand{position:fixed;left:0;top:0;width:44px;height:52px;pointer-events:none;z-index:99999;opacity:0;transform:translate(-15.5px,-4.5px);
    transition:opacity .2s,left .38s cubic-bezier(.3,.7,.3,1),top .38s cubic-bezier(.3,.7,.3,1);filter:drop-shadow(0 3px 6px rgba(0,0,0,.28))}
    .mt-hand.on{opacity:1}.mt-hand svg{position:absolute;inset:0;width:44px;height:52px;transform-origin:15.5px 4.5px;transition:transform .12s}
    .mt-hand.down svg{transform:scale(.88) translateY(2px)}
    .mt-ring{position:absolute;left:15.5px;top:4.5px}.mt-ring::before{content:"";position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;
    background:rgba(47,145,142,.35);border:2px solid rgba(47,145,142,.85);transform:scale(0);opacity:0}
    .mt-hand.tap .mt-ring::before{animation:mt-rip .5s ease-out}@keyframes mt-rip{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.25);opacity:0}}
    .ev.mt-new{z-index:5}.ev.mt-grow{clip-path:inset(0 0 100% 0);transition:clip-path .55s cubic-bezier(.2,.7,.3,1)}.ev.mt-grow.in{clip-path:inset(0)}
    .ev.mt-pop{opacity:0;transform:scale(.8);transition:opacity .3s ease,transform .45s cubic-bezier(.3,1.5,.5,1)}.ev.mt-pop.in{opacity:1;transform:none}
    .mt-route{position:absolute;inset:0;pointer-events:none;overflow:visible;z-index:3}
    .mt-route path{fill:none;stroke:#2f7fd8;stroke-width:6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:var(--len);stroke-dashoffset:var(--len);transition:stroke-dashoffset 1.2s ease-in-out}
    .mt-route.in path{stroke-dashoffset:0}`;
  const HAND = `<span class="mt-ring"></span><svg viewBox="0 0 40 48" aria-hidden="true"><path d="M15.5 4.5c-1.9 0-3.3 1.5-3.3 3.3v18.4l-2.9-2.9c-1.4-1.4-3.6-1.5-5-.2-1.4 1.3-1.5 3.5-.2 4.9l9.7 11.3c2.4 2.8 5.9 4.4 9.6 4.4h4.1c6.1 0 11.1-5 11.1-11.1V21.7c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3v-1.6c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3v-1.3c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3V7.8c0-1.8-1.5-3.3-3.3-3.3z" fill="#fff" stroke="#1f1914" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  const prep = (d) => {
    if (!d || d.getElementById('mt-css')) return;
    const s = d.createElement('style'); s.id = 'mt-css'; s.textContent = HAND_CSS; d.head.append(s);
    const h = d.createElement('div'); h.className = 'mt-hand'; h.innerHTML = HAND; d.documentElement.append(h);
  };
  const tapAt = async (d, el, ms = 400) => {
    const h = d.querySelector('.mt-hand'); if (!h || !el) return;
    const r = el.getBoundingClientRect();
    h.style.left = r.left + r.width / 2 + 'px'; h.style.top = r.top + r.height / 2 + 'px'; h.classList.add('on');
    await wait(420); h.classList.add('down'); h.classList.remove('tap'); void h.offsetWidth; h.classList.add('tap');
    await wait(150); h.classList.remove('down'); await wait(ms);
  };
  const handOff = (d) => d?.querySelector('.mt-hand')?.classList.remove('on');
  // 新的一則：照 calendar.html 的行程格（拿當天一則餐飲的格子來改字與時間）
  const addBlock = (d, kind) => {
    const src = d.querySelector('.ev.sw-eat'); if (!src) return null;
    const b = src.cloneNode(true);
    b.removeAttribute('data-key'); b.removeAttribute('tabindex'); b.removeAttribute('role');
    b.classList.add('mt-new', kind); b.style.top = TOP + 1.5 + 'px'; b.style.height = HGT - 3 + 'px';
    b.querySelector('.t').textContent = NEW[0]; b.querySelector('.m').textContent = NEW[1];
    src.parentElement.append(b); void b.offsetWidth; b.classList.add('in');
    return b;
  };
  const scrollTo = (d) => { const s = d.querySelector('.grid.scroll'); if (s) s.scrollTop = TOP - 330; };
  // 你的藍點 → 旅伴：沿街走的折線（先往北、再往東、再往北）
  const route = (d) => {
    const a = d.querySelector('.me'), m = d.querySelector('[data-auto="m0"]'); if (!a || !m) return;
    const host = m.offsetParent || d.body, hr = host.getBoundingClientRect();
    const p = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - hr.left, y: r.top + r.height / 2 - hr.top }; };
    const A = p(a), B = p(m), midY = A.y + (B.y - A.y) * 0.35;
    const pts = [A, { x: A.x, y: midY }, { x: B.x, y: midY }, B];
    const len = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
    const svg = d.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'mt-route');
    svg.style.setProperty('--len', len);
    svg.innerHTML = `<path d="M${pts.map((q) => `${q.x} ${q.y}`).join('L')}"/>`;
    host.append(svg); void svg.getBoundingClientRect(); svg.classList.add('in');
  };
  const frameLoaded = (f) => new Promise((res) => {
    const fr = f.querySelector('iframe'); if (!fr) return res();
    const ok = () => fr.contentDocument?.readyState === 'complete' && fr.contentDocument.querySelector('.ev, .me, .pin');
    if (ok()) return res();
    const t0 = Date.now(); const poll = () => (ok() || Date.now() - t0 > 8000 ? res() : setTimeout(poll, 100)); poll();
  });
  const setSrc = (f, page, q) => { const fr = f.querySelector('iframe'); fr.src = `/screens/${page}.html?lang=${SL}&interactive=1${q ? '&' + q : ''}`; };
  // 地圖畫面：只留一位旅伴（m0），改名；對方那支把藍點和 m0 的位置互換（看到的是「你」在哪）；面板縮小、地圖區放大
  const MAP_CSS = `[data-auto="m1"],[data-auto="m2"]{display:none!important}
    #pnl.page{top:640px!important}.pg-note{display:none!important}#d:has(#pnl.page) .fab.loc{top:572px!important}`;
  const initial = (n) => [...n][0].toUpperCase();
  const rename = (d, to) => {
    const from = MAP_MATE;
    const fix = (root) => {
      if (!root) return;
      const w = d.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        if (n.textContent.includes(from)) n.textContent = n.textContent.split(from).join(to);
        else if (n.textContent.trim() === initial(from)) n.textContent = initial(to);
      }
    };
    fix(d.querySelector('[data-auto="m0"]')); fix(d.querySelector('#card[data-kind="mate"]'));
  };
  const prepMap = (d, theirs) => {
    if (!d || d.getElementById('mt-map-css')) return;
    const st = d.createElement('style'); st.id = 'mt-map-css'; st.textContent = MAP_CSS; d.head.append(st);
    rename(d, theirs ? YOU : MATE);
    if (theirs) {   // 小安那支：自己的藍點在小安站的地方，「你」的圖釘在你站的地方
      const a = d.querySelector('.me'), m = d.querySelector('[data-auto="m0"]');
      if (a && m) for (const k of ['px']) { const t = a.dataset[k]; a.dataset[k] = m.dataset[k]; m.dataset[k] = t; }
      if (a && m) { const l = a.style.left, t = a.style.top; a.style.left = m.style.left; a.style.top = m.style.top; m.style.left = l; m.style.top = t; }
      a?.querySelector('.cone')?.remove();   // 朝向扇原本對著旅伴，互換後方向不對，拿掉
    }
  };

  const finalFrame = async () => {
    setSrc(me, 'map-demo', 'focus=mates'); setSrc(them, 'map-demo', 'focus=mates');
    await wait(300); await Promise.all([frameLoaded(me), frameLoaded(them)]);
    const d = doc(me); prep(d); prepMap(d, false); prepMap(doc(them), true);
    d.querySelector('[data-auto="m0"]')?.click(); await wait(500); rename(d, MATE); route(d);
  };

  const loop = async () => {
    const id = ++run;
    const alive = () => id === run && visible;
    while (alive()) {
      setSrc(me, 'calendar', 'day=2'); setSrc(them, 'calendar', 'day=2');
      await Promise.all([wait(300).then(() => frameLoaded(me)), wait(300).then(() => frameLoaded(them))]);
      const dm = doc(me), dt = doc(them); prep(dm); prep(dt); scrollTo(dm); scrollTo(dt);
      await wait(1400); if (!alive()) return;
      // 1. 你：點空檔 → 新的一則長出來
      const slot = dm.createElement('div'); slot.style.cssText = `position:absolute;left:120px;top:${TOP + 20}px;width:20px;height:20px`;
      dm.querySelector('.ev.sw-eat')?.parentElement.append(slot);
      await tapAt(dm, slot, 0); slot.remove(); handOff(dm);
      addBlock(dm, 'mt-grow');
      // 2. 小安那支同一個空檔跳出同一則
      await wait(700); if (!alive()) return;
      addBlock(dt, 'mt-pop');
      // 3. 你點「地圖」，接著小安也點「地圖」：兩支都換成地圖，看到彼此的位置
      await wait(2400); if (!alive()) return;
      await tapAt(dm, dm.querySelector('.tab[data-tab="3"]'), 150); handOff(dm);
      setSrc(me, 'map-demo', 'focus=mates');
      await tapAt(dt, dt.querySelector('.tab[data-tab="3"]'), 150); handOff(dt);
      setSrc(them, 'map-demo', 'focus=mates');
      await wait(250); await Promise.all([frameLoaded(me), frameLoaded(them)]); if (!alive()) return;
      const dmap = doc(me), tmap = doc(them); prep(dmap); prep(tmap); prepMap(dmap, false); prepMap(tmap, true);
      // 4. 你點小安的圖釘 → 旅伴卡 → 點步行鈕 → 路線
      await wait(1800); if (!alive()) return;
      const pin = dmap.querySelector('[data-auto="m0"]');
      await tapAt(dmap, pin, 0); handOff(dmap); pin?.click(); rename(dmap, MATE);
      await wait(1600); if (!alive()) return;
      await tapAt(dmap, dmap.querySelector('#card [data-act="walk"]'), 0); handOff(dmap);
      route(dmap);
      await wait(4500);
    }
  };

  let started = false;
  const start = async () => {
    if (reduce.matches) { if (!started) { started = true; await wait(600); await frameLoaded(me); finalFrame(); } return; }
    loop();
  };
  // 等 home.js 把兩支的 iframe 掛上
  const ready = () => me.querySelector('iframe') && them.querySelector('iframe');
  const boot = () => {
    if (!ready()) return setTimeout(boot, 200);
    // 只在「看不到 → 看得到」那一刻開播；一直看得到時，觀察器再回報也不重來
    new IntersectionObserver((es) => es.forEach((e) => {
      const was = visible; visible = e.isIntersecting;
      if (visible && !was) start(); else if (!visible && was) run++;
    }), { threshold: 0.35 }).observe(duo);
  };
  boot();
})();
