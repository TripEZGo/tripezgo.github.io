/* 版本語言挑選，規則同 App 的 FeaturedTripsCloudRepository.languageIndex：
 * 偏好語言依序比對 liveLanguages（zh-Hant-TW 先比整串、再逐段去尾：zh-Hant、zh）；
 * 都沒有就英文（en）、再沒有就原文；原文也沒上線就第一個上線版本；一個都沒有 → null。回的是 liveLanguages 的索引。
 * （2026-12-22 加英文這一步，跟網路範本 gist 版的 defaultLocale 一致；App 端用 Bundle.preferredLocalizations，瀏覽器沒有，所以這裡逐段去尾比對。） */
const normalize = (code) => String(code).replaceAll('_', '-').toLowerCase();

/* zh 只給地區沒給字體時照 iOS 補字體：TW／HK／MO → Hant（HK／MO 保留地區），CN／SG → Hans。 */
function withScript(code) {
  const parts = normalize(code).split('-').filter(Boolean);
  if (parts[0] !== 'zh' || parts.length < 2 || parts[1] === 'hant' || parts[1] === 'hans') return parts;
  const region = parts[1];
  if (region === 'tw') return ['zh', 'hant'];
  if (region === 'hk' || region === 'mo') return ['zh', 'hant', region];
  if (region === 'cn' || region === 'sg') return ['zh', 'hans'];
  return parts;
}

export function languageIndex(liveLanguages, original, preferred) {
  const live = liveLanguages.map(normalize);
  for (const code of preferred) {
    const parts = withScript(code);
    while (parts.length) {
      const index = live.indexOf(parts.join('-'));
      if (index >= 0) return index;
      parts.pop();
    }
  }
  const english = live.indexOf('en');
  if (english >= 0) return english;
  const index = live.indexOf(normalize(original));
  if (index >= 0) return index;
  return live.length === 0 ? null : 0;
}
