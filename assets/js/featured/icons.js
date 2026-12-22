/* 頁面用的幾個線條圖示（24 格、描邊）。只畫要用的，路徑是自己畫的簡單形狀。 */
const PATHS = {
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  ext: '<path d="M9 5h10v10M19 5 6 18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  hotel: '<path d="M4 20V6M4 14h16v6M20 14v-2a3 3 0 0 0-3-3h-6v5"/><circle cx="7.5" cy="10.5" r="1.5"/>',
  walking: '<circle cx="13" cy="4.5" r="1.8"/><path d="m9 21 2.5-6-2-3 1.5-4.5 3.5 2 2.5.5M11.5 15l3.5 1.5V21"/>',
  transit: '<rect x="5" y="3.5" width="14" height="13" rx="3"/><path d="M5 11h14M8.5 20l1.5-3.5M15.5 20 14 16.5"/><circle cx="9" cy="14" r=".8"/><circle cx="15" cy="14" r=".8"/>',
  driving: '<path d="M4 15v-3l2-5h12l2 5v3zM4 15v3M20 15v3M4 12h16"/><circle cx="8" cy="13.5" r=".8"/><circle cx="16" cy="13.5" r=".8"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4"/>',
  warn: '<path d="M12 3.5 21.5 20h-19zM12 10v4.5M12 17.2v.1"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
};

export function icon(name, className = '') {
  return `<svg aria-hidden="true" class="fx-i ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[name] ?? ''}</svg>`;
}
