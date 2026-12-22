/* .tezgo 是 zip。瀏覽器端只需要 stored（0）與 deflate（8）；zip64、加密、多碟都不支援（丟 ZipError）。
 * deflate 用瀏覽器內建的 DecompressionStream('deflate-raw')，不引入套件。 */
export class ZipError extends Error {}

const u16 = (v, o) => v.getUint16(o, true);
const u32 = (v, o) => v.getUint32(o, true);

/* 讀中央目錄 → Map<檔名, { method, compressedSize, size, offset }>。 */
export function zipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (u32(view, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new ZipError('not a zip file');
  const count = u16(view, eocd + 10);
  let pos = u32(view, eocd + 16);
  if (count === 0xffff || pos === 0xffffffff) throw new ZipError('zip64 is not supported');
  const entries = new Map();
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (pos + 46 > bytes.length || u32(view, pos) !== 0x02014b50) throw new ZipError('bad central directory');
    const flags = u16(view, pos + 8);
    const nameLength = u16(view, pos + 28);
    const extraLength = u16(view, pos + 30);
    const commentLength = u16(view, pos + 32);
    if (flags & 1) throw new ZipError('encrypted entries are not supported');
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    entries.set(name, {
      method: u16(view, pos + 10),
      compressedSize: u32(view, pos + 20),
      size: u32(view, pos + 24),
      offset: u32(view, pos + 42),
    });
    pos += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

export async function zipRead(bytes, entry) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (entry.offset + 30 > bytes.length || u32(view, entry.offset) !== 0x04034b50) throw new ZipError('bad local header');
  const start = entry.offset + 30 + u16(view, entry.offset + 26) + u16(view, entry.offset + 28);
  const data = bytes.subarray(start, start + entry.compressedSize);
  if (data.length !== entry.compressedSize) throw new ZipError('truncated entry');
  if (entry.method === 0) return data;
  if (entry.method !== 8) throw new ZipError(`unsupported compression method ${entry.method}`);
  try {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (cause) {
    throw new ZipError('corrupt deflate stream');
  }
}

/* 讀一個檔；沒有就回 null。 */
export async function zipFile(bytes, name) {
  const entry = zipEntries(bytes).get(name);
  return entry ? zipRead(bytes, entry) : null;
}
