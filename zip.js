// Reads zip files piece by piece, so a large export never has to fit in memory.
const bytes = async (blob) => new DataView(await blob.arrayBuffer());

export async function openZip(file) {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await bytes(file.slice(tailStart));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This is not a complete zip file.');
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  // shortcut: no zip64 support, add it if exports over 4 GB or 65,534 files turn up
  if (count === 0xffff || start === 0xffffffff) throw new Error('This export is too large. Export the chat again without media.');

  const list = await bytes(file.slice(start, start + size));
  const entries = new Map();
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > list.byteLength || list.getUint32(at, true) !== 0x02014b50) throw new Error('This zip file is damaged.');
    const nameLength = list.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, nameLength));
    entries.set(name.split('/').pop(), {
      method: list.getUint16(at + 10, true),
      size: list.getUint32(at + 20, true),
      offset: list.getUint32(at + 42, true),
    });
    at += 46 + nameLength + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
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
