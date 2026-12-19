// ForBetterMove 웹앱: 최단·환승 적게·지하철·버스·내 노선 경로, 실시간 지도와 정류장까지 도보 안내.
// 데이터: 경로 Transitous(MOTIS), 장소 검색 Photon(OpenStreetMap)·postcodes.io, 지도 OpenStreetMap.
// 저장한 장소와 설정은 이 기기의 localStorage에만 있다. 경로를 찾을 때 출발·도착 좌표만 경로 서버로 간다.
{
'use strict';
const API = 'https://api.transitous.org/api/v1/';
const PHOTON = 'https://photon.komoot.io/';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 저장 ----------
const KEY = 'fbm.v1';
const DEF = {
  // 집은 공개 코드에 넣지 않는다: 앱의 설정에서 한 번 정하면 이 기기에만 저장된다
  home: null,
  work: null,
  favs: [{ name: 'Boots 피카딜리', addr: 'Piccadilly Circus, London', lat: 51.5102, lon: -0.1347 }],
  recent: [], stars: ['1', 'N1'], mode: 'fast', units: 'auto', from: { type: 'here' }, to: null,
};
let S;
try { S = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = { ...DEF }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

// ---------- 아이콘 ----------
const ICON = {
  bus: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18v3M16 18v3"/><circle cx="8.5" cy="14.5" r="1" class="fill"/><circle cx="15.5" cy="14.5" r="1" class="fill"/></svg>',
  subway: '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="14" rx="4"/><path d="M6 10h12M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9.5" cy="13.5" r="1" class="fill"/><circle cx="14.5" cy="13.5" r="1" class="fill"/></svg>',
  train: '<svg viewBox="0 0 24 24"><path d="M5 15V8a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM5 11h14M8 21l2-3M16 21l-2-3"/><circle cx="9" cy="14.5" r="1" class="fill"/><circle cx="15" cy="14.5" r="1" class="fill"/></svg>',
  tram: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 2h6M12 2v4M6 12h12M9 21l1-3M15 21l-1-3"/></svg>',
  ferry: '<svg viewBox="0 0 24 24"><path d="M3 18c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M5 15l1-5h12l1 5M9 10V6h6v4"/></svg>',
  walk: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="M10 21l2-6-3-3 1-5 4 3h3M9 12l-2 3H5M12 15l3 6"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
  work: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  here: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" class="fill"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z M9 4v14M15 6v14"/></svg>',
  go: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
};

// ---------- 거리·시간 ----------
const R = Math.PI / 180;
const hav = (a, b) => { const x = (b[1] - a[1]) * R * Math.cos((a[0] + b[0]) / 2 * R), y = (b[0] - a[0]) * R; return Math.hypot(x, y) * 6371000; };
const imperial = () => S.units === 'mi' || (S.units === 'auto' && /^en-US/i.test(navigator.language || ''));
function dist(m, rough) {
  if (imperial()) { const ft = m * 3.281; if (ft < 1000) return (rough ? '약 ' : '') + Math.max(10, Math.round(ft / (rough ? 50 : 10)) * (rough ? 50 : 10)) + ' ft'; return (rough ? '약 ' : '') + (m / 1609).toFixed(1) + ' mi'; }
  if (m < 1000) return (rough ? '약 ' : '') + Math.max(10, Math.round(m / (rough ? 50 : 10)) * (rough ? 50 : 10)) + ' m';
  return (rough ? '약 ' : '') + (m / 1000).toFixed(1) + ' km';
}
const HM = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const hm = t => HM.format(t);
const mins = ms => Math.max(0, Math.round(ms / 60000));
function dur(ms) { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + '분' : Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : ''); }

// Google 폴리라인(정밀도 p) 풀기. 큰 좌표에서도 넘치지 않게 비트 연산 없이 계산한다
function decode(str, p = 7) {
  const f = 10 ** p, out = []; let i = 0, lat = 0, lon = 0;
  const next = () => { let r = 0, s = 0, b; do { b = str.charCodeAt(i++) - 63; r += (b & 31) * 2 ** s; s += 5; } while (b >= 32); return r % 2 ? -(r + 1) / 2 : r / 2; };
  while (i < str.length) { lat += next(); lon += next(); out.push([lat / f, lon / f]); }
  return out;
}

// ---------- 노선 색 ----------
const TUBE = { bakerloo: '#B36305', central: '#E32017', circle: '#FFD300', district: '#00782A', 'hammersmith & city': '#F3A9BB', jubilee: '#A0A5A9', metropolitan: '#9B0056', northern: '#000000', piccadilly: '#003688', victoria: '#0098D4', 'waterloo & city': '#95CDBA', elizabeth: '#6950A1', dlr: '#00A4A7', overground: '#EE7C0E' };
const SEOUL = { '1호선': '#0052A4', '2호선': '#00A84D', '3호선': '#EF7C1C', '4호선': '#00A5DE', '5호선': '#996CAC', '6호선': '#CD7C2F', '7호선': '#747F00', '8호선': '#E6186C', '9호선': '#BDB092', '신분당': '#D4003B', '공항': '#0090D2', '경의': '#77C4A3', '수인': '#FABE00', '경춘': '#0C8E72' };
const BASE = { bus: '#2F6DB5', subway: '#4A5160', train: '#6B5BA8', tram: '#C25E1A', ferry: '#0E7C86', other: '#4A5160' };
const inKorea = p => p && p.lat > 33 && p.lat < 39 && p.lon > 124 && p.lon < 132;
const inLondon = p => p && hav([p.lat, p.lon], [51.5074, -0.1278]) < 60000;
const kindOf = (m, korea) => /SUBWAY|METRO/.test(m) ? 'subway' : /RAIL|SUBURBAN/.test(m) ? 'train' : m === 'TRAM' ? (korea ? 'bus' : 'tram') : /BUS|COACH/.test(m) ? 'bus' : m === 'FERRY' ? 'ferry' : 'other';
const lineName = l => String(l.routeShortName || l.displayName || l.routeLongName || '?').replace(/^서울/, '').trim();
function colorOf(l, k, place) {
  if (/^[0-9a-f]{6}$/i.test(l.routeColor || '')) return '#' + l.routeColor;
  const n = (l.routeShortName || l.routeLongName || '').toLowerCase().replace(/ line$/, '');
  if (inLondon(place)) { if (TUBE[n]) return TUBE[n]; if (k === 'bus') return '#DC241F'; }
  if (inKorea(place)) {
    const s = Object.entries(SEOUL).find(([x]) => (l.routeShortName || '').includes(x)); if (s) return s[1];
    if (k === 'bus') { const b = lineName(l); return /^(9\d{3}|M|G|P)/.test(b) ? '#E60012' : /^N/.test(b) ? '#1C3A70' : /^\d{4}/.test(b) ? '#3E9E2E' : /^\d{3}/.test(b) ? '#0068B7' : '#3E9E2E'; }
  }
  return BASE[k];
}
const textOn = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] > .4 ? '#111' : '#fff'; };
const norm = s => String(s).trim().toUpperCase();
const isStar = l => S.stars.some(s => norm(s) === norm(l.name));

