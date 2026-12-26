// Builds a small zip in memory, so no real chat is ever needed as a test file.
import { crc32, deflateRawSync } from 'node:zlib';

// big: write the zip64 form that files over 4 GB use.
export function makeZip(files, big = false) {
  const body = [], list = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content), packed = deflateRawSync(data), title = Buffer.from(name);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x800, 2);
    common.writeUInt16LE(8, 4);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(packed.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(title.length, 22);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(offset, 10);
    body.push(Buffer.from('PK\x03\x04'), common, title, packed);
    const extra = Buffer.alloc(big ? 28 : 0);
    if (big) {
      extra.writeUInt16LE(1, 0);
      extra.writeUInt16LE(24, 2);
      [data.length, packed.length, offset].forEach((n, i) => extra.writeBigUInt64LE(BigInt(n), 4 + 8 * i));
    }
    const entry = Buffer.concat([Buffer.from('PK\x01\x02\x14\x00'), common, place, title, extra]);
    if (big) {
      for (const at of [20, 24, 42]) entry.writeUInt32LE(0xffffffff, at);
      entry.writeUInt16LE(28, 30);
    }
    list.push(entry);
    offset += 30 + title.length + packed.length;
  }
  const directory = Buffer.concat(list), end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  if (!big) return Buffer.concat([...body, directory, end]);
  const count = Object.keys(files).length, record = Buffer.alloc(76);
  record.write('PK\x06\x06', 'latin1');
  [[44, 4], [count, 24], [count, 32], [directory.length, 40], [offset, 48], [offset + directory.length, 64]].forEach(([n, at]) => record.writeBigUInt64LE(BigInt(n), at));
  record.write('PK\x06\x07', 56, 'latin1');
  record.writeUInt32LE(1, 72);
  end.fill(0xff, 8, 20);
  return Buffer.concat([...body, directory, record, end]);
}
