/* 精選旅程的匿名讀取（ADR-0102 補記「規則」），行為對應 App 的 FeaturedTripsCloudRepository。
 *
 * fetch FeaturedTrip（trip-<發佈者>-<旅程>）→ 下架或查不到＝已下架 → 在 liveLanguages 找看的人的語言代碼（嚴格相等，
 * 沒有就是「沒有這個語言的版本」，不退到別的語言）→ fetch 那一個版本 → 解 body（zip → tezgo.json）→ 附件只對應 attachmentIDs。
 * liveRevisions 是唯一的上線判準：status 不讀，不被它指到的版本（待審的）永遠不會被 fetch。
 *
 * 讀取來源（source）由外面注入，所以測試用替身、頁面用 cloudkit.js：
 *   fetchRecord(recordName, keys) → { recordName, fields } | null（unknownItem）；其他錯誤丟出
 *   queryByReference(recordType, field, targetRecordName, keys) → record[]
 *   download(assetValue) → Uint8Array
 * 欄位值是 CloudKit JS 的 value：字串、數字、{ recordName }（參照）、{ downloadURL }（asset）、或它們的陣列。
 * 讀不到（網路類、CloudKit 回的錯誤）要帶 error.offline === true；其他錯誤一律當作「讀不懂」。
 *
 * 結果四態：
 *   上線 { state: 'live', ... }
 *   已下架（含代稱不存在、沒有上線版本、讀不懂）{ state: 'takenDown', author }
 *   沒有這個語言的版本 { state: 'unavailableInLanguage', author }
 *   讀取失敗（畫面給重試）{ state: 'failed' }
 * 讀不懂（缺欄位、liveRevisions 與 liveLanguages 長度不符、本文解不開）跟 App 一樣顯示成已下架
 * （ADR-0102 補記，主 session 2026-12-22 裁定）。 */
import { zipEntries, zipFile } from './zip.js';

const SUPPORTED_FORMAT_VERSION = 1;
const tripKeys = ['publisher', 'handle', 'originalLanguage', 'liveRevisions', 'liveLanguages', 'isTakenDown'];
const summaryKeys = [...tripKeys, 'cover', 'liveTitles', 'dayCount', 'countryCodes'];
/* 單趟（旅程頁）：多要封面——CloudKit 只回 desiredKeys 列的欄位，沒列就沒有封面。 */
const tripPageKeys = [...tripKeys, 'cover', 'countryCodes'];

class Unreadable extends Error {}

export const recordName = {
  publisher: (handle) => `publisher-${handle}`,
  trip: (publisher, trip) => `trip-${publisher}-${trip}`,
  attachment: (revision, attachmentID) => `att-${revision}-${String(attachmentID).toLowerCase()}`,
};

const isString = (v) => typeof v === 'string';
const stringList = (v) => (Array.isArray(v) && v.every(isString) ? v : null);

/* 清單依 index 對齊：語言清單與內容清單長度不符就整組當作沒有；語言嚴格相等，沒有就是 null（不退路）。 */
function pickByLanguage(languages, values, language) {
  const l = stringList(languages); const v = stringList(values);
  if (!l || !v || l.length !== v.length) return null;
  const index = l.indexOf(language);
  return index < 0 ? null : v[index].trim() || null;
}
const unit = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
const utcYear = (ms) => (typeof ms === 'number' ? new Date(ms).getUTCFullYear() : null);

function parsePublisher(record, language = null) {
  const f = record.fields ?? {};
  if (!isString(f.handle) || !isString(f.name) || !isString(f.languageCode)) throw new Unreadable('publisher');
  let links = [];
  try {
    const parsed = JSON.parse(f.links ?? '[]');
    // 壞了就當沒有，不拖垮整個作者；只收 http(s)，別讓 javascript: 之類的網址進頁面。
    if (Array.isArray(parsed)) {
      links = parsed.flatMap((l) => {
        if (!l || !isString(l.title) || !isString(l.url)) return [];
        try {
          const url = new URL(l.url);
          return url.protocol === 'https:' || url.protocol === 'http:' ? [{ title: l.title, url: url.href }] : [];
        } catch { return []; }
      });
    }
  } catch { links = []; }
  // 作者描述：新欄位 bioLanguages／bios 依語言挑；新欄位完全沒有（舊資料）才沿用單一 bio。
  const hasBios = f.bioLanguages !== undefined || f.bios !== undefined;
  return {
    id: record.recordName,
    handle: f.handle,
    name: f.name,
    bio: hasBios ? (language ? pickByLanguage(f.bioLanguages, f.bios, language) ?? '' : '') : (isString(f.bio) ? f.bio : ''),
    copyright: language ? pickByLanguage(f.copyrightLanguages, f.copyrights, language) ?? '' : '',
    coverFocus: { x: unit(f.coverFocusX), y: unit(f.coverFocusY) },
    links,
    email: isString(f.email) ? f.email : null,
    languageCode: f.languageCode,
    avatarURL: f.avatar?.downloadURL ?? null,
    coverURL: f.cover?.downloadURL ?? null,
  };
}

