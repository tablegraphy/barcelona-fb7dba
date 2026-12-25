// 바르셀로나 답사 · JPEG 의 EXIF 에서 촬영 시각·위치를 읽는다. 못 읽으면 null (예외를 던지지 않는다)
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Exif = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const EMPTY = () => ({ time: null, lat: null, lng: null });

  function parseTiff(view, t) {
    const le = view.getUint8(t) === 0x49; // 'II' 이면 little-endian
    if (view.getUint16(t + 2, le) !== 42) return EMPTY();
    const u16 = (o) => view.getUint16(o, le), u32 = (o) => view.getUint32(o, le);

    function ifd(off) { // {tag: 값 칸의 위치}
      const map = {}, n = u16(t + off);
      for (let i = 0; i < n; i++) {
        const e = t + off + 2 + i * 12;
        map[u16(e)] = { type: u16(e + 2), count: u32(e + 4), at: e + 8 };
      }
      return map;
    }
    function ascii(en) {
      const start = en.count > 4 ? t + u32(en.at) : en.at;
      let s = '';
      for (let i = 0; i < en.count; i++) { const c = view.getUint8(start + i); if (c === 0) break; s += String.fromCharCode(c); }
      return s;
    }
    function dms(en) {
      const o = t + u32(en.at), v = [];
      for (let i = 0; i < 3; i++) {
        const den = u32(o + i * 8 + 4);
        if (!den) return null;
        v.push(u32(o + i * 8) / den);
      }
      return v[0] + v[1] / 60 + v[2] / 3600;
    }

    const root0 = ifd(u32(t + 4));
    const out = EMPTY();
    if (root0[0x8769]) {
      const ex = ifd(u32(root0[0x8769].at));
      if (ex[0x9003]) {
        const m = ascii(ex[0x9003]).match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/);
        if (m && +m[1] >= 1900 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) {
          out.time = m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
        }
      }
    }
    if (root0[0x8825]) {
      const g = ifd(u32(root0[0x8825].at));
      if (g[1] && g[2] && g[3] && g[4]) {
        let lat = dms(g[2]), lng = dms(g[4]);
        if (lat != null && lng != null) {
          if (ascii(g[1]).toUpperCase() === 'S') lat = -lat;
          if (ascii(g[3]).toUpperCase() === 'W') lng = -lng;
          out.lat = lat; out.lng = lng;
        }
      }
    }
    return out;
  }

  function readExif(buf) {
    try {
      const view = new DataView(buf);
      if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return EMPTY();
      let o = 2;
      while (o + 4 <= view.byteLength) {
        if (view.getUint8(o) !== 0xff) return EMPTY();
        const type = view.getUint8(o + 1);
        if (type === 0xff) { o++; continue; }
        if (type === 0xda || type === 0xd9) return EMPTY();
        const len = view.getUint16(o + 2);
        if (type === 0xe1 && view.getUint32(o + 4) === 0x45786966 && view.getUint16(o + 8) === 0) {
          return parseTiff(view, o + 10);
        }
        o += 2 + len;
      }
    } catch (e) { /* 잘린 파일 등 */ }
    return EMPTY();
  }

  return { readExif };
});