// ---------- 위치 ----------
let here = null, acc = null, watchId = null, locErr = null, follow = false;
function startWatch() {
  if (!navigator.geolocation) { locErr = '이 브라우저는 위치를 쓸 수 없어요'; render(); return; }
  watchId = navigator.geolocation.watchPosition(p => {
    const first = !here;
    here = { lat: p.coords.latitude, lon: p.coords.longitude }; acc = p.coords.accuracy; locErr = null;
    drawMe();
    if (first) { if (S.from.type === 'here' && S.to) plan(); else if (!S.to) map.setView([here.lat, here.lon], 15); render(); }
    if (live) updateLive();
    if (follow) map.panTo([here.lat, here.lon], { animate: true });
  }, e => { locErr = e.code === 1 ? '위치 사용이 꺼져 있어요' : '위치를 찾지 못했어요'; render(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 25000 });
}
const origin = () => S.from.type === 'here' ? (here ? { name: '현재 위치', ...here } : null) : S.from;
const rough = () => S.from.type === 'here' && (acc ?? 999) > 100;

// ---------- 지도 ----------
const map = L.map('map', { zoomControl: false, attributionControl: true, tap: false }).setView([51.5074, -0.1278], 12);
const darkQ = matchMedia('(prefers-color-scheme: dark)');
let tiles;
function setTiles() {
  tiles?.remove();
  // 밤에는 style.css가 타일 색을 뒤집어 어둡게 보여준다
  tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
}
setTiles(); darkQ.addEventListener?.('change', setTiles);
const routeLayer = L.layerGroup().addTo(map);
let meMarker = null, meCircle = null, destMarker = null, originMarker = null;
function drawMe() {
  if (!here) return;
  const ll = [here.lat, here.lon];
  if (!meMarker) { meMarker = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), zIndexOffset: 1000, keyboard: false, title: '현재 위치' }).addTo(map); meCircle = L.circle(ll, { radius: acc, color: '#1a73e8', weight: 0, fillOpacity: .1 }).addTo(map); }
  meMarker.setLatLng(ll); meCircle.setLatLng(ll).setRadius(Math.min(acc || 0, 500));
}
function drawEnds() {
  destMarker?.remove(); originMarker?.remove(); destMarker = originMarker = null;
  if (S.to) destMarker = L.marker([S.to.lat, S.to.lon], { icon: L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [30, 30], iconAnchor: [15, 30] }), title: S.to.name }).addTo(map);
  if (S.from.type !== 'here') originMarker = L.marker([S.from.lat, S.from.lon], { icon: L.divIcon({ className: '', html: '<div class="origin"></div>', iconSize: [16, 16] }), title: S.from.name }).addTo(map);
}
// 지도를 길게 누르면 그곳이 목적지
map.on('contextmenu', async e => {
  const p = { name: '지도에서 고른 곳', addr: '', lat: +e.latlng.lat.toFixed(5), lon: +e.latlng.lng.toFixed(5) };
  setTo(p);
  try { const r = await fetch(`${PHOTON}reverse?lat=${p.lat}&lon=${p.lon}&limit=1`); const j = await r.json(); const f = j.features?.[0]; if (f && S.to === p) { const x = fromPhoton(f); p.name = x.name; p.addr = x.addr; save(); renderTrip(); render(); } } catch {}
});
function sheetPx() { return $('#sheet').getBoundingClientRect().height; }
function fitRoute() {
  const it = current(); const pts = it ? it.legs.flatMap(l => l.pts) : [];
  if (S.to) pts.push([S.to.lat, S.to.lon]);
  const o = origin(); if (o) pts.push([o.lat, o.lon]);
  if (!pts.length) return;
  map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [30, $('#top').getBoundingClientRect().height + 20], paddingBottomRight: [30, sheetPx() + 20], maxZoom: 16 });
}
function drawRoute() {
  routeLayer.clearLayers();
  const it = current(); if (!it) return;
  const dark = darkQ.matches;
  for (const l of it.legs) {
    if (l.walk) { L.polyline(l.pts, { color: dark ? '#cfd5df' : '#5b6270', weight: 4, dashArray: '2 8', lineCap: 'round', opacity: .9 }).addTo(routeLayer); continue; }
    L.polyline(l.pts, { color: dark ? '#000' : '#fff', weight: 9, opacity: .85 }).addTo(routeLayer);
    L.polyline(l.pts, { color: l.color, weight: 6 }).addTo(routeLayer);
    L.marker(l.pts[0], { icon: L.divIcon({ className: '', html: `<div class="stopdot" style="--c:${l.color}"></div>`, iconSize: [14, 14] }), title: l.from.name + ' 승차' }).addTo(routeLayer);
  }
}

