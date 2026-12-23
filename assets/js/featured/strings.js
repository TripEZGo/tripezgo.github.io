/* 精選旅程頁的介面字（稿 z-featured-site.html 的 T 表：zh／en／ja／ko 四種）。
 * 回報的五類與「重試」同 App；其餘字串稿上說明「上線前要再確認翻譯」。
 * 標 NEW 的是稿上沒有韓文、這裡補的字（韓文的路程方式與時長），要請人確認。 */
export const LANGS = ['zh', 'zh-hk', 'zh-cn', 'en', 'ja', 'ko'];
export const LANG_TAG = { zh: 'zh-Hant-TW', 'zh-hk': 'zh-Hant-HK', 'zh-cn': 'zh-Hans', en: 'en', ja: 'ja', ko: 'ko' };
/* 介面語言 → 精選旅程版本的語言代碼（CloudKit liveLanguages 的值）。2026-12-23 起只依語系篩選：嚴格相等、不退路，台灣與香港繁中互不代替。 */
export const CONTENT_LANG = { zh: 'zh-Hant', 'zh-hk': 'zh-Hant-HK', 'zh-cn': 'zh-Hans', en: 'en', ja: 'ja', ko: 'ko' };
/* 語言選單在大字級下會折行時顯示的短名稱（精選旅程清單頁；使用者 2026-12-23 的字串表） */
export const LANG_SHORT = { zh: '繁中', 'zh-hk': '繁中（港）', 'zh-cn': '简中', en: 'EN', ja: '日本語', ko: '한국어' };
export const LANG_NAME = { zh: '繁體中文（台灣）', 'zh-hk': '繁體中文（香港）', 'zh-cn': '简体中文', en: 'English', ja: '日本語', ko: '한국어' };

/* 瀏覽器語言 → 介面語言。zh-Hans／zh-CN／zh-SG 走簡體；zh-HK／zh-MO（含 zh-Hant-HK）走香港繁中；其餘 zh 走台灣繁中；其他語言用英文。 */
/* 語言子網域 → 介面語言（使用者 2026-12-23：子網域一律用自己的語言）。主站與其他主機回 null，照選過的語言＞瀏覽器。 */
const HOST_LANG = { 'en.tripezgo.com': 'en', 'ja.tripezgo.com': 'ja', 'ko.tripezgo.com': 'ko', 'zh-tw.tripezgo.com': 'zh', 'zh-cn.tripezgo.com': 'zh-cn', 'zh-hk.tripezgo.com': 'zh-hk' };
export function hostLanguage(hostname) { return HOST_LANG[String(hostname || '').toLowerCase()] ?? null; }

/** ?lang=ja → 'ja'；不是六個介面語言之一就是 null（不合法的忽略）。首頁的「查看全部」與精選卡的連結帶這個，語言才跟著來源頁走。 */
export function queryLanguage(search) {
  try { const value = new URLSearchParams(search).get('lang'); return LANGS.includes(value) ? value : null; } catch { return null; }
}

/** 精選頁（單趟頁、作者頁、/featured/）挑介面語言的順序：語言子網域 → 合法的 ?lang= → 存過的選擇 → 瀏覽器。
 *  語言子網域永遠第一，?lang= 跟它衝突時以子網域為準。explicit：不是單純跟著瀏覽器猜的。 */
export function pickLanguage({ hostname, search, saved, browser }) {
  const host = hostLanguage(hostname);
  if (host) return { ui: host, explicit: true };
  const query = queryLanguage(search);
  if (query) return { ui: query, explicit: true };
  if (LANGS.includes(saved)) return { ui: saved, explicit: true };
  return { ui: uiLanguage(browser), explicit: false };
}

/** 使用者在頁首選了別的語言：網址上有 ?lang= 的話跟著換，重新整理才不會被舊的 ?lang= 蓋回去。 */
export function withLanguageInURL(search, ui) {
  const params = new URLSearchParams(search);
  if (!params.has('lang')) return search;
  params.set('lang', ui);
  return `?${params}`;
}

export function uiLanguage(code) {
  const c = String(code || '').toLowerCase();
  if (c.startsWith('zh')) return /hans|-cn|-sg/.test(c) ? 'zh-cn' : /-hk|-mo/.test(c) ? 'zh-hk' : 'zh';
  if (c.startsWith('ja')) return 'ja';
  if (c.startsWith('ko')) return 'ko';
  return 'en';
}

