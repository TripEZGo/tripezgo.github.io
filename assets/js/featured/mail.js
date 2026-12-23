/* 回報與寄給作者的 mailto，格式同 App 的 TemplateMail：收件人 contact@tripezgo.com、
 * 主旨「回報範本：<名稱>（<類別>）」、內文先空一段給使用者寫，再帶「請保留」與識別資訊。
 * 編碼用 encodeURIComponent（空白是 %20，不是 +），跟 Swift 的 URLComponents 一致。 */
export const supportAddress = 'contact@tripezgo.com';

export const reportCategories = ['wrong', 'closed', 'inappropriate', 'infringement', 'other'];

/* 字串取自 App 的 Scripts/i18n/maps（範本預覽搬家後在 FeaturedTrip.json）；六種語言，香港繁中 2026-12-22 加入。 */
const strings = {
  en: {
    subject: (name, category) => `Template report: ${name} (${category})`,
    keep: 'Please keep the details below so we can find the template:',
    line: (key, value) => `${key}: ${value}`,
    id: 'Template ID', language: 'Language', url: 'URL',
    categories: { wrong: 'Wrong Information', closed: 'Place Doesn’t Exist or Has Closed', inappropriate: 'Inappropriate Content', infringement: 'Infringement', other: 'Other' },
    authorSubject: 'About your TripEZGo template',
  },
  'zh-tw': {
    subject: (name, category) => `回報範本：${name}（${category}）`,
    keep: '以下資訊請保留，方便我們找到這份範本：',
    line: (key, value) => `${key}：${value}`,
    id: '範本 ID', language: '語系', url: '網址',
    categories: { wrong: '內容有誤', closed: '地點不存在或已歇業', inappropriate: '不當內容', infringement: '侵權', other: '其他' },
    authorSubject: '關於你的 TripEZGo 範本',
  },
  'zh-hk': {
    subject: (name, category) => `回報範本：${name}（${category}）`,
    keep: '以下資訊請保留，方便我們找到此範本：',
    line: (key, value) => `${key}：${value}`,
    id: '範本 ID', language: '語系', url: '網址',
    categories: { wrong: '內容有誤', closed: '地點不存在或已結業', inappropriate: '不當內容', infringement: '侵權', other: '其他' },
    authorSubject: '關於你的 TripEZGo 範本',
  },
  'zh-cn': {
    subject: (name, category) => `反馈模板：${name}（${category}）`,
    keep: '以下信息请保留，方便我们找到这份模板：',
    line: (key, value) => `${key}：${value}`,
    id: '模板 ID', language: '语言', url: '网址',
    categories: { wrong: '内容有误', closed: '地点不存在或已歇业', inappropriate: '不当内容', infringement: '侵权', other: '其他' },
    authorSubject: '关于你的 TripEZGo 模板',
  },
  ja: {
    subject: (name, category) => `テンプレートの報告：${name}（${category}）`,
    keep: 'テンプレートを特定するため、以下の情報は消さずに送ってください：',
    line: (key, value) => `${key}：${value}`,
    id: 'テンプレート ID', language: '言語', url: 'URL',
    categories: { wrong: '内容に誤りがある', closed: '場所が存在しない、または閉業している', inappropriate: '不適切な内容', infringement: '権利侵害', other: 'その他' },
    authorSubject: 'あなたの TripEZGo テンプレートについて',
  },
  ko: {
    subject: (name, category) => `템플릿 신고: ${name} (${category})`,
    keep: '템플릿을 찾을 수 있도록 아래 정보는 지우지 말고 보내 주세요:',
    line: (key, value) => `${key}: ${value}`,
    id: '템플릿 ID', language: '언어', url: 'URL',
    categories: { wrong: '내용이 틀림', closed: '장소가 없거나 폐업함', inappropriate: '부적절한 콘텐츠', infringement: '권리 침해', other: '기타' },
    authorSubject: '회원님의 TripEZGo 템플릿에 관하여',
  },
};

/* 頁面語言（BCP 47 或官網子網域代碼）→ 上面六種之一，找不到用英文。 */
export function mailLanguage(code) {
  const c = String(code || '').toLowerCase().replaceAll('_', '-');
  if (c.startsWith('zh')) return /hans|-cn|-sg/.test(c) ? 'zh-cn' : /-hk|-mo/.test(c) ? 'zh-hk' : 'zh-tw';
  if (c.startsWith('ja')) return 'ja';
  if (c.startsWith('ko')) return 'ko';
  return 'en';
}

function mailto(to, subject, body) {
  const query = [`subject=${encodeURIComponent(subject)}`];
  if (body != null) query.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${to}?${query.join('&')}`;
}

/* publisher／trip 是代稱；name 預設就是 `@<發佈者>/<旅程>`（主旨帶代稱與分類）。作者頁沒有 trip，name 只有 `@<發佈者>`。 */
export function reportMailto({ publisher, trip, category, language, pageURL }) {
  if (!reportCategories.includes(category)) throw new Error(`unknown report category: ${category}`);
  const s = strings[mailLanguage(language)];
  const name = trip ? `@${publisher}/${trip}` : `@${publisher}`;
  const body = [
    '',
    s.keep,
    s.line(s.id, name),
    s.line(s.language, language),
    ...(pageURL ? [s.line(s.url, pageURL)] : []),
  ].join('\n');
  return mailto(supportAddress, s.subject(name, s.categories[category]), body);
}

/* 作者沒有 email（或只有空白）就是 null——畫面也就沒有信封。 */
export function authorMailto(email, language) {
  const address = (email ?? '').trim();
  if (!address) return null;
  return mailto(address, strings[mailLanguage(language)].authorSubject, null);
}