function parseTrip(record) {
  const f = record.fields ?? {};
  if (!f.publisher?.recordName || !isString(f.handle) || !isString(f.originalLanguage) || typeof f.isTakenDown !== 'number') {
    throw new Unreadable('trip');
  }
  // 沒有上線版本時 CloudKit 可能直接不回這兩個欄位，視為空。
  const revisions = f.liveRevisions ?? [];
  const languages = f.liveLanguages ?? [];
  if (!Array.isArray(revisions) || !stringList(languages) || revisions.length !== languages.length
      || !revisions.every((r) => isString(r?.recordName))) throw new Unreadable('trip');
  const titles = stringList(f.liveTitles);
  return {
    recordName: record.recordName,
    publisherRecordName: f.publisher.recordName,
    handle: f.handle,
    originalLanguage: f.originalLanguage,
    liveRevisionNames: revisions.map((r) => r.recordName),
    liveLanguages: languages,
    isTakenDown: f.isTakenDown !== 0,
    coverURL: f.cover?.downloadURL ?? null,
    // 只有作者頁用；欄位缺或長度不符時是 null（單趟讀取不需要它們）。
    liveTitles: titles && titles.length === languages.length ? titles : null,
    dayCount: typeof f.dayCount === 'number' ? f.dayCount : null,
    countryCodes: stringList(f.countryCodes) ?? [],
    createdYear: utcYear(record.createdAt),
    createdAt: typeof record.createdAt === 'number' ? record.createdAt : null,
  };
}