/* 描述的展開、收合：跟 App 一字不差（使用者 2026-12-23；香港站收合用「收起」）。 */
export const descStrings = {
  zh: { more: '閱讀更多', less: '收合' },
  'zh-hk': { more: '閱讀更多', less: '收起' },
  'zh-cn': { more: '阅读更多', less: '收起' },
  en: { more: 'Read more', less: 'Collapse' },
  ja: { more: '続きを読む', less: '閉じる' },
  ko: { more: '더 보기', less: '접기' },
};

/* 版權宣告：以 App main 的版權文字為準（brain 2026-12-24；Scripts/i18n/maps/FeaturedTrip.json 的 featuredtrip.copyright.*），六語逐字。
 * first／noYear 是預設句（{y} 年份、{a} 作者名；單趟頁與作者頁同一句），作者自訂版權文字時整句換掉；讀不到第一次上線年份時用 noYear（省略年份）。
 * rest 與 link 固定顯示、不可移除。sep 是句與句之間的空白（featuredtrip.copyright.notice：中日文直接相接，英韓加一個空白）。香港站用書面語。 */
export const copyrightStrings = {
  zh: { sep: '', first: '© {y} {a}。這裡的文字與照片由作者提供，著作權屬於作者或原權利人。', noYear: '© {a}。這裡的文字與照片由作者提供，著作權屬於作者或原權利人。', rest: '你可以把它建立成自己的旅程供個人使用；轉載、商業使用等其他用途，請先取得作者同意。', link: '回報侵權' },
  'zh-hk': { sep: '', first: '© {y} {a}。此處的文字與照片由作者提供，著作權屬於作者或原權利人。', noYear: '© {a}。此處的文字與照片由作者提供，著作權屬於作者或原權利人。', rest: '你可以將它建立成自己的旅程供個人使用；轉載、商業使用等其他用途，請先取得作者同意。', link: '回報侵權' },
  'zh-cn': { sep: '', first: '© {y} {a}。这里的文字与照片由作者提供，著作权属于作者或原权利人。', noYear: '© {a}。这里的文字与照片由作者提供，著作权属于作者或原权利人。', rest: '你可以把它创建成自己的旅程供个人使用；转载、商业使用等其他用途，请先征得作者同意。', link: '举报侵权' },
  en: { sep: ' ', first: '© {y} {a}. Text and photos here were provided by the author; copyright belongs to the author or the original rights holders.', noYear: '© {a}. Text and photos here were provided by the author; copyright belongs to the author or the original rights holders.', rest: 'You can create your own trip from it for personal use. For other uses, such as republishing or commercial use, ask the author first.', link: 'Report infringement' },
  ja: { sep: '', first: '© {y} {a}。ここの文章と写真は作成者が提供したもので、著作権は作成者または元の権利者に帰属します。', noYear: '© {a}。ここの文章と写真は作成者が提供したもので、著作権は作成者または元の権利者に帰属します。', rest: '自分の旅程として作成し、個人で使うことができます。転載や商用利用などそのほかの用途には、作成者の許可を得てください。', link: '権利侵害を報告' },
  ko: { sep: ' ', first: '© {y} {a}. 이 글과 사진은 작성자가 제공한 것이며, 저작권은 작성자 또는 원 권리자에게 있습니다.', noYear: '© {a}. 이 글과 사진은 작성자가 제공한 것이며, 저작권은 작성자 또는 원 권리자에게 있습니다.', rest: '이 여행을 바탕으로 내 여행을 만들어 개인용으로 사용할 수 있습니다. 재게시나 상업적 이용 등 그 밖의 용도는 먼저 작성자의 허락을 받아 주세요.', link: '권리 침해 신고' },
};

const hm = (suffixH, suffixM, sep = ' ') => (m) => {
  const h = Math.floor(m / 60); const r = m % 60;
  return h ? (r ? `${h}${sep}${suffixH}${sep}${r}${sep}${suffixM}` : `${h}${sep}${suffixH}`) : `${m}${sep}${suffixM}`;
};

/* 精選旅程首頁區與 /featured/ 的字（viewAll…next）：照 .scratch/1130-app-clip/issues/10 的六語字串表，不是自己譯的。
 * 簡體（zh-cn）：稿上沒有，從繁中轉換；用詞照 App 的 zh-Hans 譯名（Scripts/i18n/maps：回報→反馈、
 * 大眾運輸→公共交通、建立這個旅程→创建这个旅程、回報五類同 mail.js 的 zh-cn）。上線前連同韓文一起校譯。 */
