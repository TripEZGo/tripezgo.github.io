/* 從其他 App 分享進靈感：兩支手機連動（使用者 2026-12-11）。
   左＝第三方 App（share-igi.html：貼文 App 的一則貼文）：手指點「分享」→ 分享選單點 TripEZGo → 等讀完 → 點「儲存」→ 已存成靈感
   右＝ TripEZGo 的靈感清單（inspiration.html?chain=1）：左邊一存好，剛存的那一則從最上面滑進來（未讀的點），停一下，從頭再來
   兩支都是真的 HTML 畫面；捲出畫面就停；減少動態：直接停在「清單最上面已經有那一則」。 */
(() => {
  const sec = document.getElementById('inspiration-sec');
  const src = sec?.querySelector('figure[data-screen="insp-src"]'), list = sec?.querySelector('figure[data-screen="insp-list"]');
  if (!src || !list) return;
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  const SL = { zh: 'zh-Hant-TW', en: 'en', ja: 'ja', ko: 'ko', hans: 'zh-Hans' }[L];
  const TAG = { zh: ['其他 App', 'TripEZGo'], en: ['Another app', 'TripEZGo'], ja: ['他の App', 'TripEZGo'], ko: ['다른 앱', 'TripEZGo'], hans: ['其他 App', 'TripEZGo'] }[L];
  const NOW = { zh: '現在', en: 'now', ja: '今', ko: '지금', hans: '现在' }[L];
  const duo = src.parentElement; duo.classList.add('mt-duo');
  const tag = (f, text, mine) => { const t = document.createElement('span'); t.className = 'mt-tag' + (mine ? ' is-me' : ''); t.textContent = text; f.append(t); };
  tag(src, TAG[0], false); tag(list, TAG[1], true);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const doc = (f) => f.querySelector('iframe')?.contentDocument;
  const CSS = `.mt-hand{position:fixed;left:0;top:0;width:44px;height:52px;pointer-events:none;z-index:99999;opacity:0;transform:translate(-15.5px,-4.5px);
    transition:opacity .2s,left .38s cubic-bezier(.3,.7,.3,1),top .38s cubic-bezier(.3,.7,.3,1);filter:drop-shadow(0 3px 6px rgba(0,0,0,.28))}
    .mt-hand.on{opacity:1}.mt-hand svg{position:absolute;inset:0;width:44px;height:52px;transform-origin:15.5px 4.5px;transition:transform .12s}
    .mt-hand.down svg{transform:scale(.88) translateY(2px)}
    .mt-ring{position:absolute;left:15.5px;top:4.5px}.mt-ring::before{content:"";position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;
    background:rgba(47,145,142,.35);border:2px solid rgba(47,145,142,.85);transform:scale(0);opacity:0}
    .mt-hand.tap .mt-ring::before{animation:mt-rip .5s ease-out}@keyframes mt-rip{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.25);opacity:0}}
    .auto-hand,.auto-badge{display:none!important}
    #list .row[data-i="0"]{display:none!important}
    #list .row[data-i="1"].in-wait{display:none}
    #list .row[data-i="1"].in-now{animation:in-row .5s cubic-bezier(.2,.8,.3,1)}
    @keyframes in-row{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:none}}`;
  const HAND = `<span class="mt-ring"></span><svg viewBox="0 0 40 48" aria-hidden="true"><path d="M15.5 4.5c-1.9 0-3.3 1.5-3.3 3.3v18.4l-2.9-2.9c-1.4-1.4-3.6-1.5-5-.2-1.4 1.3-1.5 3.5-.2 4.9l9.7 11.3c2.4 2.8 5.9 4.4 9.6 4.4h4.1c6.1 0 11.1-5 11.1-11.1V21.7c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3v-1.6c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3v-1.3c0-1.8-1.5-3.3-3.3-3.3s-3.3 1.5-3.3 3.3V7.8c0-1.8-1.5-3.3-3.3-3.3z" fill="#fff" stroke="#1f1914" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  const prep = (d) => {
    if (!d || d.getElementById('in-css')) return;
    const s = d.createElement('style'); s.id = 'in-css'; s.textContent = CSS; d.head.append(s);
    const h = d.createElement('div'); h.className = 'mt-hand'; h.innerHTML = HAND; d.documentElement.append(h);
  };
  const tap = async (d, sel) => {
    const el = d?.querySelector(sel), h = d?.querySelector('.mt-hand'); if (!el || !h) return false;
    const r = el.getBoundingClientRect();
    h.style.left = r.left + r.width / 2 + 'px'; h.style.top = r.top + r.height / 2 + 'px'; h.classList.add('on');
    await wait(420); h.classList.add('down'); h.classList.remove('tap'); void h.offsetWidth; h.classList.add('tap');
    await wait(150); h.classList.remove('down'); el.click(); await wait(200); h.classList.remove('on');
    return true;
  };
  const until = async (f, sel, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const d = doc(f); if (d?.readyState === 'complete' && d.querySelector(sel)) return d; await wait(100); } return doc(f); };
  const setSrc = (f, page, q) => { const fr = f.querySelector('iframe'); fr.src = `/screens/${page}.html?lang=${SL}&interactive=1${q ? '&' + q : ''}`; };
  let visible = false, run = 0;

  const loop = async () => {
    const id = ++run; const alive = () => id === run && visible;
    while (alive()) {
      setSrc(src, 'share-igi', ''); setSrc(list, 'inspiration', 'chain=1');
      await wait(300);
      const ds = await until(src, '[data-act="share"]'); const dl = await until(list, '#list .row[data-i="1"]');
      prep(ds); prep(dl);
      const row = dl?.querySelector('#list .row[data-i="1"]'); row?.classList.add('in-wait');
      // 剛存的那一則：清單頁算成「0 小時前」，App 在不到一分鐘時寫「現在」
      const meta = row?.querySelector('.meta');
      if (meta) meta.innerHTML = meta.innerHTML.replace(/0 ?(小時前|hours ago|時間前|시간 전)/, NOW);
      await wait(1300); if (!alive()) return;
      await tap(ds, '[data-act="share"]'); await wait(700); if (!alive()) return;
      await tap(ds, '[data-act="tripezgo"]'); await wait(1100); if (!alive()) return;
      await tap(ds, '.xfoot .primary'); await wait(700); if (!alive()) return;
      row?.classList.remove('in-wait'); row?.classList.add('in-now');
      await wait(4200);
    }
  };
  const ready = () => src.querySelector('iframe') && list.querySelector('iframe');
  const boot = () => {
    if (!ready()) return setTimeout(boot, 200);
    if (reduce.matches) { (async () => { setSrc(list, 'inspiration', 'chain=1'); const dl = await until(list, '#list .row'); prep(dl); })(); return; }
    new IntersectionObserver((es) => es.forEach((e) => {
      const was = visible; visible = e.isIntersecting;
      if (visible && !was) loop(); else if (!visible && was) run++;
    }), { threshold: 0.35 }).observe(duo);
  };
  boot();
})();
