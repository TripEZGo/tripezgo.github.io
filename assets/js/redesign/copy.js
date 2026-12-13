/* 12 稿 v3：區塊標題改短、一行放完（放不下就縮字，不換行）；「分享到社群」活動文案重寫。
   只在稿裡換字：比對標題的字（去掉空白），換成新的。定稿後再寫回 index.html 與 tools/home-i18n*.py。 */
(() => {
  const L = document.documentElement.lang.startsWith('ja') ? 'ja' : document.documentElement.lang.startsWith('en') ? 'en'
    : document.documentElement.lang.startsWith('ko') ? 'ko' : document.documentElement.lang === 'zh-Hans' ? 'hans' : 'zh';
  // [舊標題, 繁中, English, 日本語, 한국어, 简体]——舊標題用該語言的原字比對（每語一列）
  const T = {
    hero:   ['行程、路程、地圖，一起排好', 'Plan the whole trip, together', '旅の予定を、みんなで', '여행 일정, 함께 짜기', '行程、路程、地图，一起排好'],
    promo:  ['分享一次，Premium 送你一年', 'Share once. Premium for a year.', 'シェアで Premium 1 年分', '공유하면 Premium 1년', '分享一次，Premium 送你一年'],
    privacy:['只在你的 iPhone 與 iCloud', 'Only on your iPhone and iCloud', '旅程は端末と iCloud だけに', '내 iPhone과 iCloud에만', '只在你的 iPhone 和 iCloud'],
    ai:     ['讓 AI 幫你排行程', 'Let AI plan it with you', 'AI と旅程づくり', 'AI와 함께 일정 짜기', '让 AI 帮你排行程'],
    day:    ['今天的行程與路程', 'Today’s events and legs', '今日の予定と移動', '오늘의 일정과 이동', '今天的行程和路程'],
    leg:    ['路上要多久，自動算好', 'Travel time, worked out', '移動時間は自動で計算', '이동 시간은 자동 계산', '路上要多久，自动算好'],
    map:    ['每天的路線，畫在地圖上', 'Every day’s route, on a map', '毎日のルートを地図で', '매일의 동선을 지도에서', '每天的路线，画在地图上'],
    mates:  ['和旅伴一起編', 'Plan it with your companions', '旅の仲間と一緒に', '동행과 함께 편집', '和旅伴一起编'],
    more:   ['還有這些', 'And more', 'ほかにも', '그 밖에도', '还有这些'],
    glance: ['鎖定畫面看下一站', 'Live on the Lock Screen', 'ロック画面で次の予定を', '잠금 화면에서 다음 일정', '锁定画面看下一站'],
    tools:  ['筆記與購物清單', 'Notes and shopping lists', 'メモと買い物リスト', '메모와 쇼핑 목록', '笔记和购物清单'],
    apps:   ['與 iPhone 的 App 整合', 'Works with your iPhone apps', 'iPhone の App と連携', 'iPhone 앱과 연동', '与 iPhone 的 App 集成'],
    ann:    ['最近的公告', 'Latest news', '最近のお知らせ', '최근 공지', '最近的公告'],
    road:   ['一站一站往前走', 'One stop at a time', '一駅ずつ、先へ', '한 정거장씩 앞으로', '一站一站往前走'],
    plans:  ['免費開始，需要再升級', 'Start free. Upgrade later.', '無料ではじめよう', '무료로 시작하세요', '免费开始，需要再升级'],
    about:  ['誰做的，為什麼做', 'Who makes it, and why', '誰が、なぜ作ったか', '누가, 왜 만들었나', '谁做的，为什么做'],
  };
  const COL = { zh: 0, en: 1, ja: 2, ko: 3, hans: 4 }[L];
  const set = (el, key) => { if (el) { el.textContent = T[key][COL]; el.dataset.fit = '1'; } };
  const sec = (sel) => document.querySelector(sel);
  set(sec('.hero h1'), 'hero');
  set(sec('#promo h2'), 'promo');
  set(sec('#privacy h2'), 'privacy');
  set(sec('#ai h2'), 'ai');
  const bands = [...document.querySelectorAll('main > section.feature-band')];
  ['day', 'leg', 'map', 'stores', 'mates'].forEach((k, i) => { const h = bands[i]?.querySelector('h2, h3'); if (h && !h.dataset.keep && T[k]) set(h, k); });   // stores（內建超商藥妝店圖資）的字只在首頁母版與 home-i18n 表裡，這裡沒有對照
  set(sec('#more-features h2'), 'more');
  set(sec('#glance h3, #glance h2'), 'glance');
  set(sec('#tools h2'), 'tools');
  set(sec('#more h2'), 'apps');
  set(sec('#announcements h2'), 'ann');
  set(sec('#roadmap h2'), 'road');
  set(sec('#plans h2'), 'plans');
  set(sec('#about h2'), 'about');

  // 活動文案（分享到社群）：副標＋權益一行＋步驟標題與提示
  const P = {
    zh: { lede: '在社群發一篇 TripEZGo 的介紹，就能免費兌換一年 Premium。', perks: '無廣告・旅程與旅伴不限・即時動態・行事曆整合',
      s: ['挑一段文案', '貼到社群', '到 App Store 兌換', '回 App 啟用'], h2: '貼文設為公開，保留 tripezgo.com 就好。', h3: '分享完就能按。' },
    en: { lede: 'Post about TripEZGo on social media and get a year of Premium free.', perks: 'No ads · Unlimited trips and companions · Live Activity · Calendar sync',
      s: ['Pick a caption', 'Post it', 'Redeem on the App Store', 'Turn it on in the app'], h2: 'Make the post public and keep tripezgo.com in it.', h3: 'Available once you have shared.' },
    ja: { lede: 'SNS で TripEZGo を紹介すると、Premium 1 年分を無料で引き換えられます。', perks: '広告なし・旅程と仲間は無制限・ライブアクティビティ・カレンダー連携',
      s: ['紹介文を選ぶ', 'SNS に投稿', 'App Store で引き換え', 'App で有効にする'], h2: '投稿は公開にして、tripezgo.com を残してください。', h3: 'シェアのあとで押せます。' },
    ko: { lede: 'SNS에 TripEZGo를 소개하면 Premium 1년을 무료로 받을 수 있어요.', perks: '광고 없음 · 여행과 동행 무제한 · 실시간 현황 · 캘린더 연동',
      s: ['소개 글 고르기', 'SNS에 올리기', 'App Store에서 받기', '앱에서 활성화'], h2: '게시물은 공개로, tripezgo.com은 남겨 주세요.', h3: '공유한 뒤 누를 수 있어요.' },
    hans: { lede: '在社交媒体发一篇 TripEZGo 的介绍，就能免费兑换一年 Premium。', perks: '无广告・旅程与旅伴不限・实时动态・日历集成',
      s: ['挑一段文案', '发到社交媒体', '到 App Store 兑换', '回 App 启用'], h2: '帖子设为公开，保留 tripezgo.com 就好。', h3: '分享完就能点。' },
  }[L];
  const promo = sec('#promo');
  if (promo) {
    const lede = promo.querySelector('.lede'); if (lede) lede.textContent = P.lede;
    if (lede && !promo.querySelector('.perks')) { const p = document.createElement('p'); p.className = 'perks'; p.textContent = P.perks; lede.after(p); }
    promo.querySelectorAll('.step > h3').forEach((h, i) => { if (P.s[i]) h.textContent = P.s[i]; });
    const st = promo.querySelectorAll('.step');
    const h2 = st[1]?.querySelector('.step-body > p'); if (h2) h2.textContent = P.h2;
    const h3 = promo.querySelector('.redeem-hint'); if (h3) h3.textContent = P.h3;
  }

  // 「展開介紹」改名「細節」（使用者 2026-12-10）
  const MORE = { '展開介紹': '細節', 'Read more': 'Details', 'くわしく見る': '詳細', '자세히 보기': '자세히', '展开介绍': '细节' };
  document.querySelectorAll('details.more > summary').forEach((s) => { const t = s.textContent.trim(); if (MORE[t]) s.textContent = MORE[t]; });

  // 方案區的說明（使用者 2026-12-11「免費版與 Premium 有 6 項差異 這文案換一個更好的」）：講清楚免費版能做什麼、Premium 多什麼
  const PLAN = ['排行程、地圖、旅伴共編都免費。Premium 拿掉數量限制與廣告，再加上即時動態與行事曆整合。',
    'Planning, maps and shared trips are free. Premium lifts the limits, removes ads, and adds Live Activity and calendar integration.',
    '予定づくり、地図、共同編集は無料。Premium なら上限と広告がなくなり、ライブアクティビティとカレンダー連携も使えます。',
    '일정, 지도, 공동 편집은 무료입니다. Premium은 개수 제한과 광고를 없애고 라이브 액티비티와 캘린더 연동을 더합니다.',
    '排行程、地图、旅伴共编都免费。Premium 去掉数量限制和广告，再加上实时活动与日历集成。'][COL];
  const planLede = document.querySelector('#plans .lede'); if (planLede) planLede.textContent = PLAN;
})();
