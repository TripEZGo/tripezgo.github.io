/* 書籤（使用者 2026-12-10「加上書籤定位功能在左側」；2026-12-11「書籤要分兩層」）
   第一層是分組，第二層是區塊。
   - 寬螢幕：左側固定一欄。分組名一直都在；只有目前那一組展開它的區塊，其他組收起。點分組名跳到該組第一個區塊。
   - 窄螢幕：左下一顆膠囊按鈕（顯示目前區塊），點開是全部分組與區塊（可捲動）；點背景或選一個就收起
   區塊名是短的書籤字，不是標題。 */
(() => {
  const lang = document.documentElement.lang;
  const L = lang.startsWith('ja') ? 'ja' : lang.startsWith('en') ? 'en' : lang.startsWith('ko') ? 'ko' : lang === 'zh-Hans' ? 'hans' : 'zh';
  const C = { zh: 0, en: 1, ja: 2, ko: 3, hans: 4 }[L];
  // [分組名（繁中, English, 日本語, 한국어, 简体）, [區塊 id, 繁中, English, 日本語, 한국어, 简体]…]
  const G = [
    [['亮點', 'Highlights', 'ハイライト', '하이라이트', '亮点'], [
      ['privacy', '隱私', 'Privacy', 'プライバシー', '개인정보', '隐私'],
      ['ai', 'AI', 'AI', 'AI', 'AI', 'AI'],
    ]],
    [['規劃行程', 'Planning', '旅程づくり', '일정 짜기', '规划行程'], [
      ['features', '行程', 'Schedule', '予定', '일정', '行程'],
      ['leg', '路程', 'Travel time', '移動', '이동', '路程'],
      ['map', '地圖', 'Map', '地図', '지도', '地图'],
      ['mates', '旅伴', 'Companions', '旅の仲間', '동행', '旅伴'],
      ['inspiration-sec', '靈感', 'Ideas', 'アイデア', '영감', '灵感'],
      ['more-features', '還有這些', 'More', 'ほかにも', '그 밖에도', '还有这些'],
    ]],
    [['旅途中', 'On the trip', '旅行中', '여행 중', '旅途中'], [
      ['home-sec', '主頁小工具', 'Home widgets', 'ホームウィジェット', '홈 위젯', '主页小工具'],
      ['glance', '鎖定畫面', 'Lock Screen', 'ロック画面', '잠금 화면', '锁定画面'],
      ['tools', '筆記與購物', 'Notes & shopping', 'メモと買い物', '메모와 쇼핑', '笔记与购物'],
      ['more', 'App 整合', 'Integrations', 'App 連携', '앱 연동', 'App 集成'],
    ]],
    [['最新消息', 'News', 'ニュース', '소식', '最新消息'], [
      ['featured-home', '精選旅程', 'Featured trips', 'おすすめの旅程', '추천 여행', '精选旅程'],
      ['announcements', '公告', 'Announcements', 'お知らせ', '공지', '公告'],
      ['promo', '限時活動', 'Offer', 'キャンペーン', '이벤트', '限时活动'],
      ['roadmap', '藍圖', 'Roadmap', 'ロードマップ', '로드맵', '蓝图'],
    ]],
    [['開始使用', 'Get started', 'はじめる', '시작하기', '开始使用'], [
      ['plans', '方案', 'Plans', 'プラン', '요금제', '方案'],
      ['about', '關於', 'About', '概要', '소개', '关于'],
      ['download', '下載', 'Download', 'ダウンロード', '다운로드', '下载'],
    ]],
  ];
  const TITLE = ['本頁區塊', 'On this page', 'このページ', '이 페이지', '本页区块'][C];
  const groups = G.map(([names, secs], gi) => ({
    gi, label: names[C],
    items: secs.map(([id, ...t]) => ({ id, gi, label: t[C], el: document.getElementById(id) })).filter((x) => x.el && !x.el.hidden),
  })).filter((g) => g.items.length);
  const items = groups.flatMap((g) => g.items);
  if (!items.length) return;

  const link = (x) => `<a href="#${x.id}" data-id="${x.id}">${x.label}</a>`;
  const tree = () => `<ol class="bm-groups">${groups.map((g) => `<li class="bm-g" data-g="${g.gi}">
      <a class="bm-gname" href="#${g.items[0].id}" data-id="${g.items[0].id}" data-group="1">${g.label}</a>
      <ol class="bm-items">${g.items.map((x) => `<li>${link(x)}</li>`).join('')}</ol></li>`).join('')}</ol>`;
  const rail = document.createElement('nav');
  rail.className = 'bm-rail'; rail.setAttribute('aria-label', TITLE);
  rail.innerHTML = tree();
  const wrap = document.createElement('div');
  wrap.className = 'bm-pop';
  wrap.innerHTML = `<button type="button" class="bm-btn" aria-expanded="false" aria-haspopup="true" aria-label="${TITLE}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-3.5L7 20z"/></svg><span class="bm-cur" aria-hidden="true"></span></button>
    <div class="bm-sheet" role="dialog" aria-label="${TITLE}" hidden><p class="bm-title">${TITLE}</p>${tree()}</div>`;
  document.body.append(rail, wrap);

  const btn = wrap.querySelector('.bm-btn'), sheet = wrap.querySelector('.bm-sheet'), cur = wrap.querySelector('.bm-cur');
  const open = (on) => {
    sheet.hidden = !on; btn.setAttribute('aria-expanded', String(on)); wrap.classList.toggle('is-open', on);
    if (on) sheet.querySelector('a.is-on')?.scrollIntoView({ block: 'center' });
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); open(sheet.hidden); });
  document.addEventListener('click', (e) => { if (!sheet.hidden && !e.target.closest('.bm-sheet')) open(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });

  // 點書籤：平滑捲過去（減少動態就直接跳），標題上緣讓出頂欄
  document.querySelectorAll('.bm-rail a, .bm-sheet a').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const el = document.getElementById(a.dataset.id);
    const top = el.getBoundingClientRect().top + scrollY - (document.querySelector('.site-header')?.offsetHeight || 0);
    scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#' + a.dataset.id);
    open(false);
  }));

  // 目前在哪一區：畫面上 35% 那條線落在哪個區塊；那一區所屬的分組展開
  let active = null;
  const mark = () => {
    const y = innerHeight * 0.35;
    let hit = null;
    for (const x of items) { const r = x.el.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { hit = x; break; } }
    if ((hit?.id || null) === active) return;
    active = hit?.id || null;
    document.querySelectorAll('.bm-items a').forEach((a) => {
      const on = a.dataset.id === active;
      a.classList.toggle('is-on', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('.bm-g').forEach((g) => g.classList.toggle('is-open', hit != null && +g.dataset.g === hit.gi));
    cur.textContent = hit ? hit.label : '';
    // 首屏（還沒進任何區塊）不顯示，免得擋住 hero
    document.documentElement.classList.toggle('bm-show', !!hit);
  };
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  mark();
})();
