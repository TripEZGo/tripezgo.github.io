/* CloudKit JS 的讀取來源（reader.js 的 source）。CloudKit JS 從 Apple CDN 載入（config.cloudKitScript）；
 * 這個檔不 import 它，由頁面載好後把全域 CloudKit 傳進來，測試也能傳替身。
 * 沒有 apiToken（Console 上還沒建）→ 每個呼叫都丟 offline 錯誤，頁面顯示「讀取失敗」，不會去打網路。 */
const NETWORK_CODES = new Set([
  'SERVICE_UNAVAILABLE', 'THROTTLED', 'REQUEST_RATE_LIMITED', 'ZONE_BUSY', 'NETWORK_ERROR', 'NETWORK_FAILURE',
]);

function offline(message) { return Object.assign(new Error(message), { offline: true }); }

/* 拿掉 CloudKit JS 的欄位外殼，只留值；asset 的 downloadURL 內的 ${f} 佔位換掉。 */
function plainRecord(raw) {
  const fields = {};
  for (const [key, field] of Object.entries(raw.fields ?? {})) fields[key] = unwrap(field.value);
  // created.timestamp：FeaturedTrip 第一次核准上線時才建立，版權年份用它（UTC）。
  return { recordName: raw.recordName, fields, createdAt: typeof raw.created?.timestamp === 'number' ? raw.created.timestamp : null };
}
function unwrap(value) {
  if (Array.isArray(value)) return value.map(unwrap);
  if (value && typeof value === 'object' && typeof value.downloadURL === 'string') {
    return { ...value, downloadURL: value.downloadURL.replace('${f}', 'file') };
  }
  return value;
}

function classify(error) {
  if (error?.offline) return error;
  const code = error?.ckErrorCode ?? error?.serverErrorCode;
  if (error instanceof TypeError || NETWORK_CODES.has(code)) return offline(String(error?.message ?? code));
  // CloudKit 自己回的錯誤（驗證、權限、伺服器）＝讀不到，不是內容說它下架了：一律讀取失敗。
  // 已下架只來自資料本身（record 不存在、isTakenDown、內容讀不懂）。2026-12-23：語言子網域被 API token 的 Allowed Origins
  // 擋下（AUTHENTICATION_FAILED）時，頁面曾顯示「已下架」。
  if (code && code !== 'NOT_FOUND') return offline(String(error?.message ?? code));
  return error;
}

export function createCloudKitSource({ CloudKit, config, fetchImpl = globalThis.fetch?.bind(globalThis) }) {
  let database = null;
  function db() {
    if (!config.apiToken) throw offline('CloudKit API token is not configured');
    if (!database) {
      CloudKit.configure({
        containers: [{
          containerIdentifier: config.containerIdentifier,
          apiTokenAuth: { apiToken: config.apiToken, persist: false },
          environment: config.environment,
        }],
      });
      database = CloudKit.getContainer(config.containerIdentifier).publicCloudDatabase;
    }
    return database;
  }

  return {
    async fetchRecord(name, keys) {
      try {
        const response = await db().fetchRecords([name], keys ? { desiredKeys: keys } : undefined);
        const record = response?.records?.[0];
        if (!record) throw Object.assign(new Error('empty response'), { serverErrorCode: 'EMPTY' });
        if (record.serverErrorCode === 'NOT_FOUND') return null;
        if (record.serverErrorCode) throw Object.assign(new Error(record.reason ?? record.serverErrorCode), { serverErrorCode: record.serverErrorCode });
        return plainRecord(record);
      } catch (error) { throw classify(error); }
    },
    async queryByReference(recordType, field, targetRecordName, keys) {
      try {
        const records = [];
        let continuationMarker;
        do {
          const response = await db().performQuery({
            recordType,
            filterBy: [{ fieldName: field, comparator: 'EQUALS', fieldValue: { value: { recordName: targetRecordName, action: 'NONE' } } }],
          }, { desiredKeys: keys, ...(continuationMarker ? { continuationMarker } : {}) });
          if (response?.hasErrors) throw Object.assign(new Error('query failed'), { serverErrorCode: response.errors?.[0]?.serverErrorCode });
          records.push(...(response?.records ?? []).filter((r) => !r.serverErrorCode).map(plainRecord));
          continuationMarker = response?.continuationMarker;
        } while (continuationMarker);
        return records;
      } catch (error) { throw classify(error); }
    },
    async download(asset) {
      try {
        const response = await fetchImpl(asset.downloadURL);
        if (!response.ok) throw Object.assign(new Error(`download ${response.status}`), { offline: response.status >= 500 });
        return new Uint8Array(await response.arrayBuffer());
      } catch (error) { throw classify(error); }
    },
  };
}
