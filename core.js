// 바르셀로나 답사 · 순수 계산 (링크·거리·사진 묶기). 시각은 모두 'YYYY-MM-DD HH:MM' 문자열(현지 시각, 시간대 변환 없음)
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Core = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const PLACE_RADIUS_M = 150;
  const TIME_WINDOW_MIN = 120;

  const fieldTripOptions = ['미정', '후보', '보류', '제외'];
  const categories = ['식당', '카페', '술집', '숙소', '볼거리', '공간(모임 가능)', '시장', '기타'];

  function googleMapsLink(name, lat, lng) {
    const q = [String(name || '').trim(), lat + ',' + lng].filter(Boolean).join(' ');
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }

  // 긴 구글 지도 주소에서 좌표와 이름을 읽는다. 짧은 링크나 못 읽는 글은 null
  function parseMapsUrl(url) {
    const s = String(url || '').trim();
    if (!/^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)/i.test(s)) return null;
    let m = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) || s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
      || s.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (!m) return null;
    let name = '';
    const p = s.match(/\/place\/([^/@?]+)/);
    if (p) { try { name = decodeURIComponent(p[1].replace(/\+/g, ' ')); } catch (e) { name = p[1].replace(/\+/g, ' '); } }
    return { lat: parseFloat(m[1]), lng: parseFloat(m[2]), name: name };
  }

  function distanceM(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function epochMin(t) {
    const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000;
  }
  function minutesBetween(a, b) { return Math.abs(epochMin(a) - epochMin(b)); }

  const hasPos = (o) => o && typeof o.lat === 'number' && typeof o.lng === 'number' && isFinite(o.lat) && isFinite(o.lng);

  // 사진 한 장이 어느 장소인지. 위치가 있으면 150m 안의 가장 가까운 장소만(없으면 null),
  // 위치가 없고 시각만 있으면 방문 시각이 ±120분 안에서 가장 가까운 장소
  function matchPhoto(photo, places) {
    const list = places || [];
    if (hasPos(photo)) {
      let best = null, bestD = Infinity;
      list.forEach(function (p) {
        if (!hasPos(p)) return;
        const d = distanceM(photo, p);
        if (d <= PLACE_RADIUS_M && d < bestD) { best = p.id; bestD = d; }
      });
      return best;
    }
    if (photo && photo.time) {
      let best = null, bestM = Infinity;
      list.forEach(function (p) {
        if (!p.visitTime) return;
        const m = minutesBetween(photo.time, p.visitTime);
        if (m <= TIME_WINDOW_MIN && m < bestM) { best = p.id; bestM = m; }
      });
      return best;
    }
    return null;
  }

  // 묶음 순서는 처음 나온 순서, 장소 없는 묶음은 맨 뒤. 묶음 안은 시각순(시각 없는 것은 뒤)
  function groupPhotos(photos, places) {
    const order = [], map = {};
    (photos || []).forEach(function (ph) {
      const id = matchPhoto(ph, places);
      const key = id == null ? '\u0000none' : id;
      if (!map[key]) { map[key] = { placeId: id == null ? null : id, photos: [] }; order.push(key); }
      map[key].photos.push(ph);
    });
    order.forEach(function (k) {
      map[k].photos.sort(function (a, b) {
        const x = a.time ? epochMin(a.time) : Infinity, y = b.time ? epochMin(b.time) : Infinity;
        return x - y;
      });
    });
    const out = order.filter((k) => map[k].placeId != null).map((k) => map[k]);
    if (map['\u0000none']) out.push(map['\u0000none']);
    return out;
  }

  function photoFileName(time, placeId, seq) {
    const m = String(time || '').match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/);
    const when = m ? m[1] + '_' + m[2] + m[3] : '시각없음';
    return when + '_' + (placeId || '미분류') + '_' + seq + '.jpg';
  }

  return { PLACE_RADIUS_M, TIME_WINDOW_MIN, fieldTripOptions, categories, googleMapsLink, parseMapsUrl, distanceM, minutesBetween, matchPhoto, groupPhotos, photoFileName };
});