export function createFeaturedReader({ source }) {
  const fetchRecord = async (name, keys) => (await source.fetchRecord(name, keys)) ?? null;

  /* 已下架畫面上的作者頁入口：讀不到就沒有，不影響已下架這個結果。 */
  async function bestEffortAuthor(publisherRecordName) {
    try {
      const record = await fetchRecord(publisherRecordName, null);
      return record ? parsePublisher(record) : null;
    } catch { return null; }
  }

  async function decodeBody(record, revisionName) {
    const f = record.fields ?? {};
    if (!f.body?.downloadURL) throw new Unreadable('body');
    const zip = await source.download(f.body);
    let json;
    try {
      const entry = await zipFile(zip, 'tezgo.json');
      if (!entry) throw new Unreadable('tezgo.json');
      json = JSON.parse(new TextDecoder().decode(entry));
    } catch (e) { throw e instanceof Unreadable ? e : new Unreadable('body'); }
    if (!json || typeof json !== 'object' || !Number.isInteger(json.formatVersion)
        || json.formatVersion > SUPPORTED_FORMAT_VERSION || json.formatVersion < 1) throw new Unreadable('formatVersion');
    // 附件只對應 attachmentIDs：本文 files 與參照都以它為準（id 大小寫不分）。
    const ids = (stringList(f.attachmentIDs) ?? []).map((id) => id.toLowerCase());
    const files = (Array.isArray(json.files) ? json.files : []).filter((file) => ids.includes(String(file.id).toLowerCase()));
    // 不是附件的 files/ 條目＝筆記、描述、購物照片裡的圖（ADR-0102 12-23 補記），帶出來給頁面畫。
    const listed = new Set((Array.isArray(json.files) ? json.files : []).map((file) => String(file.id).toLowerCase()));
    const images = {};
    for (const name of zipEntries(zip).keys()) {
      const m = /^files\/(.+)$/.exec(name);
      if (!m || listed.has(m[1].toLowerCase())) continue;
      const bytes = await zipFile(zip, name);
      if (bytes) images[m[1].toLowerCase()] = bytes;
    }
    return { content: { ...json, files }, images, attachments: ids.map((attachmentID) => ({ revisionID: revisionName, attachmentID })) };
  }

  // language：看的人的語言代碼（CONTENT_LANG 的值）。2026-12-23 起只依語系：嚴格相等、不退路。
  async function loadTrip(publisherHandle, tripHandle, language) {
    const tripRecord = await fetchRecord(recordName.trip(publisherHandle, tripHandle), tripPageKeys);
    if (!tripRecord) return { state: 'takenDown', author: await bestEffortAuthor(recordName.publisher(publisherHandle)) };
    const trip = parseTrip(tripRecord);
    if (trip.isTakenDown) return { state: 'takenDown', author: await bestEffortAuthor(trip.publisherRecordName) };
    // 沒有任何上線版本（例如只有待審的）：讀不到它，跟下架同一個結果。
    if (trip.liveLanguages.length === 0) return { state: 'takenDown', author: await bestEffortAuthor(trip.publisherRecordName) };
    const index = trip.liveLanguages.indexOf(language);
    // 有上線版本，但沒有看的人的語言：不拿別的語言補，顯示「沒有這個語言的版本」＋作者頁入口（使用者 2026-12-23）。
    if (index < 0) return { state: 'unavailableInLanguage', author: await bestEffortAuthor(trip.publisherRecordName) };

    const publisherRecord = await fetchRecord(trip.publisherRecordName, null);
    if (!publisherRecord) return { state: 'takenDown', author: null };
    const author = parsePublisher(publisherRecord, language);

    const revisionName = trip.liveRevisionNames[index];
    const revisionRecord = await fetchRecord(revisionName, ['languageCode', 'body', 'attachmentIDs', 'description']);
    if (!revisionRecord) throw new Unreadable('revision');
    const { content, images, attachments } = await decodeBody(revisionRecord, revisionName);
    return {
      state: 'live', publisherHandle, tripHandle, languageCode: trip.liveLanguages[index],
      content, images, author, attachments, coverURL: trip.coverURL, countryCodes: trip.countryCodes,
      description: isString(revisionRecord.fields?.description) ? revisionRecord.fields.description.trim() : '',
      copyrightYear: trip.createdYear,
    };
  }

  // language：看的人的語言代碼（CONTENT_LANG 的值）。只列 liveLanguages 裡有這個代碼的旅程，標題用那個版本的。
  async function loadPublisherPage(handle, language) {
    const record = await fetchRecord(recordName.publisher(handle), null);
    if (!record) return { state: 'notFound' };
    const author = parsePublisher(record, language);
    const records = await source.queryByReference('FeaturedTrip', 'publisher', recordName.publisher(handle), summaryKeys);
    // 一筆壞掉的不拖垮整頁。isTakenDown 在這裡濾（只有 publisher／handle 是 queryable）。
    // 標題、天數對不起來或沒有上線版本的，跟壞 record 一樣略過。
    const live = records
      .flatMap((r) => { try { return [parseTrip(r)]; } catch { return []; } })
      .filter((t) => !t.isTakenDown);
    // 版權年份：這位作者所有沒下架的 FeaturedTrip（不分語言）中最早建立的那一年（UTC）。
    const earliest = live.map((t) => t.createdAt).filter((v) => v !== null);
    const copyrightYear = earliest.length ? utcYear(Math.min(...earliest)) : null;
    const trips = live
      .sort((a, b) => (a.handle < b.handle ? -1 : a.handle > b.handle ? 1 : 0))
      .flatMap((t) => {
        const index = t.liveLanguages.indexOf(language);
        if (t.liveTitles === null || t.dayCount === null || index < 0) return [];
        return [{
          publisherHandle: handle, tripHandle: t.handle, title: t.liveTitles[index], dayCount: t.dayCount,
          countryCodes: t.countryCodes, originalLanguage: t.originalLanguage, liveLanguages: t.liveLanguages,
          coverURL: t.coverURL,
        }];
      });
    return { state: 'page', author, trips, copyrightYear };
  }

  return {
    async featuredTrip(publisher, trip, language) {
      try { return await loadTrip(publisher, trip, language); }
      catch (error) {
        if (error?.offline === true) return { state: 'failed' };
        return { state: 'takenDown', author: null };
      }
    },
    async publisherPage(handle, language) {
      try { return await loadPublisherPage(handle, language); }
      catch (error) {
        if (error?.offline === true) return { state: 'failed' };
        return { state: 'notFound' };
      }
    },
    /* 一份附件一筆 FeaturedAttachment，直接以 recordName fetch，只下載那一份 file。讀不到就丟錯。 */
    async attachmentData(ref) {
      const record = await fetchRecord(recordName.attachment(ref.revisionID, ref.attachmentID), ['file']);
      if (!record?.fields?.file?.downloadURL) throw new Unreadable('attachment');
      return source.download(record.fields.file);
    },
  };
}