// ---------- 경로 찾기 ----------
const MODES = [['fast', '최단'], ['few', '환승 적게'], ['rail', '지하철·기차'], ['bus', '버스'], ['mine', '내 노선']];
let plans = null, selKey = null, view = 'list', reqId = 0, live = null;
async function plan() {
  const o = origin(), d = S.to;
  if (!o || !d) { plans = null; render(); return; }
  const id = ++reqId; plans = { loading: true }; render();
  const korea = inKorea(o);
  const base = `plan?fromPlace=${o.lat.toFixed(5)},${o.lon.toFixed(5)}&toPlace=${d.lat.toFixed(5)},${d.lon.toFixed(5)}&numItineraries=5&timetableView=false&time=${new Date().toISOString()}`;
  const sets = { all: '', rail: '&transitModes=SUBWAY,METRO,RAIL,REGIONAL_RAIL,REGIONAL_FAST_RAIL,SUBURBAN,HIGHSPEED_RAIL,LONG_DISTANCE' + (korea ? '' : ',TRAM'), bus: '&transitModes=BUS,COACH' + (korea ? ',TRAM' : '') };
  const got = await Promise.all(Object.entries(sets).map(async ([k, q]) => {
    try { const r = await fetch(API + base + q); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); return { k, its: j.itineraries || [], direct: j.direct || [] }; } catch { return null; }
  }));
  if (id !== reqId) return;
  if (got.every(x => !x)) { plans = { error: true }; render(); return; }
  const seen = new Map();
  for (const g of got.filter(Boolean)) for (const it of [...g.its, ...(g.k === 'all' ? g.direct : [])]) {
    const sig = it.legs.map(l => l.mode + (l.routeShortName || '') + l.startTime).join('|');
    if (seen.has(sig)) continue;
    seen.set(sig, prep(it, o, korea, sig));
  }
  plans = { list: [...seen.values()].filter(i => i.e > Date.now() - 60000), korea, at: Date.now(), o, d };
  const L0 = listFor(S.mode); selKey = L0[0]?.key ?? null; view = 'list';
  render(); drawRoute(); fitRoute();
}
function prep(it, place, korea, key) {
  const legs = it.legs.map(l => {
    let pts = decode(l.legGeometry?.points || '', l.legGeometry?.precision || 7);
    if (pts.length < 2) pts = [[l.from.lat, l.from.lon], [l.to.lat, l.to.lon]];
    const k = kindOf(l.mode, korea), walk = /WALK|BIKE|CAR/.test(l.mode);
    return { ...l, k, walk, pts, name: walk ? '' : lineName(l), color: walk ? null : colorOf(l, k, place), s: Date.parse(l.startTime), e: Date.parse(l.endTime) };
  });
  let tot = 0;
  for (const l of legs) { l.d0 = tot; l.cum = [tot]; for (let i = 1; i < l.pts.length; i++) { tot += hav(l.pts[i - 1], l.pts[i]); l.cum.push(tot); } l.d1 = tot; }
  for (const l of legs) if (!l.walk) l.stopAlong = (l.intermediateStops || []).map(s => projectOn([s.lat, s.lon], [l])?.along ?? l.d0);
  const transit = legs.filter(l => !l.walk);
  return { key, legs, transit, len: tot, s: Date.parse(it.startTime), e: Date.parse(it.endTime), x: it.transfers ?? Math.max(0, transit.length - 1),
    walkM: legs.filter(l => l.walk).reduce((a, l) => a + (l.distance || l.d1 - l.d0), 0), real: legs.some(l => l.realTime) };
}
function listFor(mode) {
  if (!plans?.list) return [];
  let L = [...plans.list];
  if (mode === 'rail') L = L.filter(i => i.transit.length && i.transit.every(l => l.k !== 'bus'));
  if (mode === 'bus') L = L.filter(i => i.transit.length && i.transit.every(l => l.k === 'bus'));
  if (mode === 'mine') L = L.filter(i => i.transit.some(isStar));
  return L.sort(mode === 'few' ? (a, b) => a.x - b.x || a.e - b.e : (a, b) => a.e - b.e);
}
const current = () => live?.it ?? plans?.list?.find(i => i.key === selKey) ?? null;

// ---------- 경로 위에서 내 자리 찾기 ----------
function projectOn(p, legs) {
  let best = null;
  for (const l of legs) for (let i = 1; i < l.pts.length; i++) {
    const a = l.pts[i - 1], b = l.pts[i], k = Math.cos(a[0] * R) * 111320, m = 110540;
    const ax = a[1] * k, ay = a[0] * m, bx = b[1] * k - ax, by = b[0] * m - ay, px = p[1] * k - ax, py = p[0] * m - ay;
    const L2 = bx * bx + by * by, t = L2 ? Math.max(0, Math.min(1, (px * bx + py * by) / L2)) : 0;
    const d = Math.hypot(px - t * bx, py - t * by), along = l.cum[i - 1] + t * (l.cum[i] - l.cum[i - 1]);
    if (!best || d < best.d - 1) best = { d, along, leg: l };
  }
  return best;
}

