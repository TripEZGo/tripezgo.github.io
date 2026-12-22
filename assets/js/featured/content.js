/* .tezgo 的內容（reader 解好的 tezgo.json）→ 畫面要的樣子。純函式，不碰 DOM。
 * 格式見 App 的 ShareFileDTO：events 的 when.kind 是 timed／allDay／unscheduled；
 * 路程（leg）掛在「抵達的那一站」身上（upstreamEventID＝出發的那一站），closingLeg 是這一天最後往外走的那一段。 */
const pad = (n) => String(n).padStart(2, '0');

/** 從那一天 00:00 起算的分鐘 → HH:MM（跨午夜超過 1440 的取餘數）。 */
export function clock(minute) {
  const m = ((Math.round(minute) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const text = (v) => (typeof v === 'string' ? v : '');

function legItem(leg) {
  if (!leg || !isNumber(leg.durationMinutes)) return null;
  return { type: 'leg', mode: text(leg.mode), minutes: leg.durationMinutes };
}

/** 'YYYY-MM-DDT…' → 'YYYY/MM/DD'；讀不懂回 null。 */
export function dateLabel(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text(iso));
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null;
}

export function buildTrip(content) {
  const trip = content?.trip ?? {};
  const dayCount = Number.isInteger(trip.dayCount) && trip.dayCount > 0 ? trip.dayCount : 0;
  const days = Array.from({ length: dayCount }, (_, i) => ({
    number: i + 1, place: text(trip.days?.[i]?.place?.name) || null, allDay: [], items: [], pins: [],
  }));
  const unscheduled = [];
  const events = Array.isArray(content?.events) ? content.events : [];

  const timed = [];
  for (const event of events) {
    const when = event?.when ?? {};
    if (when.kind === 'timed' && Number.isInteger(when.day) && days[when.day - 1] && isNumber(when.startMinute)) {
      timed.push(event);
    } else if (when.kind === 'allDay' && isNumber(when.fromDay)) {
      const to = isNumber(when.toDay) ? when.toDay : when.fromDay;
      for (let d = Math.max(1, when.fromDay); d <= Math.min(dayCount, to); d++) days[d - 1].allDay.push({ title: text(event.title) });
    } else if (when.kind === 'unscheduled') {
      unscheduled.push({ title: text(event.title) });
    }
  }
  timed.sort((a, b) => a.when.day - b.when.day || a.when.startMinute - b.when.startMinute);
  for (const event of timed) {
    const day = days[event.when.day - 1];
    const leg = legItem(event.leg);
    if (leg) day.items.push(leg);
    const { startMinute, endMinute } = event.when;
    const time = isNumber(endMinute) && endMinute !== startMinute
      ? `${clock(startMinute)}～${clock(endMinute)}` : clock(startMinute);
    day.items.push({ type: 'event', time, title: text(event.title) });
    const lat = event.place?.latitude; const lng = event.place?.longitude;
    if (isNumber(lat) && isNumber(lng)) {
      day.pins.push({ number: day.pins.length + 1, title: text(event.title), time, latitude: lat, longitude: lng });
    }
    const closing = legItem(event.closingLeg);
    if (closing) day.items.push(closing);
  }

  const note = content?.overviewNote;
  /* 有字的段落與圖（圖的位元組在本文的 files/<id> 條目，id 轉小寫對條目名；2026-12-23 起本文留著這些圖）。 */
  const paragraphs = (Array.isArray(note?.paragraphs) ? note.paragraphs : []).flatMap((p) => {
    if (typeof p?.image === 'string' && p.image) {
      const w = Number(p.width), h = Number(p.height);
      return [{ style: 'image', image: p.image.toLowerCase(), width: w > 0 ? w : null, height: h > 0 ? h : null }];
    }
    return typeof p?.text === 'string' && p.text.trim() !== '' ? [{ style: text(p.style) || 'body', text: p.text }] : [];
  });
  return {
    title: text(trip.name),
    dayCount,
    updated: dateLabel(content?.exportedAt),
    days,
    unscheduled,
    overview: note && (text(note.title) || paragraphs.length) ? { title: text(note.title), paragraphs } : null,
  };
}
