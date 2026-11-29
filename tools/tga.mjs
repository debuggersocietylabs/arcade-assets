// Minimal TGA reader (true-colour, raw or RLE, 24/32 bit) -> { data (RGB/RGBA), width, height, channels }.
export function decodeTga(b) {
  const type = b[2], width = b.readUInt16LE(12), height = b.readUInt16LE(14), bpp = b[16], desc = b[17];
  const channels = bpp / 8;
  if (![2, 10].includes(type) || ![3, 4].includes(channels)) throw new Error(`unsupported TGA type=${type} bpp=${bpp}`);
  let p = 18 + b[0];
  const out = Buffer.alloc(width * height * channels);
  const put = (i, o) => { out[o] = b[i + 2]; out[o + 1] = b[i + 1]; out[o + 2] = b[i]; if (channels === 4) out[o + 3] = b[i + 3]; };
  if (type === 2) for (let o = 0; o < out.length; o += channels, p += channels) put(p, o);
  else {
    for (let o = 0; o < out.length; ) {
      const head = b[p++], count = (head & 127) + 1;
      for (let n = 0; n < count; n++, o += channels) { put(p, o); if (!(head & 128)) p += channels; }
      if (head & 128) p += channels;
    }
  }
  if (!(desc & 0x20)) { // bottom-up rows: flip
    const row = width * channels;
    for (let y = 0; y < height >> 1; y++) {
      const a = Buffer.from(out.subarray(y * row, (y + 1) * row));
      out.copy(out, y * row, (height - 1 - y) * row, (height - y) * row);
      a.copy(out, (height - 1 - y) * row);
    }
  }
  return { data: out, width, height, channels };
}