// ---------- 실시간 이동 ----------
function startLive() {
  const it = current(); if (!it) return;
  live = { it, last: 0 }; follow = true; $('#locBtn').classList.add('on');
  if (!here) toast('위치를 기다리는 중이에요');
  setSheet('mini'); render(); updateLive();
  if (here) map.setView([here.lat, here.lon], 16);
}
function stopLive() { live = null; follow = false; $('#locBtn').classList.remove('on'); $('#live').hidden = true; setSheet('half'); render(); fitRoute(); }
function liveState() {
  const it = live.it, now = Date.now();
  if (!here) return { wait: true };
  const pr = projectOn([here.lat, here.lon], it.legs);
  const off = pr.d > 300;
  let along = pr.along;
  if (!off) along = Math.max(along, live.last - 80);   // 뒤로 튀지 않게
  live.last = Math.max(live.last, along);
  const endDist = hav([here.lat, here.lon], [S.to.lat, S.to.lon]);
  const leftM = off ? endDist : Math.max(0, it.len - along);
  const total = Math.max(it.len, 1);
  const pct = endDist < 40 ? 100 : Math.max(0, Math.min(99, Math.round(along / total * 100)));
  const idx = Math.max(0, it.legs.findIndex(l => along >= l.d0 - 1 && along <= l.d1 + 1));
  return { pct, leftM, off, idx, along, endDist, now, it };
}
function updateLive() {
  if (!live) return;
  const box = $('#live'); box.hidden = false;
  const st = liveState();
  if (st.wait) { box.innerHTML = `<div class="head"><span class="pct">–</span><span class="left">위치를 기다리는 중</span><button class="stop" data-act="stop">안내 끝</button></div><div class="bar"><i style="width:0"></i></div>`; return; }
  const { pct, leftM, off, idx, along, endDist, now, it } = st, r = rough();
  const leg = it.legs[idx];
  let big = '', txt = '', sub = '', link = '';
  if (endDist < 40) { big = '도착'; txt = esc(S.to.name) + '에 도착했어요'; }
  else if (leg.walk) {
    const nxt = it.legs.slice(idx + 1).find(l => !l.walk);
    const wm = off ? hav([here.lat, here.lon], nxt ? nxt.pts[0] : [S.to.lat, S.to.lon]) : Math.max(0, leg.d1 - along);
    const wmin = Math.max(1, Math.round(wm / 1.25 / 60));
    big = dist(wm, r);
    if (nxt) {
      const dep = mins(nxt.s - now);
      txt = `<b>${esc(nxt.from.name)}</b>까지 도보 ${r ? '약 ' : ''}${wmin}분`;
      sub = `${lineBadge(nxt, true)} ${hm(nxt.s)} 출발 · ${dep}분 후${wmin > dep ? ' · <b style="color:var(--red)">서둘러요</b>' : ''}`;
      link = `<a class="btn" href="${gWalk(nxt.pts[0])}" target="_blank" rel="noopener">${ICON.walk}길안내</a>`;
    } else { txt = `<b>${esc(S.to.name)}</b>까지 도보 ${r ? '약 ' : ''}${wmin}분`; link = `<a class="btn" href="${gWalk([S.to.lat, S.to.lon])}" target="_blank" rel="noopener">${ICON.walk}길안내</a>`; }
  } else {
    const leftStops = (leg.stopAlong || []).filter(a => a > along + 30).length + 1;
    big = leftStops + '정거장';
    txt = `${lineBadge(leg, true)} <b>${esc(leg.to.name)}</b>에서 하차`;
    sub = `${hm(leg.e)} 도착 예정 · ${mins(leg.e - now)}분 남음`;
  }
  box.innerHTML = `<div class="head"><span class="pct">${pct}%</span><span class="left">${dist(leftM, r)} 남음 · ${hm(it.e)} 도착</span><button class="stop" data-act="stop">안내 끝</button></div>
    <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="목적지까지 진행"><i style="width:${pct}%"></i></div>
    <div class="next"><span class="big">${big}</span><span class="txt">${txt}${sub ? `<span class="s">${sub}</span>` : ''}${off ? '<span class="s">경로에서 벗어났어요 · 직선거리로 계산 중</span>' : ''}</span>${link}</div>`;
  if (view === 'detail') document.querySelectorAll('.step').forEach((el, i) => el.classList.toggle('now', i === idx));
}

// ---------- 링크 ----------
const gTransit = () => { const o = origin(); return `https://www.google.com/maps/dir/?api=1${S.from.type !== 'here' && o ? `&origin=${o.lat},${o.lon}` : ''}&destination=${S.to.lat},${S.to.lon}&travelmode=transit`; };
const gWalk = p => `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}&travelmode=walking`;
const kakao = () => `https://map.kakao.com/link/to/${encodeURIComponent(S.to.name)},${S.to.lat},${S.to.lon}`;

