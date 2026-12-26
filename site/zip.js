// Reads zip files piece by piece, so a large export never has to fit in memory.
const bytes = async (blob) => new DataView(await blob.arrayBuffer());

export async function openZip(file) {
  const tailStart = Math.max(0, file.size - 65577);
  const tail = await bytes(file.slice(tailStart));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This is not a complete zip file.');
  let count = tail.getUint16(end + 10, true);
  let size = tail.getUint32(end + 12, true);
  let start = tail.getUint32(end + 16, true);
  // Zip64: files over 4 GB or with 65,535 entries or more keep the real numbers in a second record.
  if (end >= 20 && tail.getUint32(end - 20, true) === 0x07064b50) {
    const at = Number(tail.getBigUint64(end - 12, true));
    const big = await bytes(file.slice(at, at + 56));
    if (big.byteLength < 56 || big.getUint32(0, true) !== 0x06064b50) throw new Error('This zip file is damaged.');
    [count, size, start] = [32, 40, 48].map((n) => Number(big.getBigUint64(n, true)));
  }

  const list = await bytes(file.slice(start, start + size));
  const entries = new Map();
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > list.byteLength || list.getUint32(at, true) !== 0x02014b50) throw new Error('This zip file is damaged.');
    const nameLength = list.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, nameLength));
    const next = at + 46 + nameLength + list.getUint16(at + 30, true);
    let size = list.getUint32(at + 20, true);
    let offset = list.getUint32(at + 42, true);
    // Zip64 extra field: holds only the numbers that did not fit, always in this order.
    for (let extra = at + 46 + nameLength; extra + 4 <= next; extra += 4 + list.getUint16(extra + 2, true)) {
      if (list.getUint16(extra, true) !== 1) continue;
      let from = extra + 4;
      const read = () => Number(list.getBigUint64((from += 8) - 8, true));
      if (list.getUint32(at + 24, true) === 0xffffffff) read();
      if (size === 0xffffffff) size = read();
      if (offset === 0xffffffff) offset = read();
    }
    entries.set(name.split('/').pop(), { method: list.getUint16(at + 10, true), size, offset });
    at = next + list.getUint16(at + 32, true);
  }

  return {
    names: [...entries.keys()].filter(Boolean),
    async read(name) {
      const { method, size, offset } = entries.get(name);
      const head = await bytes(file.slice(offset, offset + 30));
      const from = offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const data = file.slice(from, from + size);
      if (method === 0) return data;
      if (method !== 8) throw new Error('This zip file uses an unsupported format.');
      return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    },
  };
}