export const strings = {
  /* 香港繁中（2026-12-22 加第 6 種語言）：全站香港書面語（使用者 2026-12-23 裁定，不用粵語口語），用詞照 App 的 zh-Hant-HK
   * （Scripts/i18n/maps：公共交通、駕車、結業）；草譯，上線前連同簡中、韓文一起校譯。 */
  'zh-hk': {
    langNav: '語言', cta: '在 TripEZGo 建立此旅程', qr: '用 iPhone 掃描',
    more: '更多動作', copyLink: '複製連結', report: '回報', copied: '已複製連結',
    reasons: ['內容有誤', '地點不存在或已結業', '不當內容', '侵權', '其他'],
    tabs: ['總覽', '旅程', '地圖'], days: (n) => `${n} 日`, updated: (d) => `最後更新 ${d}`,
    unsch: '待排行程', day: (n) => `第 ${n} 日`,
    modes: { walking: '步行', transit: '公共交通', driving: '駕車' },
    dur: hm('小時', '分鐘'), by: '作者：',
    loadTrip: '正在開啟此旅程⋯', loadAuthor: '正在打開作者頁⋯',
    down: '已下架', noLang: '沒有這個語言的版本', downAct: (a) => `查看${a}的其他旅程`, errT: '讀取失敗', retry: '重試',
    tripsH: '精選旅程', sep: '，', mapLabel: '地圖',
    viewAll: '查看全部', viewAllLabel: '查看全部精選旅程', search: '搜尋旅程', results: (n) => `${n} 個結果`,
    all: '全部', empty: '仍未有精選旅程', noMatch: '找不到符合的旅程', clear: '清除', prev: '上一頁', next: '下一頁',
  },
  'zh-cn': {
    langNav: '语言', cta: '在 TripEZGo 创建这个旅程', qr: '用 iPhone 扫描',
    more: '更多操作', copyLink: '复制链接', report: '反馈', copied: '已复制链接',
    reasons: ['内容有误', '地点不存在或已歇业', '不当内容', '侵权', '其他'],
    tabs: ['总览', '旅程', '地图'], days: (n) => `${n} 天`, updated: (d) => `最后更新 ${d}`,
    unsch: '待排行程', day: (n) => `第 ${n} 天`,
    modes: { walking: '步行', transit: '公共交通', driving: '开车' },
    dur: hm('小时', '分'), by: '作者：',
    loadTrip: '正在打开这趟旅程…', loadAuthor: '正在打开作者页…',
    down: '已下架', noLang: '没有这个语言的版本', downAct: (a) => `看${a}的其他旅程`, errT: '读取失败', retry: '重试',
    tripsH: '精选旅程', sep: '，', mapLabel: '地图',
    viewAll: '查看全部', viewAllLabel: '查看全部精选旅程', search: '搜索旅程', results: (n) => `${n} 个结果`,
    all: '全部', empty: '还没有精选旅程', noMatch: '找不到符合的旅程', clear: '清除', prev: '上一页', next: '下一页',
  },
  zh: {
    langNav: '語言', cta: '在 TripEZGo 建立這個旅程', qr: '用 iPhone 掃描',
    more: '更多動作', copyLink: '複製連結', report: '回報', copied: '已複製連結',
    reasons: ['內容有誤', '地點不存在或已歇業', '不當內容', '侵權', '其他'],
    tabs: ['總覽', '旅程', '地圖'], days: (n) => `${n} 天`, updated: (d) => `最後更新 ${d}`,
    unsch: '待排行程', day: (n) => `第 ${n} 天`,
    modes: { walking: '步行', transit: '大眾運輸', driving: '開車' },
    dur: hm('小時', '分'), by: '作者：',
    loadTrip: '正在打開這趟旅程⋯', loadAuthor: '正在打開作者頁⋯',
    down: '已下架', noLang: '沒有這個語言的版本', downAct: (a) => `看${a}的其他旅程`, errT: '讀取失敗', retry: '重試',
    tripsH: '精選旅程', sep: '，', mapLabel: '地圖',
    viewAll: '查看全部', viewAllLabel: '查看全部精選旅程', search: '搜尋旅程', results: (n) => `${n} 個結果`,
    all: '全部', empty: '還沒有精選旅程', noMatch: '找不到符合的旅程', clear: '清除', prev: '上一頁', next: '下一頁',
  },
  en: {
    langNav: 'Language', cta: 'Create this trip in TripEZGo', qr: 'Scan with your iPhone',
    more: 'More actions', copyLink: 'Copy link', report: 'Report', copied: 'Link copied',
    reasons: ['Wrong Information', 'Place Doesn’t Exist or Has Closed', 'Inappropriate Content', 'Infringement', 'Other'],
    tabs: ['Overview', 'Trip', 'Map'], days: (n) => `${n} ${n === 1 ? 'day' : 'days'}`, updated: (d) => `Last updated ${d}`,
    unsch: 'Unscheduled', day: (n) => `Day ${n}`,
    modes: { walking: 'Walking', transit: 'Transit', driving: 'Driving' },
    dur: (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? (r ? `${h} h ${r} m` : `${h} h`) : `${m} min`; },
    by: 'Author: ',
    loadTrip: 'Opening this trip…', loadAuthor: 'Opening this author’s page…',
    down: 'Taken down', noLang: 'Not available in this language', downAct: (a) => `See more trips by ${a}`, errT: 'Couldn’t load', retry: 'Retry',
    tripsH: 'Featured trips', sep: ', ', mapLabel: 'Map',
    viewAll: 'View all', viewAllLabel: 'View all featured trips', search: 'Search trips', results: (n) => `${n} ${n === 1 ? 'result' : 'results'}`,
    all: 'All', empty: 'No featured trips yet', noMatch: 'No matching trips', clear: 'Clear', prev: 'Previous', next: 'Next',
  },
  ja: {
    langNav: '言語', cta: 'TripEZGo でこの旅程を作成', qr: 'iPhone で読み取る',
    more: 'その他の操作', copyLink: 'リンクをコピー', report: '報告', copied: 'リンクをコピーしました',
    reasons: ['内容に誤りがある', '場所が存在しない、または閉業している', '不適切な内容', '権利侵害', 'その他'],
    tabs: ['概要', '旅程', '地図'], days: (n) => `${n} 日間`, updated: (d) => `最終更新 ${d}`,
    unsch: '未定の予定', day: (n) => `${n} 日目`,
    modes: { walking: '徒歩', transit: '公共交通', driving: '車' },
    dur: hm('時間', '分'), by: '作成者：',
    loadTrip: 'この旅程を開いています⋯', loadAuthor: '作成者のページを開いています⋯',
    down: '公開終了', noLang: 'この言語の版はありません', downAct: (a) => `${a}のほかの旅程を見る`, errT: '読み込めませんでした', retry: '再試行',
    tripsH: 'おすすめの旅程', sep: '、', mapLabel: '地図',
    viewAll: 'すべて見る', viewAllLabel: 'すべてのおすすめの旅程を見る', search: '旅程を検索', results: (n) => `${n} 件`,
    all: 'すべて', empty: 'おすすめの旅程はまだありません', noMatch: '該当する旅程はありません', clear: '消去', prev: '前へ', next: '次へ',
  },
  ko: {
    langNav: '언어', cta: 'TripEZGo에서 이 여행 만들기', qr: 'iPhone으로 스캔',
    more: '추가 동작', copyLink: '링크 복사', report: '신고', copied: '링크를 복사했습니다',
    reasons: ['내용이 틀림', '장소가 없거나 폐업함', '부적절한 콘텐츠', '권리 침해', '기타'],
    tabs: ['개요', '여행', '지도'], days: (n) => `${n}일`, updated: (d) => `마지막 업데이트 ${d}`,
    unsch: '미정 일정', day: (n) => `${n}일차`,
    /* NEW：稿上的韓文沒有這兩項 */
    modes: { walking: '도보', transit: '대중교통', driving: '차량' },
    dur: hm('시간', '분'), by: '작성자: ',
    loadTrip: '이 여행을 여는 중…', loadAuthor: '작성자 페이지를 여는 중…',
    down: '게시 중단됨', noLang: '이 언어로 된 버전이 없습니다', downAct: (a) => `${a}의 다른 여행 보기`, errT: '불러올 수 없음', retry: '다시 시도',
    tripsH: '추천 여행', sep: ', ', mapLabel: '지도',
    viewAll: '전체 보기', viewAllLabel: '추천 여행 전체 보기', search: '여행 검색', results: (n) => `결과 ${n}개`,
    all: '전체', empty: '아직 추천 여행이 없습니다', noMatch: '일치하는 여행이 없습니다', clear: '지우기', prev: '이전', next: '다음',
  },
};