// ---------- 그리기 ----------
const lineBadge = (l, small) => `<span class="line" style="background:${l.color};color:${textOn(l.color)}${small ? ';height:24px;font-size:13px' : ''}">${ICON[l.k] || ICON.subway}${esc(l.name)}</span>`;
function renderTrip() {
  const f = $('#fromBtn'), t = $('#toBtn');
  f.textContent = S.from.type === 'here' ? '현재 위치' : S.from.name;
  t.textContent = S.to ? S.to.name : '목적지 검색 · 우편번호, 상호, 건물';
  t.classList.toggle('placeholder', !S.to);
  $('#modes').innerHTML = MODES.map(([m, n]) => `<button class="chip" data-mode="${m}" aria-pressed="${S.mode === m}">${m === 'mine' ? ICON.star.replace('<svg', '<svg style="width:16px;height:16px"') : ''}${n}${m === 'mine' && S.stars.length ? ` <small>${esc(S.stars.slice(0, 3).join(' · '))}</small>` : ''}</button>`).join('');
  drawEnds();
}
function card(it, tag) {
  const total = it.e - it.s, now = Date.now();
  const strip = it.legs.map(l => `<i class="${l.walk ? 'walk' : ''}" style="flex:${Math.max(.6, (l.e - l.s) / total * 10)};${l.walk ? '' : `background:${l.color}`}"></i>`).join('');
  const parts = []; it.legs.forEach((l, i) => {
    if (l.walk) { if (l.e - l.s >= 120000 || i === 0) parts.push(`<span class="walkchip">${ICON.walk}${mins(l.e - l.s)}</span>`); }
    else parts.push(lineBadge(l));
  });
  const dep = mins(it.s - now), star = it.transit.some(isStar);
  return `<button class="route" data-key="${esc(it.key)}" aria-current="${it.key === selKey}">
    <div class="top"><span class="min">${dur(total).replace(/(\d+)분$/, '$1<small>분</small>')}</span><span class="when">${hm(it.s)} – ${hm(it.e)}</span>${tag ? `<span class="tag">${tag}</span>` : star ? '<span class="tag">★ 내 노선</span>' : ''}</div>
    <div class="strip" aria-hidden="true">${strip}</div>
    <div class="legs">${parts.join('<span class="sep">›</span>')}</div>
    <div class="meta">${dep <= 0 ? '지금 출발' : dep + '분 후 출발'} · ${it.transit.length ? '환승 ' + it.x + '회' : '도보만'} · 걷기 ${dist(it.walkM)}${it.real ? ' · 실시간' : ''}</div>
  </button>`;
}
function detail(it) {
  const now = Date.now(), r = rough();
  const steps = it.legs.map((l, i) => {
    if (l.walk) {
      const to = i === it.legs.length - 1 ? S.to.name : l.to.name;
      return `<li class="step walk"><span class="ic">${ICON.walk}</span><div><b>도보 ${mins(l.e - l.s) || 1}분 · ${dist(l.distance || l.d1 - l.d0, r && i === 0)}</b>
        <span class="sub">${esc(to)}까지${i === 0 && it.legs[1] ? ` · ${hm(it.legs[1].s)} 출발` : ''}</span>
        <div class="act"><a class="btn" href="${gWalk(l.pts[l.pts.length - 1])}" target="_blank" rel="noopener">${ICON.walk}Google 지도 도보 길안내</a></div></div></li>`;
    }
    const n = (l.intermediateStops || []).length + 1;
    return `<li class="step" style="--c:${l.color}"><span class="ic" style="color:${textOn(l.color)}">${ICON[l.k] || ICON.subway}</span><div>
      <b>${lineBadge(l, true)} ${l.headsign ? esc(l.headsign) + ' 방면' : ''}</b>
      <span class="sub">${hm(l.s)} <b style="display:inline">${esc(l.from.name)}</b> 승차${l.realTime ? ' · 실시간' : ''}${l.s > now ? ` · ${mins(l.s - now)}분 후` : ''}</span>
      <span class="sub">${n}정거장 · ${dur(l.e - l.s)} · ${hm(l.e)} ${esc(l.to.name)} 하차</span>
      ${`<div class="act"><button class="btn" data-star="${esc(l.name)}">${isStar(l) ? '★ 내 노선에서 빼기' : '☆ 내 노선에 추가'}</button></div>`}</div></li>`;
  }).join('');
  return `<div class="detail">
    <button class="btn" data-act="list" style="height:36px;padding:0 12px;font-size:14px">${ICON.back}다른 경로</button>
    <h3>${dur(it.e - it.s)} · ${hm(it.s)} – ${hm(it.e)}</h3>
    <div class="meta" style="color:var(--gray)">${it.transit.length ? '환승 ' + it.x + '회 · ' : ''}걷기 ${dist(it.walkM)} · 전체 ${dist(it.len)}</div>
    <div class="btn-row"><button class="btn go" data-act="live">${ICON.go}출발하기</button>
      <a class="btn" href="${plans?.korea ? kakao() : gTransit()}" target="_blank" rel="noopener">${ICON.map}${plans?.korea ? '카카오맵' : 'Google 지도'}</a></div>
    <ol class="steps">${steps}<li class="step end"><span class="ic">${ICON.pin}</span><div><b>${esc(S.to.name)}</b><span class="sub">${hm(it.e)} 도착</span></div></li></ol>
  </div>`;
}
function render() {
  renderTrip();
  const body = $('#sheetBody');
  const o = origin();
  if (!S.to) {
    const quick = [S.home && ['home', S.home], S.work && ['work', S.work], ...S.favs.map((f, i) => ['fav' + i, f])].filter(Boolean);
    body.innerHTML = `<div class="hint">목적지를 <b>검색</b>하거나 지도를 <b>길게 눌러</b> 고르세요</div>
      <div class="stars" style="justify-content:center">${quick.map(([k, p]) => `<button class="chip" data-quick="${k}">${k === 'home' ? ICON.home : k === 'work' ? ICON.work : ICON.star}${esc(p.name)}</button>`).join('')}${S.home ? '' : `<button class="chip" data-setplace="home">${ICON.home}집 설정하기</button>`}</div>`;
    return;
  }
  if (!o) {
    body.innerHTML = `<div class="empty">${ICON.here}<div>${locErr ? esc(locErr) : '현재 위치를 찾는 중이에요'}</div>
      <div class="note">${locErr ? 'iPhone 설정 › 개인정보 보호 › 위치 서비스 › Safari 웹사이트에서 허용하거나, 출발지를 집이나 다른 장소로 바꾸세요.' : ''}</div>
      <button class="btn primary" data-act="pickFrom">출발지 고르기</button></div>`;
    return;
  }
  if (!plans || plans.loading) { body.innerHTML = '<div class="loading">경로 찾는 중…</div>'; return; }
  if (plans.error) { body.innerHTML = `<div class="empty"><div>경로 서버에 연결하지 못했어요</div><button class="btn primary" data-act="replan">${ICON.refresh}다시 시도</button></div>`; return; }
  if (view === 'detail' && current()) { body.innerHTML = detail(current()); if (live) updateLive(); return; }
  const L = listFor(S.mode);
  if (!L.length) {
    const why = { mine: S.stars.length ? `내 노선(${S.stars.join(', ')})이 들어간 경로가 지금은 없어요` : '내 노선이 없어요. 경로의 노선을 눌러 추가하세요', rail: '지하철·기차로만 가는 경로가 없어요', bus: '버스로만 가는 경로가 없어요' }[S.mode] || '지금 갈 수 있는 경로가 없어요';
    body.innerHTML = `<div class="empty"><div>${esc(why)}</div><div class="btn-row"><button class="btn" data-mode="fast">최단 경로 보기</button>${S.mode === 'mine' ? '<button class="btn" data-act="settings">내 노선 편집</button>' : ''}</div></div>`;
    return;
  }
  const fastest = Math.min(...L.map(i => i.e)), fewest = Math.min(...L.map(i => i.x));
  const tagOf = it => S.mode !== 'few' && it.e === fastest ? '가장 빠름' : S.mode === 'few' && it.x === fewest && it === L[0] ? '환승 최소' : '';
  body.innerHTML = L.map(it => card(it, tagOf(it))).join('') +
    `<div class="note" style="display:flex;align-items:center;gap:8px;justify-content:center;padding:6px 0">${mins(Date.now() - plans.at)}분 전 검색 <button class="btn" data-act="replan" style="height:32px;font-size:13px;padding:0 10px">${ICON.refresh}새로고침</button></div>`;
}

