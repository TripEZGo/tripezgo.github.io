/* 版本語言挑選，規則同 App 的 FeaturedTripsCloudRepository.languageIndex：
 * 偏好語言依序比對 liveLanguages（zh-Hant-TW 先比整串、再逐段去尾：zh-Hant、zh）；
 * 都沒有就原文；原文也沒上線就第一個上線版本；一個都沒有 → null。回的是 liveLanguages 的索引。 */
const normalize = (code) => String(code).replaceAll('_', '-').toLowerCase();

export function languageIndex(liveLanguages, original, preferred) {
  const live = liveLanguages.map(normalize);
  for (const code of preferred) {
    const parts = normalize(code).split('-').filter(Boolean);
    while (parts.length) {
      const index = live.indexOf(parts.join('-'));
      if (index >= 0) return index;
      parts.pop();
    }
  }
  const index = live.indexOf(normalize(original));
  if (index >= 0) return index;
  return live.length === 0 ? null : 0;
}