// ---------- 시트 ----------
function setSheet(s) {
  const el = $('#sheet'); el.classList.remove('full', 'mini'); if (s !== 'half') el.classList.add(s);
  el.dataset.s = s;
  requestAnimationFrame(() => setTimeout(() => document.documentElement.style.setProperty('--sheet-peek', sheetPx() + 'px'), 260));
}
$('#grip').onclick = () => { const s = $('#sheet').dataset.s || 'half'; setSheet(s === 'half' ? 'full' : s === 'full' ? 'mini' : 'half'); };

// ---------- 검색 ----------
let searchFor = 'to', qTimer = null, qId = 0;
function fromPhoton(f) {
  const p = f.properties, [lon, lat] = f.geometry.coordinates;
  const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.postcode || p.city || '이름 없는 곳';
  const addr = [p.housenumber && p.name ? p.housenumber + ' ' + (p.street || '') : p.street, p.postcode && p.postcode !== name ? p.postcode : '', p.city || p.district, p.country].filter(Boolean).join(', ');
  return { name, addr, lat: +lat.toFixed(5), lon: +lon.toFixed(5) };
}
const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
async function runSearch(q) {
  const id = ++qId, box = $('#results');
  if (!q.trim()) { box.innerHTML = savedList(); return; }
  box.innerHTML = '<div class="loading">찾는 중…</div>';
  const bias = here || origin() || { lat: map.getCenter().lat, lon: map.getCenter().lng };
  const jobs = [fetch(`${PHOTON}api/?q=${encodeURIComponent(q)}&limit=10&lat=${bias.lat.toFixed(3)}&lon=${bias.lon.toFixed(3)}`).then(r => r.json()).then(j => (j.features || []).map(fromPhoton)).catch(() => null)];
  if (POSTCODE.test(q.trim())) jobs.unshift(fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(q.trim())}`).then(r => r.json()).then(j => j.result ? [{ name: j.result.postcode, addr: [j.result.admin_ward, j.result.admin_district, j.result.country].filter(Boolean).join(', '), lat: j.result.latitude, lon: j.result.longitude }] : []).catch(() => []));
  const res = await Promise.all(jobs);
  if (id !== qId) return;
  if (res.every(x => x === null)) { box.innerHTML = '<div class="loading">검색 서버에 연결하지 못했어요</div>'; return; }
  // 같은 이름이 1.5 km 안에 또 나오면 한 번만 보여준다
  const list = [];
  for (const p of res.flat().filter(Boolean)) if (!list.some(q => q.name.toLowerCase() === p.name.toLowerCase() && hav([q.lat, q.lon], [p.lat, p.lon]) < 1500)) list.push(p);
  box.innerHTML = list.length ? `<div class="group">검색 결과</div>` + list.map(p => placeRow(p, 'pin')).join('') : '<div class="loading">찾은 곳이 없어요. 우편번호나 다른 이름으로 찾아 보세요</div>';
}
const isFav = p => S.favs.some(f => Math.abs(f.lat - p.lat) < 1e-4 && Math.abs(f.lon - p.lon) < 1e-4);
const enc = p => esc(JSON.stringify(p));
function placeRow(p, icon, noStar) {
  return `<div class="place"><button class="place" style="padding:0;min-height:0;flex:1" data-pick="${enc(p)}"><span class="pi">${ICON[icon]}</span><span class="pt"><b>${esc(p.name)}</b><span>${esc(p.addr || (p.lat.toFixed(4) + ', ' + p.lon.toFixed(4)))}</span></span></button>
    ${noStar ? '' : `<button class="star ${isFav(p) ? 'on' : ''}" data-fav="${enc(p)}" aria-label="${isFav(p) ? '즐겨찾기에서 빼기' : '즐겨찾기에 추가'}">${ICON.star}</button>`}</div>`;
}
function savedList() {
  let h = '';
  if (searchFor === 'from') h += `<div class="group">출발</div>` + `<div class="place"><button class="place" style="padding:0;min-height:0;flex:1" data-pick="here"><span class="pi" style="color:var(--blue)">${ICON.here}</span><span class="pt"><b>현재 위치</b><span>${here ? '위치 확인됨' : locErr || '위치 확인 중'}</span></span></button></div>`;
  if (searchFor === 'from' || searchFor === 'to') {
    h += `<div class="group">저장한 곳</div>`;
    h += S.home ? placeRow({ ...S.home }, 'home', true) : '';
    h += S.work ? placeRow({ ...S.work }, 'work', true) : '';
    h += S.favs.map(f => placeRow(f, 'star')).join('');
    if (S.recent.length) h += `<div class="group">최근</div>` + S.recent.map(f => placeRow(f, 'clock')).join('');
  }
  return h + `<div class="note" style="padding:16px">우편번호(예: SE1 9SG), 상호(예: Tate Modern), 건물 이름으로 찾을 수 있어요. 지도를 길게 눌러 목적지를 고를 수도 있어요.</div>`;
}
function openSearch(forWhat) {
  searchFor = forWhat; $('#search').hidden = false; const q = $('#q'); q.value = '';
  q.placeholder = forWhat === 'from' ? '출발지 · 우편번호, 상호, 건물' : forWhat === 'home' ? '집 주소 · 우편번호, 건물' : forWhat === 'work' ? '회사 · 우편번호, 상호, 건물' : '목적지 · 우편번호, 상호, 건물';
  $('#results').innerHTML = savedList(); setTimeout(() => q.focus(), 50);
}
$('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => runSearch(e.target.value), 300); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(qTimer); runSearch(e.target.value); e.target.blur(); } });
function pick(p) {
  $('#search').hidden = true;
  if (searchFor === 'home' || searchFor === 'work') { S[searchFor] = { ...p, name: searchFor === 'home' ? '집' : '회사', addr: p.addr || p.name }; save(); renderSettings(); $('#settings').hidden = false; toast((searchFor === 'home' ? '집' : '회사') + ' 위치를 저장했어요'); return; }
  if (p !== 'here' && !['집', '회사'].includes(p.name)) { S.recent = [p, ...S.recent.filter(r => r.name !== p.name)].slice(0, 8); }
  if (searchFor === 'from') { S.from = p === 'here' ? { type: 'here' } : { type: 'place', ...p }; save(); plan(); }
  else setTo(p);
}
function setTo(p) { S.to = p; save(); view = 'list'; if (live) stopLive(); renderTrip(); plan(); setSheet('half'); }

// ---------- 설정 ----------
function renderSettings() {
  const pl = (k, ic, label) => { const p = S[k]; return `<div class="set-row"><span class="pi" style="width:36px;height:36px;border-radius:50%;background:var(--well);display:grid;place-items:center">${ICON[ic]}</span><div class="grow"><b>${label}</b><span>${p ? esc(p.addr || (p.lat.toFixed(4) + ', ' + p.lon.toFixed(4))) : '설정 안 함'}</span></div>
    <button class="btn" data-setplace="${k}">검색</button><button class="btn" data-sethere="${k}">현재 위치</button>${p && k === 'work' ? `<button class="icon-btn" data-clear="${k}" aria-label="${label} 지우기">${ICON.x}</button>` : ''}</div>`; };
  $('#setBody').innerHTML = `
  <div class="set-sec"><h3>집과 회사</h3>${pl('home', 'home', '집')}${pl('work', 'work', '회사')}</div>
  <div class="set-sec"><h3>내 노선 · 좋아하는 버스와 노선</h3>
    <div class="stars">${S.stars.map(s => `<span class="chip">${ICON.star.replace('<svg', '<svg style="width:15px;height:15px;color:#d18b00;fill:currentColor"')}${esc(s)}<button data-unstar="${esc(s)}" aria-label="${esc(s)} 빼기">${ICON.x}</button></span>`).join('') || '<span class="note">아직 없어요</span>'}</div>
    <form class="add" id="starForm"><input id="starIn" placeholder="노선 번호 · 예: 1, N1, Jubilee, 2호선" aria-label="노선 번호" autocomplete="off"><button class="btn primary">추가</button></form>
    <p class="note">'내 노선' 탭은 이 노선이 들어간 경로만 보여줘요. 경로 상세에서 노선을 바로 추가할 수도 있어요.</p></div>
  <div class="set-sec"><h3>즐겨찾기</h3>${S.favs.length ? S.favs.map((f, i) => `<div class="set-row"><div class="grow"><b>${esc(f.name)}</b><span>${esc(f.addr || '')}</span></div><button class="icon-btn" data-unfav="${i}" aria-label="${esc(f.name)} 지우기">${ICON.x}</button></div>`).join('') : '<p class="note">검색 결과의 별을 눌러 추가하세요.</p>'}</div>
  <div class="set-sec"><h3>거리 단위</h3><div class="seg">${[['auto', '자동'], ['km', 'km · m'], ['mi', 'mi · ft']].map(([u, n]) => `<button data-units="${u}" aria-pressed="${S.units === u}">${n}</button>`).join('')}</div></div>
  <div class="set-sec"><h3>정보</h3><p class="note">경로: Transitous (유럽·미주·한국 등 공개 시간표와 실시간 정보). 장소 검색: Photon·OpenStreetMap, 영국 우편번호 postcodes.io. 지도: OpenStreetMap.<br>집·회사·즐겨찾기는 이 기기에만 저장돼요. 경로를 찾을 때 출발·도착 좌표가 경로 서버로, 검색어가 검색 서버로 보내져요.</p>
  <button class="btn" data-act="reset" style="margin-top:8px">모든 설정 지우기</button></div>`;
  $('#starForm').onsubmit = e => { e.preventDefault(); const v = $('#starIn').value.trim(); if (v && !S.stars.some(s => norm(s) === norm(v))) { S.stars.push(v); save(); renderSettings(); render(); } };
}

// ---------- 알림 ----------
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200); }

// ---------- 이벤트 ----------
$('#fromBtn').onclick = () => openSearch('from');
$('#toBtn').onclick = () => openSearch('to');
$('#gearBtn').onclick = () => { renderSettings(); $('#settings').hidden = false; };
$('#swapBtn').onclick = () => {
  if (!S.to) return;
  const o = origin(); if (!o) { toast('현재 위치를 아직 몰라요'); return; }
  const newFrom = { type: 'place', ...S.to }, newTo = S.from.type === 'here' ? { name: '출발했던 곳', addr: '', lat: +o.lat.toFixed(5), lon: +o.lon.toFixed(5) } : { name: S.from.name, addr: S.from.addr, lat: S.from.lat, lon: S.from.lon };
  S.from = newFrom; S.to = newTo; save(); plan();
};
$('#locBtn').onclick = () => { if (!here) { toast(locErr || '위치를 찾는 중이에요'); return; } follow = !follow || !live; $('#locBtn').classList.toggle('on', follow); map.setView([here.lat, here.lon], Math.max(map.getZoom(), 15)); };
map.on('dragstart', () => { if (follow) { follow = false; $('#locBtn').classList.remove('on'); } });
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-close]'); if (!t) return;
  const d = t.dataset;
  if (t.hasAttribute('data-close')) { t.closest('.panel').hidden = true; return; }
  if (d.mode) { S.mode = d.mode; save(); const L0 = listFor(S.mode); selKey = L0[0]?.key ?? null; view = 'list'; render(); drawRoute(); if (current()) fitRoute(); return; }
  if (d.key) { if (selKey === d.key) { view = 'detail'; render(); } else { selKey = d.key; render(); drawRoute(); fitRoute(); } return; }
  if (d.pick) { pick(d.pick === 'here' ? 'here' : JSON.parse(d.pick)); return; }
  if (d.fav) { const p = JSON.parse(d.fav); S.favs = isFav(p) ? S.favs.filter(f => !(Math.abs(f.lat - p.lat) < 1e-4 && Math.abs(f.lon - p.lon) < 1e-4)) : [...S.favs, p]; save(); t.classList.toggle('on', isFav(p)); toast(isFav(p) ? '즐겨찾기에 추가했어요' : '즐겨찾기에서 뺐어요'); return; }
  if (d.quick) { const p = d.quick === 'home' ? S.home : d.quick === 'work' ? S.work : S.favs[+d.quick.slice(3)]; if (p) setTo({ ...p }); return; }
  if (d.star) { const n = d.star; S.stars = S.stars.some(s => norm(s) === norm(n)) ? S.stars.filter(s => norm(s) !== norm(n)) : [...S.stars, n]; save(); render(); return; }
  if (d.unstar) { S.stars = S.stars.filter(s => s !== d.unstar); save(); renderSettings(); render(); return; }
  if (d.unfav) { S.favs.splice(+d.unfav, 1); save(); renderSettings(); return; }
  if (d.units) { S.units = d.units; save(); renderSettings(); render(); return; }
  if (d.setplace) { $('#settings').hidden = true; openSearch(d.setplace); return; }
  if (d.sethere) { if (!here) { toast(locErr || '위치를 찾는 중이에요'); return; } S[d.sethere] = { name: d.sethere === 'home' ? '집' : '회사', addr: '현재 위치에서 저장', lat: +here.lat.toFixed(5), lon: +here.lon.toFixed(5) }; save(); renderSettings(); toast('저장했어요'); return; }
  if (d.clear) { S[d.clear] = null; save(); renderSettings(); return; }
  const act = d.act;
  if (act === 'list') { view = 'list'; render(); }
  else if (act === 'live') startLive();
  else if (act === 'stop') stopLive();
  else if (act === 'replan') plan();
  else if (act === 'pickFrom') openSearch('from');
  else if (act === 'settings') { renderSettings(); $('#settings').hidden = false; }
  else if (act === 'reset') { if (t.dataset.sure) { localStorage.removeItem(KEY); location.reload(); } else { t.dataset.sure = 1; t.textContent = '한 번 더 누르면 지워져요'; } }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.panel').forEach(p => p.hidden = true); });

// 시간이 흐르면 다시 그리고, 오래된 경로는 새로 찾는다
setInterval(() => {
  if (live) { updateLive(); return; }
  if (document.hidden) return;
  if (plans?.at && Date.now() - plans.at > 3 * 60000) plan(); else if (plans?.list && view === 'list') render();
}, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && plans?.at && Date.now() - plans.at > 60000 && !live) plan(); });

// ---------- 시작 ----------
setSheet('half');
render();
startWatch();
if (S.from.type !== 'here' && S.to) plan();
else if (S.to) fitRoute();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
