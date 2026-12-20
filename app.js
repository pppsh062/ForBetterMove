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
  via: [], friend: null, notes: {}, loves: {}, alerts: true, trips: [], theme: 'auto', gkey: '', akey: '',
  tour: { stops: [], end: 'free' }, font: 'pen', fsize: 1,
};
let S;
try { S = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = { ...DEF }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

// ---------- 아이콘 ----------
const ICON = {
  find: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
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
  cafe: '<svg viewBox="0 0 24 24"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/></svg>',
  food: '<svg viewBox="0 0 24 24"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.5 1-4 4-4 8h4"/></svg>',
  meet: '<svg viewBox="0 0 24 24"><circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><path d="M2 20c0-3 2.2-5 5-5s5 2 5 5M12 20c0-3 2.2-5 5-5s5 2 5 5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
  wifi: '<svg viewBox="0 0 24 24"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1" class="fill"/></svg>',
  wc: '<svg viewBox="0 0 24 24"><rect x="6" y="10" width="12" height="11" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/><circle cx="12" cy="15.5" r="1.4" class="fill"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-9.2-9.3C1.6 7.4 3.8 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.4 0 5.6 3.4 4.4 6.7C19.5 15.4 12 20 12 20z"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>',
  hist: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg>',
  belloff: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l2 2H4M10 21h4M3 3l18 18"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  tour: '<svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="2.2"/><circle cx="19" cy="9" r="2.2"/><circle cx="8" cy="19" r="2.2"/><path d="M7.2 6.5l9.6 2M17.4 10.6l-7.8 6.8"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.2c3 .1 6 2 6 5.8"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24"><path d="M6 3.5h12V21l-6-4.2L6 21z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  exit: '<svg viewBox="0 0 24 24"><path d="M13 4h6v16h-6M3 12h11M10 8l4 4-4 4"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/></svg>',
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
// 영국 철도는 짧은 이름 자리에 열차 번호(XR342100 같은)를 준다: 그럴 땐 노선 이름(Elizabeth line)이나 운영사 이름을 쓴다
const trainCode = sn => /^[A-Z]{1,3}\s?\d{3,}$/.test(sn) || /^\d{4,}$/.test(sn) || /^[A-Z]{2}\d{2,}\s\d{3,}$/.test(sn);
const lineName = l => { const sn = String(l.routeShortName || '').trim(), ln = String(l.routeLongName || '').trim(), ag = String(l.agencyName || '').trim();
  const n = !sn || trainCode(sn) || (sn === l.tripShortName && /\d{3}/.test(sn)) ? (ln && !trainCode(ln) ? ln : ag && !/^(London Underground|Transport for London|TfL)/i.test(ag) ? ag : l.displayName || sn || '?') : sn;
  return String(n).replace(/^서울/, '').replace(/^London Overground\s*/i, '').trim() || '?'; };
function colorOf(l, k, place) {
  if (/^[0-9a-f]{6}$/i.test(l.routeColor || '')) return '#' + l.routeColor;
  const n = lineName(l).toLowerCase().replace(/ line$/, '');
  if (inLondon(place)) { if (TUBE[n]) return TUBE[n]; if (k === 'bus') return '#DC241F'; }
  if (inKorea(place)) {
    const s = Object.entries(SEOUL).find(([x]) => (l.routeShortName || '').includes(x)); if (s) return s[1];
    if (k === 'bus') { const b = lineName(l); return /^(9\d{3}|M|G|P)/.test(b) ? '#E60012' : /^N/.test(b) ? '#1C3A70' : /^\d{4}/.test(b) ? '#3E9E2E' : /^\d{3}/.test(b) ? '#0068B7' : '#3E9E2E'; }
  }
  return BASE[k];
}
const textOn = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] > .4 ? '#111' : '#fff'; };
const norm = s => String(s).trim().toUpperCase();
const lineKey = s => norm(s).replace(/\s+LINE$/, '');
const isStar = l => S.stars.some(s => lineKey(s) === lineKey(l.name));

// ---------- 위치 ----------
let here = null, acc = null, watchId = null, locErr = null, follow = false, hereAt = 0;
function startWatch() {
  if (!navigator.geolocation) { locErr = '이 브라우저는 위치를 쓸 수 없어요'; render(); return; }
  watchId = navigator.geolocation.watchPosition(p => {
    const first = !here;
    here = { lat: p.coords.latitude, lon: p.coords.longitude }; acc = p.coords.accuracy; locErr = null; hereAt = Date.now();
    drawMe();
    if (first) { if (S.from.type === 'here' && S.to && !live) plan(); else if (!S.to) map.setView([here.lat, here.lon], 15); render(); }
    if (live) updateLive();
    if (follow) map.panTo([here.lat, here.lon], { animate: true });
  }, e => { locErr = e.code === 1 ? '위치 사용이 꺼져 있어요' : '위치를 찾지 못했어요'; render(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 25000 });
}
const origin = () => S.from.type === 'here' ? (here ? { name: '현재 위치', ...here } : null) : S.from;
const rough = () => S.from.type === 'here' && (acc ?? 999) > 100;

// ---------- 지도 ----------
const map = L.map('map', { zoomControl: false, attributionControl: true, tap: false }).setView([51.5074, -0.1278], 12);
// 어두운 테마에서는 style.css가 지도 타일 색을 뒤집어 어둡게 보여준다
const baseTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
// 노선도 지도: 지하철·기차·트램·버스 노선이 이름과 함께 그려진 대중교통 지도 (ÖPNVKarte, 전 세계)
const transitTiles = L.tileLayer('https://tileserver.memomaps.de/tilegen/{z}/{x}/{y}.png', { maxZoom: 18, className: 'transit-tiles', attribution: 'Map <a href="https://memomaps.de/">memomaps.de</a> <a href="http://creativecommons.org/licenses/by-sa/2.0/">CC-BY-SA</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });

// ---------- 테마 ----------
// [이름, 바탕, 강조, 어두운가]
const THEMES = [['auto', '자동', '', '', 0], ['milk', '우유', '#F6F7FB', '#4F7DF3', 0], ['mint', '민트', '#EEF9F5', '#13896A', 0], ['peach', '복숭아', '#FFF4EF', '#D9573A', 0],
  ['lavender', '라벤더', '#F6F3FF', '#7552DB', 0], ['lemon', '레몬', '#FFFBEA', '#FFCF33', 0], ['night', '밤하늘', '#14161C', '#8AB0FF', 1], ['cocoa', '코코아', '#1C1714', '#FFB37A', 1]];
const darkQ = matchMedia('(prefers-color-scheme: dark)');
const themeNow = () => S.theme && S.theme !== 'auto' ? S.theme : darkQ.matches ? 'night' : 'milk';
const isDark = () => THEMES.find(t => t[0] === themeNow())[4] === 1;
// 글씨체: 고른 것만 Google Fonts에서 받는다
const FONTS = [['pen', '나눔손글씨 펜', 'Nanum Pen Script', .68], ['brush', '나눔손글씨 붓', 'Nanum Brush Script', .52], ['gaegu', '개구쟁이', 'Gaegu', .5], ['jua', '주아', 'Jua', .54], ['gothic', '나눔고딕', 'Nanum Gothic', .53], ['system', '기본', '', 0]];
let allFonts = false;
const loadAllFonts = () => { if (!allFonts) { allFonts = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + FONTS.filter(f => f[2]).map(f => 'family=' + f[2].replace(/ /g, '+')).join('&') + '&display=swap'; document.head.append(l); } return ''; };
function applyFont() {
  const f = FONTS.find(x => x[0] === S.font) || FONTS[0], el = document.documentElement, link = $('#fontLink');
  if (f[2]) { const href = `https://fonts.googleapis.com/css2?family=${f[2].replace(/ /g, '+')}${f[0] === 'gaegu' || f[0] === 'gothic' ? ':wght@400;700' : ''}&display=swap`; if (link && link.href !== href) link.href = href; }
  el.style.setProperty('--font', f[2] ? `"${f[2]}"` : '-apple-system');
  el.style.setProperty('--fsa', ((f[3] || .52) * (S.fsize || 1)).toFixed(3));
}
function applyTheme() {
  const t = themeNow(), el = document.documentElement;
  el.dataset.theme = t; if (isDark()) el.dataset.dark = ''; else delete el.dataset.dark;
  $('#themeColor')?.setAttribute('content', THEMES.find(x => x[0] === t)[2]);
  meCircle?.setStyle({ color: css('--accent') }); drawRoute();
}
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
darkQ.addEventListener?.('change', () => { if (!S.theme || S.theme === 'auto') applyTheme(); });
const routeLayer = L.layerGroup().addTo(map), loveLayer = L.layerGroup().addTo(map);
let meMarker = null, meCircle = null, destMarker = null, originMarker = null, viaMarkers = [];
function drawMe() {
  if (!here) return;
  const ll = [here.lat, here.lon];
  if (!meMarker) { meMarker = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), zIndexOffset: 1000, keyboard: false, title: '현재 위치' }).addTo(map); meCircle = L.circle(ll, { radius: acc, color: css('--accent'), weight: 0, fillOpacity: .12 }).addTo(map); }
  meMarker.setLatLng(ll); meCircle.setLatLng(ll).setRadius(Math.min(acc || 0, 500));
}
function drawEnds() {
  destMarker?.remove(); originMarker?.remove(); destMarker = originMarker = null;
  if (S.to) destMarker = L.marker([S.to.lat, S.to.lon], { icon: L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [34, 34] }), title: S.to.name }).addTo(map);
  viaMarkers.forEach(m => m.remove()); viaMarkers = S.via.map(v => L.marker([v.lat, v.lon], { icon: L.divIcon({ className: '', html: '<div class="viapin"></div>', iconSize: [22, 22] }), title: '경유 ' + v.name }).addTo(map));
  loveLayer.clearLayers();
  for (const v of Object.values(S.loves || {})) if (v.memo && !v.want && !v.heart) L.marker([v.p.lat, v.p.lon], { icon: L.divIcon({ className: '', html: `<div class="lovepin want">${ICON.note}</div>`, iconSize: [26, 26] }), title: '메모 · ' + v.p.name }).on('click', () => openPlace({ ...v.p, kind: v.kind })).addTo(loveLayer);
  for (const v of Object.values(S.loves || {})) if (v.want && !v.heart) L.marker([v.p.lat, v.p.lon], { icon: L.divIcon({ className: '', html: `<div class="lovepin want">${ICON.bookmark}</div>`, iconSize: [26, 26] }), title: '가볼 곳 · ' + v.p.name }).on('click', () => openPlace(v.p)).addTo(loveLayer);
  for (const v of Object.values(S.loves || {})) if (v.heart) L.marker([v.p.lat, v.p.lon], { icon: L.divIcon({ className: '', html: `<div class="lovepin">${ICON.heart}</div>`, iconSize: [26, 26] }), title: '♥ ' + v.p.name }).on('click', () => openLove(v.p)).addTo(loveLayer);
  if (S.from.type !== 'here') originMarker = L.marker([S.from.lat, S.from.lon], { icon: L.divIcon({ className: '', html: '<div class="origin"></div>', iconSize: [18, 18] }), title: S.from.name }).addTo(map);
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
  S.via.forEach(v => pts.push([v.lat, v.lon]));
  const o = origin(); if (o) pts.push([o.lat, o.lon]);
  if (!pts.length) return;
  map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [30, $('#top').getBoundingClientRect().height + 20], paddingBottomRight: [30, sheetPx() + 20], maxZoom: 16 });
}
function drawRoute() {
  routeLayer.clearLayers(); stopMarks = [];
  const it = current(); if (!it) return;
  const dark = isDark();
  for (const l of it.legs) {
    if (l.walk) { L.polyline(l.pts, { color: dark ? '#cfd5df' : '#5b6270', weight: 5, dashArray: '1 10', lineCap: 'round', opacity: .9 }).addTo(routeLayer); continue; }
    L.polyline(l.pts, { color: dark ? '#000' : '#fff', weight: 11, opacity: .85, lineCap: 'round', lineJoin: 'round' }).addTo(routeLayer);
    L.polyline(l.pts, { color: l.color, weight: 7, lineCap: 'round', lineJoin: 'round' }).addTo(routeLayer);
    // 지나가는 정류장: 작은 점. 누르면 이름이 보인다
    (l.intermediateStops || []).forEach((st, j) => {
      const m = L.circleMarker([st.lat, st.lon], { radius: 5, color: l.color, weight: 3, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(esc(st.name), { direction: 'top', offset: [0, -6] }).addTo(routeLayer);
      stopMarks.push({ m, along: l.stopAlong?.[j] ?? l.d0, leg: l, name: st.name, st });
      if (st.closed) m.setStyle({ color: '#E5484D', fillColor: '#ddd', dashArray: '2 3', radius: 5 }).setTooltipContent(esc(st.name) + ' · 우회로 안 섬');
    });
    L.marker(l.pts[0], { icon: L.divIcon({ className: '', html: `<div class="stopdot" style="--c:${l.color}"></div>`, iconSize: [16, 16] }), title: l.from.name + ' 승차' }).bindTooltip(esc(l.from.name) + ' 승차', { direction: 'top', offset: [0, -8] }).addTo(routeLayer);
    L.marker(l.pts[l.pts.length - 1], { icon: L.divIcon({ className: '', html: `<div class="stopdot off" style="--c:${l.color}"></div>`, iconSize: [16, 16] }), title: l.to.name + ' 하차' }).bindTooltip(esc(l.to.name) + ' 하차', { direction: 'top', offset: [0, -8] }).addTo(routeLayer);
  }
  for (const l of it.legs) if (l.dis?.alt) { const ll = l.pts[0] && pointAt(l, l.dis.alt.along); if (ll) L.marker(ll, { icon: L.divIcon({ className: '', html: `<div class="stopdot off alt" style="--c:${l.color}"></div>`, iconSize: [18, 18] }), zIndexOffset: 500 }).bindTooltip('우회 · 여기서 내려요: ' + esc(l.dis.alt.name), { direction: 'top', offset: [0, -8], permanent: true }).addTo(routeLayer); }
  if (live) markStops(live.last);
}
// 경로 위 거리(along)에 있는 점
function pointAt(l, along) { for (let i = 1; i < l.pts.length; i++) if (l.cum[i] >= along) { const t = (along - l.cum[i - 1]) / ((l.cum[i] - l.cum[i - 1]) || 1); return [l.pts[i - 1][0] + t * (l.pts[i][0] - l.pts[i - 1][0]), l.pts[i - 1][1] + t * (l.pts[i][1] - l.pts[i - 1][1])]; } return l.pts[l.pts.length - 1]; }
let stopMarks = [];
// 안내 중: 지난 정류장은 흐리게, 다음 정류장은 크게 이름과 함께
function markStops(along) {
  const dark = isDark(), next = stopMarks.find(s => !s.st.closed && s.along > along + 30 && along >= s.leg.d0 - 1);
  for (const s of stopMarks) {
    if (s.st.closed) continue;
    const past = s.along <= along + 30, isNext = s === next;
    s.m.setStyle({ radius: isNext ? 8 : past ? 4 : 5, color: past ? (dark ? '#6b7280' : '#a7adb8') : s.leg.color, fillColor: isNext ? s.leg.color : '#fff', weight: isNext ? 4 : 3 });
    if (isNext) { s.m.bringToFront(); if (!s.m.isTooltipOpen()) s.m.openTooltip(); } else if (s.m.isTooltipOpen() && s.shown) s.m.closeTooltip();
    s.shown = isNext;
  }
  return next;
}

// ---------- 내 노선으로 가는 모든 길 ----------
// 1) 출발지·도착지 근처를 지나는 그 노선의 정류장 목록을 받고 2) 탈 정류장·내릴 정류장 짝마다
// "그 두 정류장을 거쳐서" 가는 길을 물어(같은 차를 계속 타도 되게) 3) 그 노선을 실제로 타는 길만 남긴다
const APIX = API.replace(/v1\/$/, '');
const pickedLine = () => S.stars.find(s => lineKey(s) === lineKey(S.pickLine || '')) || S.stars[0] || null;
const lineStore = (() => { try { return JSON.parse(localStorage.getItem('fbm.lines') || '{}'); } catch { return {}; } })();
async function getJ(url) {
  for (let t = 0; t < 3; t++) {
    if (t) await new Promise(r => setTimeout(r, 900 * t + Math.random() * 600));
    try { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch {}
  }
  return null;
}
async function pool(jobs, n) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; }
async function lineStops(name, places) {
  for (const p of places) {
    const ck = 'v2:' + lineKey(name) + '@' + p.lat.toFixed(2) + ',' + p.lon.toFixed(2);
    if (lineStore[ck]) return lineStore[ck].length ? lineStore[ck] : null;
    const j = await getJ(`${APIX}experimental/map/routes?zoom=16&min=${(p.lat - .0065).toFixed(4)},${(p.lon - .01).toFixed(4)}&max=${(p.lat + .0065).toFixed(4)},${(p.lon + .01).toFixed(4)}`);
    if (!j) continue;
    // 같은 방향(이 근처에서 지나는 첫·끝 정류장이 같은) 것끼리 묶고, 방향마다 정류장이 가장 많은 것 하나만 자세히 받는다
    const byDir = new Map();
    for (const r of j.routes || []) {
      if (!r.transitRoutes?.some(t => [t.shortName, t.longName].some(x => x && lineKey(x) === lineKey(name)))) continue;
      const sg = r.segments || [], k = sg.length ? (j.stops[sg[0].from]?.stopId + '>' + j.stops[sg[sg.length - 1].to]?.stopId) : r.routeIdx;
      if (!byDir.has(k) || byDir.get(k).numStops < r.numStops) byDir.set(k, r);
    }
    const rs = [...byDir.values()].sort((a, b) => b.numStops - a.numStops).slice(0, 6);
    if (!rs.length) { lineStore[ck] = []; continue; }
    const det = await pool(rs.map(r => () => getJ(`${APIX}experimental/map/route-details?routeIdx=${r.routeIdx}`)), 4);
    const pats = [], seen = new Set();
    for (const d of det) { const st = (d?.stops || []).map(s => ({ id: s.stopId, name: s.name, lat: s.lat, lon: s.lon })); if (st.length < 2) continue; const k = st[0].id + '>' + st[st.length - 1].id; if (!seen.has(k)) { seen.add(k); pats.push(st); } }
    if (!pats.length) continue;
    lineStore[ck] = pats;
    const keys = Object.keys(lineStore); for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete lineStore[k];
    try { localStorage.setItem('fbm.lines', JSON.stringify(lineStore)); } catch {}
    return pats;
  }
  return null;
}
const HUB = /station|stn\b|interchange|bus station|역|cross|junction|terminal/i;
let lineReq = 0;
async function loadLine() {
  const name = pickedLine(), o = origin(), d = S.to;
  if (!plans?.list || !name || !o || !d) return;
  if (plans.line?.name === name && (plans.line.loading || plans.line.list)) return;
  const id = ++lineReq, P = plans; P.line = { name, loading: true }; render();
  const done = line => { if (id !== lineReq || plans !== P) return; P.line = { name, ...line }; const L0 = listFor('mine'); if (S.mode === 'mine' && view === 'list') { selKey = L0[0]?.key ?? null; render(); drawRoute(); if (current()) fitRoute(); } };
  const mid = { lat: (o.lat + d.lat) / 2, lon: (o.lon + d.lon) / 2 };
  const pats = await lineStops(name, [o, d, mid]);
  if (!pats) { done({ list: [], none: true }); return; }
  // 탈 곳: 출발지에서 가까운 정류장 둘, 내릴 곳: 그 뒤 정류장 중 도착지에서 가까운 둘 (도착지에 실제로 가까워져야)
  const pairs = new Map(), D = (s, p) => hav([s.lat, s.lon], [p.lat, p.lon]);
  for (const st of pats) {
    const bs = st.map((s, i) => i).sort((a, b) => D(st[a], o) - D(st[b], o)).slice(0, 2);
    for (const b of bs) {
      const after = st.map((s, i) => i).filter(i => i > b && D(st[i], d) < D(st[b], d) - 300);
      // 도착지에서 가까운 정류장 둘 + 중간에 갈아타기 좋은 큰 역(예: 1번 → King's Cross에서 63번) 넷
      const nearD = [...after].sort((x, y) => D(st[x], d) - D(st[y], d)).slice(0, 2);
      const hubs = after.filter(i => HUB.test(st[i].name) && !nearD.includes(i)).sort((x, y) => D(st[x], d) - D(st[y], d)).slice(0, 4);
      for (const a of [...nearD, ...hubs]) { const k = st[b].id + ',' + st[a].id; if (!pairs.has(k)) pairs.set(k, { k, hub: hubs.includes(a), cost: D(st[b], o) + D(st[a], d) }); }
    }
  }
  const all = [...pairs.values()].sort((a, b) => a.cost - b.cost);
  const top = [...all.filter(x => !x.hub).slice(0, 4), ...all.filter(x => x.hub).slice(0, 6)];
  if (!top.length) { done({ list: [], none: true }); return; }
  const W = P.W, t = W?.t ?? Date.now(), arrive = W?.type === 'arrive';
  // 버스 노선이면 버스로만 이어 가는 길도 묻는다 (안 그러면 King's Cross에서 63번 대신 늘 지하철이 나온다)
  const isBusLine = /^[A-Z]{0,2}\d{1,3}[A-Z]?$/i.test(name.trim());
  const qs = top.flatMap(pr => [[pr, ''], ...(isBusLine ? [[pr, BUSQ(P.korea)]] : [])]);
  const res = await pool(qs.map(([pr, q]) => () => getJ(`${API}plan?fromPlace=${ll5(o)}&toPlace=${ll5(d)}&numItineraries=5&timetableView=false&time=${new Date(t).toISOString()}${arrive ? '&arriveBy=true' : ''}&via=${encodeURIComponent(pr.k)}&viaMinimumStay=0,0&maxPreTransitTime=1800&maxPostTransitTime=1800${q}`)), 3);
  const seen = new Map();
  for (const it of res.flatMap(j => j?.itineraries || [])) { const k = sigOf(it); if (!seen.has(k)) seen.set(k, prep(it, o, P.korea, 'L' + k)); }
  let list = [...seen.values()].filter(i => i.e > Date.now() - 60000 && i.transit.some(l => lineKey(l.name) === lineKey(name)));
  // 너무 돌아가는 길(가장 빠른 것보다 45분 넘게 늦음)은 뺀다
  const busOnly = i => i.transit.every(l => l.k === 'bus'), best = Math.min(...list.map(i => i.e)), bestBus = Math.min(...list.filter(busOnly).map(i => i.e));
  list = list.filter(i => i.e <= (busOnly(i) ? bestBus : best) + 45 * 60000);
  done({ list });
  Promise.all([annotateDis(list), annotateCrowd(list)]).then(() => { if (id === lineReq && S.mode === 'mine') render(); });
}
function linePickBar() {
  const sel = pickedLine();
  return `<div class="linepick">${S.stars.map(s => `<button class="chip" data-pickline="${esc(s)}" aria-pressed="${lineKey(s) === lineKey(sel || '')}">${esc(s)}</button>`).join('')}<button class="chip" data-act="settings">${ICON.plus}노선</button></div>`;
}

// ---------- 경로 찾기 ----------
const MODES = [['fast', '최단'], ['few', '쉬운 길'], ['rail', '지하철·기차'], ['bus', '버스'], ['mine', '내 노선']];
let plans = null, selKey = null, view = 'list', reqId = 0, live = null;
const RAILQ = korea => '&transitModes=SUBWAY,METRO,RAIL,REGIONAL_RAIL,REGIONAL_FAST_RAIL,SUBURBAN,HIGHSPEED_RAIL,LONG_DISTANCE' + (korea ? '' : ',TRAM');
const BUSQ = korea => '&transitModes=BUS,COACH' + (korea ? ',TRAM' : '');
const ll5 = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5);
const sigOf = it => it.legs.map(l => l.mode + (l.routeShortName || '') + l.startTime).join('|');
// 서버는 기본으로 15분 넘게 걷는 길을 빼서, 역까지 조금 더 걸으면 한 번에 가는 쉬운 길을 놓친다.
// 그래서 20분까지 걷는 길, 갈아타지 않는 길(maxTransfers=1이 이 서버에선 '바로 가는 것만'), 철도만, 버스만을 함께 묻는다
const LONGWALK = '&maxPreTransitTime=1200&maxPostTransitTime=1200';
// 버스 탭: 버스만으로 갈아타기 0~3번까지 각각 가장 좋은 길을 묻는다 (이 서버의 maxTransfers=k는 k-1번까지)
async function planRaw(a, b, t, korea, n = 5, arrive = false, busMore = false) {
  const base = `plan?fromPlace=${ll5(a)}&toPlace=${ll5(b)}&numItineraries=${n}&timetableView=false&time=${new Date(t).toISOString()}${arrive ? '&arriveBy=true' : ''}`;
  const got = await Promise.all([['all', ''], ['walk', LONGWALK], ['direct', LONGWALK + '&maxTransfers=1'], ['one', LONGWALK + '&maxTransfers=2'], ['rail', RAILQ(korea) + LONGWALK], ['bus', BUSQ(korea) + LONGWALK + '&maxTransfers=4'], ...(busMore ? [2, 3].map(m => ['bus' + m, BUSQ(korea) + LONGWALK + '&maxTransfers=' + m]) : [])].map(async ([k, q]) => {
    // 서버가 한꺼번에 많이 받으면 잠깐 거절한다: 조금 쉬었다가 두 번까지 다시 묻는다
    for (let tryN = 0; tryN < 3; tryN++) {
      if (tryN) await new Promise(r => setTimeout(r, 900 * tryN + Math.random() * 600));
      try { const r = await fetch(API + base + q); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); return [...(j.itineraries || []), ...(k === 'all' ? j.direct || [] : [])]; } catch {}
    }
    return null;
  }));
  if (got.every(x => !x)) return null;
  const seen = new Map();
  for (const it of got.flat().filter(Boolean)) { const k = sigOf(it); if (!seen.has(k)) seen.set(k, it); }
  return [...seen.values()];
}
async function plan() {
  const o = origin(), d = S.to;
  if (!o || !d) { plans = null; render(); return; }
  const prev = plans?.list?.length ? plans : null;
  const id = ++reqId; plans = { loading: true }; render();
  const busMore = S.mode === 'bus', korea = inKorea(o), pts = [o, ...S.via, d], W = whenNow(), arrive = W?.type === 'arrive' && !S.via.length, dep = W?.type === 'depart' ? W.t : null;
  // 구간마다 이어 붙인다. 경유지에서는 머무는 시간만큼 기다린 뒤 다음 구간을 찾는다
  let parts = [{ legs: [], e: dep ?? Date.now(), x: 0, start: null }];
  for (let k = 0; k + 1 < pts.length; k++) {
    const stay = k ? (pts[k].stay || 0) * 60000 : 0;
    const raw = await planRaw(pts[k], pts[k + 1], arrive ? W.t : Math.min(...parts.map(p => p.e)) + stay, korea, 5, arrive, busMore);
    if (id !== reqId) return;
    if (!raw) { if (prev) { plans = { ...prev, stale: true }; render(); drawRoute(); toast(navigator.onLine ? '경로 서버에 닿지 않아 마지막 경로를 보여 줘요' : '인터넷이 없어서 마지막으로 찾은 경로를 보여 줘요'); return; } plans = { error: true, offline: !navigator.onLine }; render(); return; }
    const next = [];
    for (const p of parts) {
      const ok = raw.filter(r => (!k || Date.parse(r.startTime) >= p.e + stay - 60000) && (!arrive || Date.parse(r.endTime) <= W.t + 60000) && (k || !dep || Date.parse(r.startTime) >= dep - 60000)).sort((a, b) => Date.parse(a.endTime) - Date.parse(b.endTime));
      // 가장 빠른 것, 환승 적은 것, 철도만·버스만 하나씩은 남겨 탭마다 고를 게 있게
      const keep = k ? [...new Set([ok[0], [...ok].sort((a, b) => a.transfers - b.transfers)[0], ok.find(r => onlyKind(r, korea, false)), ok.find(r => onlyKind(r, korea, true)), ...(busMore ? [1, 2, 3].map(x => ok.find(r => onlyKind(r, korea, true) && r.transfers === x)) : [])].filter(Boolean))] : ok;
      for (const r of keep) {
        const legs = r.legs.map((l, i) => i === 0 && k ? { ...l, viaBefore: { name: pts[k].name, stay: pts[k].stay || 0 } } : l);
        if (k && p.legs.length) { const last = p.legs[p.legs.length - 1]; p.legs[p.legs.length - 1] = { ...last, to: { ...last.to, name: pts[k].name } }; }
        next.push({ legs: [...p.legs, ...legs], e: Date.parse(r.endTime), x: p.x + (r.transfers ?? 0), start: p.start ?? r.startTime });
      }
    }
    parts = next.sort((a, b) => a.e - b.e).slice(0, busMore ? 30 : 12);
  }
  const seen = new Map();
  for (const p of parts) { const it = { legs: p.legs, startTime: p.start, endTime: p.legs[p.legs.length - 1]?.endTime || p.start, transfers: p.x }; const k = sigOf(it); if (!seen.has(k)) seen.set(k, prep(it, o, korea, k)); }
  // 더 늦게 닿고, 더 갈아타고, 더 걷는 경로는 고를 이유가 없으니 뺀다
  const all = [...seen.values()].filter(i => i.e > Date.now() - 60000);
  // 버스만·철도만·섞인 길은 서로 다른 선택이라 같은 종류끼리만 견준다
  const cls = i => !i.transit.length ? 'walk' : i.transit.every(l => l.k === 'bus') ? 'bus' : i.transit.some(l => l.k === 'bus') ? 'mix' : 'rail';
  // Google 지도처럼: 타는 노선 조합이 다르면 다른 길로 보여 주고, 같은 조합은 가장 빨리 닿는 것 하나에 다음 차 시각을 붙인다
  const bestBySeq = groupSeq(all);
  const far = (a, b) => b !== a && cls(a) === cls(b) && b.e <= a.e - 20 * 60000 && b.x <= a.x && b.walkM <= a.walkM + 60;
  const list = arrive ? all : bestBySeq.filter(a => !bestBySeq.some(b => far(a, b))).sort((a, b) => a.e - b.e).slice(0, 16);
  plans = { list, all, busMore, korea, at: Date.now(), o, d, W: arrive || dep ? W : null, line: null };
  const L0 = listFor(S.mode); selKey = L0[0]?.key ?? null; view = 'list';
  render(); drawRoute(); fitRoute();
  if (S.mode === 'mine') loadLine();
  const myId = reqId;
  Promise.all([annotateDis(plans.all), annotateCrowd(plans.all)]).then(() => { if (myId === reqId && plans?.list) { render(); drawRoute(); } });
}
const seqOf = i => i.transit.map(l => lineKey(l.name)).join('>') || 'walk'; // 같은 노선들을 타면 정류장이 조금 달라도 한 길로
function groupSeq(L) {
  const m = new Map();
  for (const i of [...L].sort((a, b) => a.e - b.e)) { const k = seqOf(i); if (!m.has(k)) { i.later = []; m.set(k, i); } else if (i.s > m.get(k).s + 60000) m.get(k).later.push(i.s); }
  for (const i of m.values()) i.later = [...new Set(i.later)].sort((a, b) => a - b).slice(0, 3);
  return [...m.values()];
}
const onlyKind = (r, korea, bus) => { const t = r.legs.filter(l => !/WALK|BIKE|CAR/.test(l.mode)); return t.length && t.every(l => (kindOf(l.mode, korea) === 'bus') === bus); };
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
  if (mode === 'bus') {
    // 갈아타기 3번까지. 같은 버스들을 타는 길은 가장 빨리 닿는 것 하나만
    const best = new Map();
    for (const i of (plans.all || plans.list)) if (i.transit.length && i.transit.length <= 4 && i.transit.every(l => l.k === 'bus')) { const k = i.transit.map(l => l.name).join('>'); if (!best.has(k) || best.get(k).e > i.e) best.set(k, i); }
    L = [...best.values()];
  }
  if (mode === 'mine') {
    const sel = pickedLine(), has = i => i.transit.some(l => lineKey(l.name) === lineKey(sel || ''));
    L = sel ? groupSeq([...(plans.all || L).filter(has), ...(plans.line?.name === sel ? plans.line.list || [] : [])]) : [];
  }
  return L.sort(mode === 'few' ? easier : plans.W?.type === 'arrive' ? (a, b) => b.s - a.s || a.e - b.e : (a, b) => a.e - b.e);
}
// 쉬운 길: 덜 갈아타고, 그다음 도착 시각에 걷는 시간을 한 번 더 얹은 값이 작은 순 (걷기를 두 배로 힘들게 친다)
const effort = i => i.e + i.walkM / 80 * 60000;
const easier = (a, b) => a.x - b.x || effort(a) - effort(b);
function easiest(L) { return [...L].sort(easier)[0];
}
const current = () => live?.it ?? (plans?.list ? [...plans.list, ...(plans.line?.list || []), ...(plans.all || [])].find(i => i.key === selKey) : null) ?? null;

// ---------- 예상 요금 (교통카드·비접촉 결제 기준, 2025년 요금표로 어림한다) ----------
const near = (p, lat, lon, km) => p && hav([p.lat, p.lon], [lat, lon]) < km * 1000;
const money = (v, c) => new Intl.NumberFormat(undefined, { style: 'currency', currency: c, maximumFractionDigits: c === 'KRW' ? 0 : 2 }).format(v);
// 시간 창(분) 안에 다시 타면 한 번으로 세는 요금 횟수
const windows = (legs, min) => { let n = 0, first = -Infinity; for (const l of legs) if (l.s - first > min * 60000) { n++; first = l.s; } return n; };
// 경유지에서 머물면 새 여정이라 구간마다 따로 센다
function fareOf(it) {
  const segs = [[]]; for (const l of it.legs) { if (l.viaBefore) segs.push([]); segs[segs.length - 1].push(l); }
  const fs = segs.map(legs => fareSeg(legs.filter(l => !l.walk), it)).filter(Boolean);
  return fs.length ? { v: fs.reduce((a, f) => a + f.v, 0), c: fs[0].c } : null;
}
function fareSeg(T, it) {
  const o = plans?.o; if (!T.length || !o) return null;
  it = { s: T[0].s };
  const isBus = l => l.k === 'bus' || l.k === 'tram', bus = T.filter(isBus), rail = T.filter(l => !isBus(l));
  const railKm = rail.reduce((a, l) => a + (l.d1 - l.d0), 0) / 1000, km = T.reduce((a, l) => a + (l.d1 - l.d0), 0) / 1000;
  if (inLondon(o)) {
    // 버스·트램 £1.75, 1시간 안 갈아타기 무료(Hopper). 지하철은 거리로 존을 어림한다
    const d = new Date(it.s), wd = d.getDay() > 0 && d.getDay() < 6, h = d.getHours() + d.getMinutes() / 60, peak = wd && ((h >= 6.5 && h < 9.5) || (h >= 16 && h < 19));
    const tube = !rail.length ? 0 : railKm <= 5 ? (peak ? 2.9 : 2.8) : railKm <= 10 ? (peak ? 3.5 : 2.9) : railKm <= 16 ? (peak ? 3.9 : 3.2) : railKm <= 24 ? (peak ? 4.6 : 3.4) : (peak ? 5.8 : 3.9);
    return { v: windows(bus, 60) * 1.75 + tube, c: 'GBP' };
  }
  if (near(o, 48.8566, 2.3522, 45)) return { v: (rail.length ? 2.5 : 0) + (bus.length ? 2 : 0), c: 'EUR' };   // 메트로·RER 표, 버스·트램 표
  if (near(o, 50.8503, 4.3517, 20)) return { v: windows(T, 60) * 2.6, c: 'EUR' };                              // STIB 1시간
  if (near(o, 40.7128, -74.006, 40)) return { v: windows(T, 120) * 2.9, c: 'USD' };                            // MTA, 2시간 갈아타기
  if (inKorea(o)) {
    // 수도권 통합요금: 기본 버스 1,500·지하철 1,550원(10 km까지), 50 km까지 5 km마다, 그 뒤 8 km마다 100원
    const base = Math.max(bus.length ? 1500 : 0, rail.length ? 1550 : 0), extra = km <= 10 ? 0 : Math.ceil((Math.min(km, 50) - 10) / 5) * 100 + (km > 50 ? Math.ceil((km - 50) / 8) * 100 : 0);
    return { v: base + extra, c: 'KRW' };
  }
  return null;
}
const fareTxt = it => { const f = fareOf(it); return f ? '약 ' + money(f.v, f.c) : ''; };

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

// ---------- 내릴 곳·갈아탈 곳 알림 ----------
// iPhone Safari는 진동을 지원하지 않아, 소리·음성·화면 알림을 함께 쓴다. 소리와 음성은 사용자가 버튼을 누를 때 먼저 깨워 둬야 나온다
let actx = null;
function primeAlerts() {
  if (!S.alerts) return;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch {}
  try { const u = new SpeechSynthesisUtterance('안내를 시작해요'); u.lang = 'ko-KR'; u.volume = .6; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {}
  if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
}
function beep() {
  if (!actx) return;
  try { actx.resume?.(); const t0 = actx.currentTime;
    [0, .28].forEach((d, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = i ? 1046 : 784;
      g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(.35, t0 + d + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + d + .25);
      o.connect(g).connect(actx.destination); o.start(t0 + d); o.stop(t0 + d + .26); }); } catch {}
}
function fireAlert(key, title, say) {
  if (!live || live.fired.has(key)) return;
  live.fired.add(key);
  live.banner = { title, until: Date.now() + 15000 };
  if (!S.alerts) return;
  navigator.vibrate?.([400, 150, 400]);
  beep();
  try { const u = new SpeechSynthesisUtterance(say); u.lang = 'ko-KR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {}
  if (document.hidden && window.Notification?.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification('ForBetterMove', { body: title, tag: 'fbm-alert', renotify: true, icon: 'icon-180.png' })).catch(() => {});
}
// 타고 있는 구간에서: 내릴 곳 한 정거장 전, 그리고 거의 다 왔을 때
// ---------- 지하철·기차에서 내린 뒤 나갈 출구 (OpenStreetMap 역 출구 + 걸어갈 방향) ----------
const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
// 역 출구는 잘 바뀌지 않으니 이 기기에 기억해 두고, 한 경로의 역들을 한 번에 묻는다 (서버가 붐벼서 느릴 때가 많다)
const EXK = 'fbm.exits';
let exitStore; try { exitStore = JSON.parse(localStorage.getItem(EXK) || '{}'); } catch { exitStore = {}; }
const skey = p => p[0].toFixed(4) + ',' + p[1].toFixed(4);
async function fetchExits(pts) {
  const need = pts.filter(p => !(skey(p) in exitStore));
  if (need.length) {
    const q = `[out:json][timeout:25];(${need.map(p => `node(around:250,${p[0].toFixed(5)},${p[1].toFixed(5)})[railway~"^(subway_entrance|train_station_entrance)$"];`).join('')});out 300;`;
    let els = null;
    for (const h of OVERPASS) { try {
      const r = await fetch(h, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout?.(28000) });
      if (!r.ok) continue; els = (await r.json()).elements || []; break;
    } catch {} }
    if (!els) return pts.map(p => exitStore[skey(p)] || null);
    for (const p of need) exitStore[skey(p)] = els.filter(e => hav(p, [e.lat, e.lon]) < 250).map(e => ({ lat: e.lat, lon: e.lon, ref: e.tags?.ref || '', name: e.tags?.name || '' }));
    const ks = Object.keys(exitStore); for (const k of ks.slice(0, Math.max(0, ks.length - 300))) delete exitStore[k];
    try { localStorage.setItem(EXK, JSON.stringify(exitStore)); } catch {}
  }
  return pts.map(p => exitStore[skey(p)] || null);
}
const DIR8 = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
const bearing = (a, b) => { const y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R); return (Math.atan2(y, x) / R + 360) % 360; };
const dir8 = (a, b) => DIR8[Math.round(bearing(a, b) / 45) % 8] + '쪽';
async function annotateExits(it) {
  if (!it) return false;
  // 출구가 필요한 곳: 지하철·기차에서 내려 목적지로 걷거나, 버스로 갈아타러 걷거나, 400 m 넘게 걸을 때 (역 안 갈아타기는 뺀다)
  const legs = it.legs.map((l, i) => ({ l, i, w: it.legs[i + 1], nx: it.legs[i + 2] })).filter(({ l, i, w, nx }) => !l.walk && !l.exitDone && !['bus', 'tram', 'ferry'].includes(l.k)
    && w?.walk && w.pts?.length && (i + 1 === it.legs.length - 1 || ['bus', 'tram'].includes(nx?.k) || (w.distance || 0) > 400));
  if (!legs.length) return false;
  const st = legs.map(({ l }) => l.pts[l.pts.length - 1]), all = await fetchExits(st);
  legs.forEach(({ l, i, w }, j) => {
    l.exitDone = true;
    const s0 = st[j], aim = w.pts.find(p => hav(s0, p) > 150) || w.pts[w.pts.length - 1], end = w.pts[w.pts.length - 1];
    const ex = (all[j] || []).filter(e => hav(s0, [e.lat, e.lon]) < 220), score = e => hav([e.lat, e.lon], aim) + .5 * hav([e.lat, e.lon], end);
    const e = ex.length ? ex.reduce((a, b) => score(b) < score(a) ? b : a) : null, korea = inKorea({ lat: s0[0], lon: s0[1] });
    const nm = !e ? '' : e.name ? (e.ref && !e.name.includes(e.ref) ? (korea ? `${e.ref}번 출구 · ` : `Exit ${e.ref} · `) : '') + e.name : e.ref ? (korea ? `${e.ref}번 출구` : `Exit ${e.ref}`) : '';
    const from = e ? [e.lat, e.lon] : s0;
    l.exit = { name: nm, dir: dir8(from, aim), m: Math.max(10, Math.round(hav(from, end) / 10) * 10), known: !!all[j] };
  });
  return true;
}
const exitTxt = l => !l.exit ? '' : l.exit.name ? `${l.exit.name} 쪽으로 나가세요 · 나와서 ${l.exit.dir}으로 ${dist(l.exit.m)}` : `역에서 나와 ${l.exit.dir}으로 걸어요 · ${dist(l.exit.m)}`;
function checkAlerts(st) {
  const { idx, along, off, it } = st, leg = it.legs[idx];
  if (off || !leg || leg.walk || along < leg.d0 - 5) return;
  const left = stopsLeft(leg, along), T = target(leg);
  const nxt = it.legs.slice(idx + 1).find(l => !l.walk), stop = offName(leg);
  if (along > T + 60) return;
  const then = nxt ? ` · ${nxt.name} 갈아타기` : '';
  const thenSay = nxt ? `. 내려서 ${nxt.name}${nxt.k === 'bus' ? '번 버스' : ''}로 갈아타세요` : '';
  const altSay = leg.dis?.alt ? '. 우회 운행이라 원래 정류장에 서지 않아요' : '';
  if (left <= 1 && T - along > 150) fireAlert('pre' + idx, `다음 정거장 ${stop}에서 내려요${then}`, `다음 정거장, ${stop}에서 내리세요${altSay}${thenSay}`);
  const ex = leg.exit ? (leg.exit.name ? `. 내려서 ${leg.exit.name.replace(/^Exit (\d+)/, '$1번 출구')} 쪽으로 나가세요` : `. 역에서 나와 ${leg.exit.dir}으로 가세요`) : '';
  if (T - along <= 150) { live.fired.add('pre' + idx); fireAlert('now' + idx, `지금 ${stop}에서 내려요${then}${leg.exit?.name ? ' · ' + leg.exit.name.split(',')[0] : ''}`, `이번 정거장, ${stop}입니다. 지금 내리세요${altSay}${thenSay}${ex}`); }
}

// ---------- 런던 우회 운행·정류장 폐쇄 (TfL 공개 API, 키 없이) ----------
const TFL = 'https://api.tfl.gov.uk/';
const tflCache = new Map();
async function tflGet(path, ttl = 300000) {
  const c = tflCache.get(path); if (c && Date.now() - c.t < ttl) return c.p;
  const pr = fetch(TFL + path, { signal: AbortSignal.timeout?.(10000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  tflCache.set(path, { t: Date.now(), p: pr }); return pr;
}
const nn = x => String(x || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// 이름이 같거나, 한쪽이 다른 쪽을 거의 다 덮을 때만 같은 정류장으로 본다 ('Perivale'과 'Perivale Lane'은 다르다)
const sameStop = (a, b) => { a = nn(a).replace(/\b(station|stn|bus station)\b/g, '').trim(); b = nn(b).replace(/\b(station|stn|bus station)\b/g, '').trim(); if (a.length < 4 || b.length < 4) return false; const [s, l] = a.length < b.length ? [a, b] : [b, a]; return a === b || (l.includes(s) && s.length / l.length >= .75); };
const atco = st => (String(st?.stopId || '').match(/(490[0-9A-Z]+)$/) || [])[1];
const tubeId = name => nn(name).replace(/ line$/, '').replace(/ /g, '-');
// 안내문에서 우회 경로·안 서는 정류장·대신 쓸 정류장을 뽑는다 (영어 원문은 그대로 보여 준다)
function parseDis(t) {
  const g = re => (t.match(re) || [])[1]?.trim();
  const list = x => x ? x.split(/,| and /i).map(y => y.replace(/\([^)]*\)/g, '').trim()).filter(Boolean) : [];
  return { via: g(/diverted[^.]*?\bvia ([^.]+)/i), not: list(g(/not serving (?:the )?stops?:? ([^.]+)/i)), range: (t.match(/stops? not served (?:from|between) (.+?) (?:to|and) (.+?)(?:\.|$)/i) || []).slice(1, 3),
    use: g(/\b(use (?:the )?(?:previous|next|nearby|alternative|temporary)[^.]*)/i), cut: g(/(?:curtailed to|terminating at|turned at|terminate at) '?([^'.]+)'?/i), towards: g(/towards ([A-Z][\w &']+?)(?: is| are|,|\.|$)/) };
}
let stopDis = null;
// ---------- 혼잡도: TfL 역 혼잡 (지하철·DLR·Overground·Elizabeth 역). 버스는 TfL이 공개하지 않는다 ----------
// percentageOfBaseline 1 = 그 역이 평소 가장 붐빌 때만큼
const naptan = st => { const m = String(st?.stopId || '').match(/9400(ZZ[A-Z]{5})/); return m && '940G' + m[1]; };
const CROWD = [[.3, '여유', 'calm'], [.6, '보통', 'mid'], [.9, '붐빔', 'busy'], [99, '매우 붐빔', 'full']];
const crowdLv = v => CROWD.find(c => v < c[0]);
function typAt(prof, t) {
  const ps = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
  const g = k => ps.find(p => p.type === k)?.value, day = String(g('weekday')).toUpperCase().slice(0, 3), m = +g('hour') * 60 + +g('minute');
  const dd = prof?.daysOfWeek?.find(x => x.dayOfWeek === day); if (!dd) return null;
  const toM = s => { const [h, mm] = s.split(':'); return +h * 60 + +mm; };
  const b = dd.timeBands?.find(b => { const [a, z] = b.timeBand.split('-').map(toM); return m >= a && m < (z || 1440); });
  return b ? b.percentageOfBaseLine : null;
}
async function annotateCrowd(list) {
  if (!list?.length || !inLondon(plans?.o)) return;
  const legs = list.flatMap(i => i.transit).filter(l => l.crowd === undefined);
  await Promise.all(legs.map(async l => {
    l.crowd = null; const id = naptan(l.from); if (!id) return;
    const [live, prof] = await Promise.all([tflGet(`crowding/${id}/Live`, 120000), tflGet(`crowding/${id}`, 6 * 3600000)]);
    const typ = typAt(prof, l.s), now = l.s - Date.now() < 20 * 60000 && live?.dataAvailable ? live.percentageOfBaseline : null;
    const v = now ?? typ; if (v == null) return;
    l.crowd = { v, live: now != null, typ };
  }));
}
const crowdTag = l => { const c = l.crowd; if (!c) return ''; const [, n, k] = crowdLv(c.v);
  return `<span class="crowd ${k}">${ICON.people}${esc(l.from.name.replace(/ (Underground |DLR |Rail )?Station$/i, ''))}역 · ${n}<small>${c.live ? '지금' : hm(l.s) + ' 평소'} 가장 붐빌 때의 ${Math.round(c.v * 100)}%</small></span>`; };
async function annotateDis(list) {
  if (!list?.length || !inLondon(plans?.o)) return;
  const legs = list.flatMap(i => i.transit).filter(l => !l.disDone);
  if (!legs.length) return;
  stopDis ??= tflGet('StopPoint/Mode/bus/Disruption', 600000).then(a => new Map((a || []).filter(d => /closure|closed/i.test(d.type + d.description)).map(d => [d.atcoCode, d])));
  const rail = tflGet('Line/Mode/tube,elizabeth-line,dlr,overground,tram/Status');
  const closedStops = await stopDis, railSt = await rail;
  await Promise.all(legs.map(async l => {
    l.disDone = true;
    if (l.k !== 'bus') {
      const st = (railSt || []).find(x => x.id === tubeId(l.name) || nn(x.name) === nn(l.name));
      const bad = st?.lineStatuses?.filter(s => s.statusSeverity !== 10) || [];
      if (bad.length) l.dis = { kind: 'rail', title: bad.map(s => s.statusSeverityDescription).join(' · '), texts: bad.map(s => s.reason).filter(Boolean) };
      return;
    }
    const ds = (await tflGet('Line/' + encodeURIComponent(nn(l.name).replace(/ /g, '')) + '/Disruption')) || [];
    const stops = [l.from, ...(l.intermediateStops || []), l.to];
    const closed = new Set(stops.map((st, i) => closedStops?.has(atco(st)) ? i : -1).filter(i => i >= 0));
    const texts = [], vias = [], uses = [];
    let other = false;
    for (const d of ds) {
      const t = d.description || ''; if (!t) continue;
      const P = parseDis(t);
      // 다른 방향 공지면 정류장 계산에는 쓰지 않는다
      const tw = nn(P.towards), hs = nn(l.headsign), wrongWay = tw && hs && !hs.includes(tw) && !tw.includes(hs) && !tw.split(' ').some(w => w.length > 3 && hs.split(' ').includes(w));
      texts.push(t); if (wrongWay) { other = true; continue; }
      if (P.via) vias.push(P.via); if (P.use) uses.push(P.use);
      stops.forEach((st, i) => { if (P.not.some(n => sameStop(n, st.name))) closed.add(i); });
      if (P.range.length === 2) { const a = stops.findIndex(st => sameStop(P.range[0], st.name)), b = stops.findIndex(st => sameStop(P.range[1], st.name));
        if (a >= 0 || b >= 0) for (let i = Math.max(0, Math.min(a < 0 ? b : a, b < 0 ? a : b)); i <= Math.max(a, b); i++) closed.add(i); }
      if (P.cut) { const c = stops.findIndex(st => sameStop(P.cut, st.name)); if (c >= 0) for (let i = c + 1; i < stops.length; i++) closed.add(i); }
    }
    (l.intermediateStops || []).forEach((st, j) => { st.closed = closed.has(j + 1); });
    const last = stops.length - 1;
    let alt = null;
    if (closed.has(last)) for (let i = last - 1; i > 0; i--) if (!closed.has(i)) { alt = { name: stops[i].name, along: l.stopAlong[i - 1], walkM: hav([stops[i].lat, stops[i].lon], [l.to.lat, l.to.lon]) }; break; }
    if (closed.size || texts.length) l.dis = { kind: 'bus', title: closed.size ? `우회 운행 · 이 구간 ${closed.size}곳 안 섬` : other ? '반대 방향 우회 공지' : '운행 공지', texts, vias, uses, closedNames: [...closed].sort((a, b) => a - b).map(i => stops[i].name), boardClosed: closed.has(0), alt, other: other && !closed.size };
  }));
}
// 열린(서는) 정류장만 세서 내릴 곳까지 몇 정거장 남았나
const target = l => l.dis?.alt ? l.dis.alt.along : l.d1;
const offName = l => l.dis?.alt ? l.dis.alt.name : l.to.name;
const stopsLeft = (l, along) => (l.intermediateStops || []).filter((st, j) => !st.closed && l.stopAlong[j] > along + 30 && l.stopAlong[j] < target(l) - 30).length + 1;
function disBox(l) {
  const d = l.dis; if (!d) return '';
  const tfl = l.k === 'bus' ? `https://tfl.gov.uk/bus/route/${encodeURIComponent(nn(l.name).replace(/ /g, ''))}/` : 'https://tfl.gov.uk/tube-dlr-overground/status/';
  return `<div class="dis${d.other ? ' mild' : ''}"><b>${ICON.warn}${esc(d.title)}</b>
    ${d.vias?.length ? `<p><span>돌아가는 길</span>${d.vias.map(esc).join(' / ')}</p>` : ''}
    ${d.closedNames?.length ? `<p><span>안 서는 곳</span>${d.closedNames.map(esc).join(', ')}</p>` : ''}
    ${d.alt ? `<p class="alt"><span>여기서 내려요</span><b>${esc(d.alt.name)}</b> · 원래 내릴 ${esc(l.to.name)}까지 걸어서 ${dist(d.alt.walkM)}</p>` : d.closedNames?.length && l.dis.boardClosed ? '' : ''}
    ${d.boardClosed ? `<p class="alt"><span>타는 곳</span>${esc(l.from.name)} 정류장이 닫혔어요. 바로 앞이나 다음 정류장에서 타요</p>` : ''}
    ${d.uses?.length ? `<p><span>TfL 안내</span>${d.uses.map(esc).join(' / ')}</p>` : ''}
    ${d.texts.length ? `<details><summary>TfL 원문 보기</summary>${d.texts.map(t => `<p>${esc(t)}</p>`).join('')}</details>` : ''}
    <a class="btn small" href="${tfl}" target="_blank" rel="noopener">${ICON.map}TfL에서 노선 보기</a></div>`;
}

// ---------- 다녀온 기록: 어디서 출발해 어떻게 갔는지 ----------
function saveTrip() {
  if (!live || live.saved || !S.to) return; live.saved = true;
  const it = live.it;
  const rec = { at: Date.now(), from: live.fromP, to: plain(S.to), dur: Math.max(60000, Date.now() - live.t0), plan: it.e - it.s,
    legs: it.legs.map(l => l.walk ? { w: Math.max(1, Math.round((l.e - l.s) / 60000)) } : { k: l.k, name: l.name, color: l.color, a: l.from.name, b: offName(l), n: (l.intermediateStops || []).length + 1 }) };
  S.trips = [rec, ...(S.trips || [])].slice(0, 100); save();
}
const tripsTo = p => p ? (S.trips || []).filter(t => hav([t.to.lat, t.to.lon], [p.lat, p.lon]) < 120) : [];
const dday = t => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', weekday: 'short' }).format(t);
function tripRow(t, withTo) {
  const chips = t.legs.map(l => l.w ? `<span class="walkchip">${ICON.walk}${l.w}</span>` : `<span class="line" style="background:${l.color};color:${textOn(l.color)}">${ICON[l.k] || ICON.subway}${esc(l.name)}</span>`).join('<span class="sep">›</span>');
  return `<details class="trip"><summary><span class="tt"><b>${dday(t.at)} ${hm(t.at)}${withTo ? ' · ' + esc(t.to.name) : ''}</b><span>${esc(t.from?.name || '출발한 곳')}에서 출발 · ${dur(t.dur)}</span></span><span class="legs">${chips}</span></summary>
    <ol>${t.legs.map(l => l.w ? `<li>${ICON.walk}도보 ${l.w}분</li>` : `<li>${ICON[l.k] || ICON.subway}<b>${esc(l.name)}</b> ${esc(l.a)} 승차 → ${esc(l.b)} 하차 · ${l.n}정거장</li>`).join('')}</ol>
    <div class="btn-row"><button class="btn small" data-pick-to="${enc(t.to)}">${ICON.go}다시 이곳으로 길찾기</button></div></details>`;
}
function pastTrips(p, title) {
  const ts = tripsTo(p); if (!ts.length) return '';
  return `<div class="past"><b>${ICON.hist}${title || '지난번 이곳에 갈 때'} <small>${ts.length}번 다녀옴</small></b>${ts.slice(0, 3).map(t => tripRow(t)).join('')}</div>`;
}

// ---------- 실시간 이동 ----------
function startLive() {
  annotateExits(current());
  const it = current(); if (!it) return;
  const o = origin();
  live = { it, last: 0, fired: new Set(), banner: null, t0: Date.now(), fromP: o ? { name: S.from.type === 'here' ? '출발한 곳' : S.from.name, lat: +o.lat.toFixed(5), lon: +o.lon.toFixed(5) } : null }; follow = true;
  const lv = live;
  if (o && S.from.type === 'here') fetch(`${PHOTON}reverse?lat=${o.lat}&lon=${o.lon}&limit=1`).then(r => r.json()).then(j => { const f = j.features?.[0]; if (f && lv.fromP) lv.fromP.name = fromPhoton(f).name || lv.fromP.name; }).catch(() => {}); $('#locBtn').classList.add('on');
  primeAlerts();
  saveLive(); prefetchTiles(it);
  if (!here) toast('위치를 기다리는 중이에요');
  setSheet('mini'); render(); updateLive();
  if (here) map.setView([here.lat, here.lon], 16);
}
function stopLive() { try { localStorage.removeItem('fbm.live'); } catch {} if (live && here) { const st = liveState(); if (!st.wait && (st.pct >= 70 || st.endDist < 150)) saveTrip(); } live = null; follow = false; $('#locBtn').classList.remove('on'); $('#live').hidden = true; setSheet('half'); render(); fitRoute(); }
// 지하철 안처럼 위치·인터넷이 없을 때: 시간표(정류장 도착 시각)로 지금 어디쯤인지 어림한다
function schedAlong(it, now) {
  let pts = [];
  for (const l of it.legs) {
    pts.push([l.s, l.d0]);
    if (!l.walk) (l.intermediateStops || []).forEach((st, j) => { const t = Date.parse(st.arrival || st.departure || ''); if (t) pts.push([t, l.stopAlong?.[j] ?? l.d0]); });
    pts.push([l.e, l.d1]);
  }
  pts = pts.filter(p => p[0] && isFinite(p[1])).sort((a, b) => a[0] - b[0]);
  if (!pts.length || now <= pts[0][0]) return 0;
  for (let i = 1; i < pts.length; i++) if (now <= pts[i][0]) { const [t0, a0] = pts[i - 1], [t1, a1] = pts[i]; return a0 + (a1 - a0) * ((now - t0) / ((t1 - t0) || 1)); }
  return it.len;
}
function ptAlong(it, along) { const l = it.legs.find(l => along <= l.d1 + 1) || it.legs[it.legs.length - 1]; return pointAt(l, Math.min(Math.max(along, l.d0), l.d1)); }
// 안내 중인 경로를 이 기기에 저장: 지하에서 페이지가 다시 열려도 인터넷 없이 이어서 안내한다
function saveLive() { try { localStorage.setItem('fbm.live', JSON.stringify({ it: live.it, t0: live.t0, fromP: live.fromP, korea: plans?.korea })); } catch {} }
function restoreLive() {
  try {
    const x = JSON.parse(localStorage.getItem('fbm.live') || 'null'); if (!x?.it || !S.to) return false;
    if (Date.now() > x.it.e + 30 * 60000) { localStorage.removeItem('fbm.live'); return false; }
    const it = x.it; it.transit = it.legs.filter(l => !l.walk);
    plans = { list: [it], all: [it], at: Date.now(), o: origin() || S.from, d: S.to, korea: x.korea, stale: true }; selKey = it.key; view = 'detail';
    live = { it, last: 0, fired: new Set(), banner: null, t0: x.t0, fromP: x.fromP }; follow = true;
    setSheet('mini'); render(); drawRoute(); updateLive(); $('#locBtn').classList.add('on');
    return true;
  } catch { return false; }
}
// 경로 둘레 지도 조각을 미리 받아 둔다 (지하·인터넷 없는 곳에서도 지도가 보이게). 한 번에 160장까지
function prefetchTiles(it) {
  const sw = navigator.serviceWorker?.controller; if (!sw) return;
  const set = new Set(), tile = (lat, lon, z) => { const n = 2 ** z, x = Math.floor((lon + 180) / 360 * n), y = Math.floor((1 - Math.log(Math.tan(lat * R) + 1 / Math.cos(lat * R)) / Math.PI) / 2 * n); return `${z}/${x}/${y}`; };
  for (const z of [14, 15, 16]) for (const l of it.legs) { let last = null; for (const p of l.pts) { if (last && hav(last, p) < (z === 16 ? 150 : 400)) continue; last = p; set.add(tile(p[0], p[1], z)); } }
  if (S.to) for (const z of [16, 17]) set.add(tile(S.to.lat, S.to.lon, z));
  sw.postMessage({ type: 'tiles', urls: [...set].slice(0, 160).map(t => `https://tile.openstreetmap.org/${t}.png`) });
}
function liveState() {
  const it = live.it, now = Date.now();
  const fresh = here && now - hereAt < 45000 && (acc ?? 0) < 250;
  const sched = schedAlong(it, now);
  if (!fresh && !here && sched <= 0) return { wait: true };
  let along, off = false, est = false;
  if (fresh) {
    const pr = projectOn([here.lat, here.lon], it.legs);
    off = pr.d > 300; along = pr.along;
    if (live.est && !off) { live.last = along; live.manual = 0; } // 위치가 돌아오면 추정 대신 실제 위치를 믿는다
    else if (!off) along = Math.max(along, live.last - 80);   // 뒤로 튀지 않게
    live.est = false;
  } else { along = Math.max(live.last, live.manual || 0, sched); est = true; live.est = true; }
  live.last = Math.max(live.last, along);
  const pos = fresh ? [here.lat, here.lon] : ptAlong(it, along);
  const endDist = hav(pos, [S.to.lat, S.to.lon]);
  const leftM = off ? endDist : Math.max(0, it.len - along);
  const total = Math.max(it.len, 1);
  const pct = endDist < 40 ? 100 : Math.max(0, Math.min(99, Math.round(along / total * 100)));
  const idx = Math.max(0, it.legs.findIndex(l => along >= l.d0 - 1 && along <= l.d1 + 1));
  return { pct, leftM, off, idx, along, endDist, now, it, est, pos };
}
function updateLive() {
  if (!live) return;
  const box = $('#live'); box.hidden = false;
  const st = liveState();
  if (st.wait) { box.innerHTML = `<div class="head"><span class="pct">–</span><span class="left">위치를 기다리는 중</span><button class="stop" data-act="stop">안내 끝</button></div><div class="bar"><i style="width:0"></i></div>`; return; }
  const { pct, leftM, off, idx, along, endDist, now, it, est, pos } = st, r = rough();
  checkAlerts(st);
  const bn = live.banner && live.banner.until > now ? `<div class="alertbar" role="alert">${ICON.bell}<b>${esc(live.banner.title)}</b></div>` : '';
  const leg = it.legs[idx];
  let big = '', txt = '', sub = '', link = '';
  if (endDist < 40) { big = '도착'; txt = esc(S.to.name) + '에 도착했어요'; saveTrip(); }
  else if (leg.walk) {
    const nxt = it.legs.slice(idx + 1).find(l => !l.walk);
    const wm = off ? hav(pos, nxt ? nxt.pts[0] : [S.to.lat, S.to.lon]) : Math.max(0, leg.d1 - along);
    const wmin = Math.max(1, Math.round(wm / 1.25 / 60));
    big = dist(wm, r);
    if (nxt) {
      const dep = mins(nxt.s - now);
      txt = `<b>${esc(nxt.from.name)}</b>까지 도보 ${r ? '약 ' : ''}${wmin}분`;
      sub = `${lineBadge(nxt, true)} ${hm(nxt.s)} 출발 · ${dep}분 후${wmin > dep ? ' · <b style="color:var(--pin)">서둘러요</b>' : ''}`;
      link = `<a class="btn" href="${gWalk(nxt.pts[0])}" target="_blank" rel="noopener">${ICON.walk}길안내</a>`;
    } else { txt = `<b>${esc(S.to.name)}</b>까지 도보 ${r ? '약 ' : ''}${wmin}분`; link = `<a class="btn" href="${gWalk([S.to.lat, S.to.lon])}" target="_blank" rel="noopener">${ICON.walk}길안내</a>`; }
  } else {
    const leftStops = stopsLeft(leg, along), T = target(leg);
    const nx = stopMarks.find(s => s.leg === leg && !s.st.closed && s.along > along + 30);
    if (leg.dis?.alt && along > T + 60) {
      // 우회로 일찍 내린 뒤: 원래 내릴 정류장 쪽으로 걸어간다
      const wm = hav(pos, [leg.to.lat, leg.to.lon]);
      big = dist(wm, r); txt = `<b>${esc(leg.to.name)}</b> 쪽으로 걸어가요`; sub = '우회 운행이라 한 정거장 먼저 내렸어요';
      link = `<a class="btn" href="${gWalk([leg.to.lat, leg.to.lon])}" target="_blank" rel="noopener">${ICON.walk}길안내</a>`;
    } else {
    big = leftStops + '정거장';
    txt = `${lineBadge(leg, true)} <b>${esc(offName(leg))}</b>에서 하차${leg.dis?.alt ? ` <span class="s" style="color:var(--pin)">${ICON.warn.replace('<svg', '<svg style="width:14px;height:14px;vertical-align:-2px"')} 우회 운행 · 원래 정류장 ${esc(leg.to.name)}에 안 서요</span>` : ''}`;
    sub = `${leftStops > 1 && nx ? `다음 정류장 <b style="display:inline">${esc(nx.name)}</b> · ` : leftStops === 1 ? `<b style="color:var(--pin)">${T - along <= 150 ? '지금 내려요' : '다음에 내려요'}</b> · ` : ''}${hm(leg.e)} 도착 예정 · ${mins(leg.e - now)}분 남음`;
    if (est && nx) link = `<button class="btn" data-act="atStop">${ICON.here}이번 역 도착</button>`;
    }
  }
  box.innerHTML = `<div class="head"><span class="pct">${pct}%</span><span class="left">${dist(leftM, r)} 남음 · ${hm(it.e)} 도착</span><button class="icon-btn bellbtn" data-act="alerts" aria-pressed="${S.alerts}" aria-label="내릴 곳 알림 ${S.alerts ? '켜짐' : '꺼짐'}">${S.alerts ? ICON.bell : ICON.belloff}</button><button class="stop" data-act="stop">안내 끝</button></div>${bn}
    <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="목적지까지 진행"><i style="width:${pct}%"></i></div>
    <div class="next"><span class="big">${big}</span><span class="txt">${txt}${sub ? `<span class="s">${sub}</span>` : ''}${off ? '<span class="s">경로에서 벗어났어요 · 직선거리로 계산 중</span>' : ''}${est ? `<span class="s esttag">${ICON.wifi}신호 없음 · 시간표로 어림 중${!leg.walk ? ' · 역에 서면 ‘이번 역 도착’을 눌러 맞춰요' : ''}</span>` : ''}</span>${link}</div>`;
  if (view === 'detail') document.querySelectorAll('.step').forEach((el, i) => el.classList.toggle('now', i === idx));
  markStops(along);
  if (est && follow) map.panTo(pos, { animate: true });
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
  $('#vias').innerHTML = S.via.map((v, i) => `<div class="row"><span class="dot via" aria-hidden="true"></span><span class="field" style="padding:0">${esc(v.name)}</span>
    <button class="stay" data-stay="${i}" aria-label="${esc(v.name)}에서 머무는 시간 ${v.stay || 0}분, 바꾸기">${v.stay ? v.stay + '분' : '안 머묾'}</button>
    <button class="icon-btn" data-unvia="${i}" aria-label="경유지 ${esc(v.name)} 빼기">${ICON.x}</button></div>`).join('');
  $('#viaBtn').hidden = S.via.length >= 2;
  const Wn = whenNow();
  $('#modes').innerHTML = `<button class="chip when" data-act="when" aria-pressed="${!!Wn}">${ICON.clock.replace('<svg', '<svg style="width:16px;height:16px"')}${Wn ? esc(dayHm(Wn.t)) + (Wn.type === 'arrive' ? ' 도착' : ' 출발') : '지금 출발'}</button>` + MODES.map(([m, n]) => `<button class="chip" data-mode="${m}" aria-pressed="${S.mode === m}">${m === 'mine' ? ICON.star.replace('<svg', '<svg style="width:16px;height:16px"') : ''}${n}${m === 'mine' && S.stars.length ? ` <small>${esc(S.stars.slice(0, 3).join(' · '))}</small>` : ''}</button>`).join('');
  drawEnds();
}
// 귀여운 버스 그림 (빈 화면과 기다리는 동안)
const MASCOT = (bob, label) => `<svg class="mascot${bob ? ' bob' : ''}" viewBox="0 0 92 72" role="img" aria-label="${label || '버스'}"><g stroke="none"><rect x="6" y="6" width="80" height="52" rx="16" fill="currentColor"/><rect x="16" y="14" width="60" height="18" rx="7" fill="#fff" opacity=".92"/><circle cx="34" cy="42" r="3.4" fill="#23262F"/><circle cx="58" cy="42" r="3.4" fill="#23262F"/><circle cx="25" cy="47" r="4.5" fill="#FF8FA3" opacity=".75"/><circle cx="67" cy="47" r="4.5" fill="#FF8FA3" opacity=".75"/><circle cx="26" cy="61" r="7.5" fill="#23262F"/><circle cx="66" cy="61" r="7.5" fill="#23262F"/><circle cx="26" cy="61" r="2.6" fill="#fff"/><circle cx="66" cy="61" r="2.6" fill="#fff"/></g><path d="M41 47q5 4.5 10 0" stroke="#23262F" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;
const TOOLS = () => `<div class="tools"><button class="tool wide" data-setplace="place"><span>${ICON.find}</span><span class="wt">장소 찾기 · 메모<small>목적지로 정하지 않고 찾아서 정보 보고 메모 남기기</small></span></button><button class="tool wide" data-act="tour"><span>${ICON.tour}</span><span class="wt">여러 곳 들르기<small>${S.tour.stops.length ? `${S.tour.stops.length}곳 · 가장 좋은 순서 보기` : '가야 할 곳을 넣으면 가장 덜 걸리는 순서로'}</small></span></button><button class="tool" data-act="lines"><span>${ICON.subway}</span>지하철<br>노선도</button><button class="tool" data-act="meet"><span>${ICON.meet}</span>친구와<br>중간에서 만나기</button><button class="tool" data-food="${S.to ? 'to' : 'here'}"><span>${ICON.cafe}</span>${S.to ? '도착지' : '내'} 근처<br>카페·식당</button><button class="tool" data-act="loves"><span>${ICON.heart}</span>하트·가볼 곳<br>내 리뷰</button><button class="tool" data-act="notes"><span>${ICON.note}</span>장소 메모<br>화장실·와이파이</button></div>`;
function card(it, tag) {
  const total = it.e - it.s, now = Date.now();
  const parts = []; it.legs.forEach((l, i) => {
    if (l.walk) { if (l.e - l.s >= 120000 || i === 0) parts.push(`<span class="walkchip">${ICON.walk}${mins(l.e - l.s)}</span>`); }
    else parts.push(lineBadge(l));
    if (it.legs[i + 1]?.viaBefore) parts.push(`<span class="viachip" title="경유">${ICON.pin}</span>`);
  });
  const dep = mins(it.s - now), star = it.transit.some(isStar);
  return `<button class="route" data-key="${esc(it.key)}" aria-current="${it.key === selKey}">
    <div class="top"><span class="min">${dur(total)}</span><span class="when">${hm(it.s)} – ${hm(it.e)}</span>${tag ? `<span class="tag">${tag}</span>` : star ? '<span class="tag">★ 내 노선</span>' : ''}</div>
    <div class="legs">${parts.join('<span class="sep">›</span>')}</div>
    ${it.transit.some(l => l.dis && !l.dis.other) ? `<div class="diswarn">${ICON.warn}${it.transit.filter(l => l.dis && !l.dis.other).map(l => esc(l.name) + ' ' + esc(l.dis.alt ? '우회 · ' + l.dis.alt.name + '에서 하차' : l.dis.title)).join(' · ')}</div>` : ''}
    ${(() => { const c = it.transit.filter(l => l.crowd); if (!c.length) return ''; const w = c.reduce((a, b) => b.crowd.v > a.crowd.v ? b : a), [, n, k] = crowdLv(w.crowd.v); return `<div class="crowdline ${k}">${ICON.people}${esc(w.name)} 타는 역 사람 ${n}</div>`; })()}
    ${it.later?.length ? `<div class="nextdep">${ICON.clock}같은 길 다음 출발 ${it.later.map(hm).join(', ')}</div>` : ''}
    <div class="meta">${dep <= 0 ? '지금 출발' : dep > 90 ? dayHm(it.s) + ' 출발' : dep + '분 후 출발'} · ${it.transit.length ? '환승 ' + it.x + '회' : '걸어서만'} · 걷기 ${dist(it.walkM)}${fareTxt(it) ? ' · ' + fareTxt(it) : ''}</div>
  </button>`;
}
function detail(it) {
  const now = Date.now(), r = rough();
  const steps = it.legs.map((l, i) => {
    const via = l.viaBefore ? `<li class="step via"><span class="ic">${ICON.pin}</span><div><b>경유 · ${esc(l.viaBefore.name)}</b><span class="sub">${l.viaBefore.stay ? l.viaBefore.stay + '분 머물기 · ' : ''}${hm(l.s)}에 다시 출발</span></div></li>` : '';
    return via + stepOf(l, i);
  }).join('');
  function stepOf(l, i) {
    if (l.walk) {
      const to = i === it.legs.length - 1 ? S.to.name : l.to.name;
      return `<li class="step walk"><span class="ic">${ICON.walk}</span><div><b>도보 ${mins(l.e - l.s) || 1}분 · ${dist(l.distance || l.d1 - l.d0, r && i === 0)}</b>
        <span class="sub">${esc(to)}까지${i === 0 && it.legs[1] ? ` · ${hm(it.legs[1].s)} 출발` : ''}</span>
        <div class="act"><a class="btn small" href="${gWalk(l.pts[l.pts.length - 1])}" target="_blank" rel="noopener">${ICON.walk}걸어가는 길</a></div></div></li>`;
    }
    const n = (l.intermediateStops || []).length + 1;
    return `<li class="step" style="--c:${l.color}"><span class="ic" style="color:${textOn(l.color)}">${ICON[l.k] || ICON.subway}</span><div>
      <b>${lineBadge(l, true)} ${l.headsign ? esc(l.headsign) + ' 방면' : ''}</b>
      <span class="sub">${hm(l.s)} <b style="display:inline">${esc(l.from.name)}</b> 승차${l.realTime ? ' · 실시간' : ''}${l.s > now ? ` · ${mins(l.s - now)}분 후` : ''}</span>
      <span class="sub">${n}정거장 · ${dur(l.e - l.s)} · ${hm(l.e)} ${esc(l.to.name)} 하차</span>
      ${l.exit ? `<span class="exitline">${ICON.exit}${esc(exitTxt(l))}</span>` : ''}
      ${crowdTag(l)}${l.k === 'bus' && inLondon(plans?.o) ? '<span class="sub nocrowd">버스 안 혼잡도는 TfL이 공개하지 않아요</span>' : ''}
      ${disBox(l)}
      ${n > 1 ? `<details class="stops"><summary>지나가는 정류장 ${n - 1}곳</summary><ol>${l.intermediateStops.map(st => `<li${st.closed ? ' class="closed"' : ''}><span>${st.arrival ? hm(Date.parse(st.arrival)) : ''}</span>${esc(st.name)}${st.closed ? ' · 안 섬' : ''}</li>`).join('')}</ol></details>` : ''}
      <div class="act"><button class="btn small" data-star="${esc(l.name)}" aria-pressed="${isStar(l)}">${isStar(l) ? '★ 내 노선' : '☆ 내 노선에 담기'}</button></div></div></li>`;
  }
  return `<div class="detail">
    <button class="btn small" data-act="list">${ICON.back}다른 경로</button>
    <h3>${dur(it.e - it.s)} · ${hm(it.s)} – ${hm(it.e)}</h3>
    <div class="meta" style="color:var(--gray)">${it.transit.length ? '환승 ' + it.x + '회 · ' : ''}걷기 ${dist(it.walkM)} · 전체 ${dist(it.len)}</div>
    ${fareTxt(it) ? `<div class="fare">${ICON.coin}<b>${fareTxt(it)}</b><span>예상 요금 · 교통카드 기준이라 실제와 다를 수 있어요</span></div>` : ''}
    <div class="btn-row"><button class="btn go" data-act="live">${ICON.go}출발하기</button>
      <a class="btn" href="${plans?.korea ? kakao() : gTransit()}" target="_blank" rel="noopener">${ICON.map}${plans?.korea ? '카카오맵' : 'Google 지도'}</a></div>
    <ol class="steps">${steps}<li class="step end"><span class="ic">${ICON.pin}</span><div><b>${esc(S.to.name)}</b><span class="sub">${hm(it.e)} 도착</span></div></li></ol>
    ${pastTrips(S.to)}<div class="btn-row">${wantBtn(S.to, true)}<button class="btn" data-place="${enc(plain(S.to))}">${ICON.info}평점·리뷰·메뉴</button></div>${loveCard(S.to)}${memoCard(S.to)}
    <div class="btn-row"><button class="btn" data-food="to">${ICON.cafe}도착지 근처 카페·식당</button></div>
  </div>`;
}
function render() {
  renderTrip();
  const body = $('#sheetBody');
  const o = origin();
  if (!S.to) {
    const quick = [S.home && ['home', S.home], S.work && ['work', S.work], ...S.favs.map((f, i) => ['fav' + i, f])].filter(Boolean);
    body.innerHTML = `<div class="empty" style="padding-bottom:6px">${MASCOT(false)}<div class="say">어디로 갈까요?</div></div>
      <div class="hint">검색하거나 지도를 <b>길게 눌러</b> 골라요</div>
      <div class="stars" style="justify-content:center">${quick.map(([k, p]) => `<button class="chip" data-quick="${k}">${k === 'home' ? ICON.home : k === 'work' ? ICON.work : ICON.star}${esc(p.name)}</button>`).join('')}${S.home ? '' : `<button class="chip" data-setplace="home">${ICON.home}집 설정하기</button>`}</div>
      ${TOOLS()}`;
    return;
  }
  if (!o) {
    body.innerHTML = `<div class="empty">${MASCOT(!locErr)}<div class="say">${locErr ? esc(locErr) : '지금 어디 있는지 찾는 중'}</div>
      <div class="note">${locErr ? 'iPhone 설정 › 개인정보 보호 › 위치 서비스 › Safari 웹사이트에서 허용하거나, 출발지를 집이나 다른 장소로 바꾸세요.' : ''}</div>
      <button class="btn primary" data-act="pickFrom">출발지 고르기</button></div>`;
    return;
  }
  if (!plans || plans.loading) { body.innerHTML = `<div class="empty">${MASCOT(true)}<div class="say">길 찾는 중…</div></div>`; return; }
  if (plans.error) { body.innerHTML = `<div class="empty">${MASCOT(false)}<div class="say">${plans.offline ? '인터넷이 없어요 · 연결되면 다시 찾아요' : '경로 서버에 연결하지 못했어요'}</div><button class="btn primary" data-act="replan">${ICON.refresh}다시 시도</button></div>`; return; }
  if (view === 'detail' && current()) { const it = current(); body.innerHTML = detail(it); if (live) updateLive(); annotateExits(it).then(ch => { if (ch && view === 'detail' && current() === it) render(); }); return; }
  const L = listFor(S.mode), pick = S.mode === 'mine' ? linePickBar() : '';
  if (S.mode === 'mine' && plans.line?.loading && !L.length) { body.innerHTML = pick + `<div class="empty">${MASCOT(true)}<div class="say">${esc(pickedLine())}(으)로 가는 길을 모두 찾는 중…</div></div>`; return; }
  if (!L.length) {
    const why = { mine: S.stars.length ? `${pickedLine()}${plans.line?.none ? '은(는) 출발지·도착지 근처를 지나지 않아요' : '(으)로 갈 수 있는 길을 찾지 못했어요'}` : '타고 싶은 노선을 넣어 주세요. 경로의 노선을 누르거나 설정에서 추가해요', rail: '지하철·기차로만 가는 경로가 없어요', bus: '버스로만 가는 경로가 없어요' }[S.mode] || '지금 갈 수 있는 경로가 없어요';
    body.innerHTML = pick + `<div class="empty">${MASCOT(false)}<div class="say">${esc(why)}</div><div class="btn-row"><button class="btn" data-mode="fast">최단 경로 보기</button>${S.mode === 'mine' ? '<button class="btn" data-act="settings">내 노선 편집</button>' : ''}</div></div>`;
    return;
  }
  const fastest = Math.min(...L.map(i => i.e));
  const easy = easiest(L), first = L.find(x => x.e === fastest);
  const W = plans.W, late = W?.type === 'arrive' ? L.reduce((a, b) => b.s > a.s ? b : a) : null;
  const tagOf = it => late ? (S.mode !== 'few' && it === late ? '제일 늦게 나가도 돼요' : it === easy && it !== late ? (it.x === 0 && it.transit.length ? '갈아타기 없음' : '쉬운 길') : '') : S.mode !== 'few' && it === first ? '가장 빠름' : it === easy && (S.mode === 'few' || it !== first) ? (it.x === 0 && it.transit.length ? '갈아타기 없음' : '쉬운 길') : '';
  const bar = !W ? '' : late ? `<div class="whenbar">${ICON.clock}<div><b>${esc(dayHm(W.t))}까지 도착</b><span>늦어도 <b>${hm(late.s)}</b>에 출발하세요${late.s > Date.now() ? ` · ${dur(late.s - Date.now())} 뒤` : ''} · ${hm(late.e)} 도착</span></div><button class="btn small" data-act="when">바꾸기</button></div>`
    : `<div class="whenbar">${ICON.clock}<div><b>${esc(dayHm(W.t))} 출발</b><span><b>${hm(fastest)}</b>쯤 도착해요 · ${dur(fastest - W.t)} 걸려요</span></div><button class="btn small" data-act="when">바꾸기</button></div>`;
  const offBar = !navigator.onLine || plans.stale ? `<div class="whenbar off">${ICON.wifi}<div><b>${navigator.onLine ? '경로 서버에 닿지 않아요' : '오프라인이에요'}</b><span>${mins(Date.now() - plans.at)}분 전에 찾은 경로예요. 시간은 시간표 기준이에요</span></div></div>` : '';
  body.innerHTML = pick + offBar + bar + (S.mode === 'mine' && plans.line?.loading ? `<div class="note" style="text-align:center;padding:4px 0 8px">${esc(pickedLine())}(으)로 가는 다른 길을 더 찾는 중…</div>` : '') + L.map(it => card(it, tagOf(it))).join('') +
    `<div class="note" style="display:flex;align-items:center;gap:8px;justify-content:center;padding:6px 0">${mins(Date.now() - plans.at)}분 전 검색 <button class="btn small" data-act="replan">${ICON.refresh}새로고침</button></div>` + TOOLS();
}

// ---------- 시트 ----------
function setSheet(s) {
  const el = $('#sheet'); el.classList.remove('full', 'mini'); if (s !== 'half') el.classList.add(s);
  el.dataset.s = s;
  requestAnimationFrame(() => setTimeout(() => document.documentElement.style.setProperty('--sheet-peek', sheetPx() + 'px'), 260));
}
$('#grip').onclick = () => { const s = $('#sheet').dataset.s || 'half'; setSheet(s === 'half' ? 'full' : s === 'full' ? 'mini' : 'half'); };

// ---------- 검색 ----------
let searchFor = 'to', qTimer = null, qId = 0, meetBack = false;
function fromPhoton(f) {
  const p = f.properties, [lon, lat] = f.geometry.coordinates;
  const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.postcode || p.city || '이름 없는 곳';
  const addr = [p.housenumber && p.name ? p.housenumber + ' ' + (p.street || '') : p.street, p.postcode && p.postcode !== name ? p.postcode : '', p.city || p.district, p.country].filter(Boolean).join(', ');
  const area = [...new Set([p.locality, p.district].filter(x => x && x !== name && x !== p.city))];
  return { name, addr, area, lat: +lat.toFixed(5), lon: +lon.toFixed(5) };
}
const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
// 한국어로 찾으면 해외 장소가 잘 안 나온다 (지도 데이터 이름이 영어·현지어). 자주 쓰는 말을 영어로 바꿔 한 번 더 찾는다
const KO_EN = [['킹스크로스', 'kings cross'], ['킹스 크로스', 'kings cross'], ['노팅힐', 'notting hill'], ['빅벤', 'big ben'], ['해리포터', 'harry potter'], ['대영박물관', 'british museum'], ['자연사박물관', 'natural history museum'], ['자연사 박물관', 'natural history museum'], ['과학박물관', 'science museum'], ['내셔널갤러리', 'national gallery'], ['런던아이', 'london eye'], ['런던 아이', 'london eye'], ['타워브리지', 'tower bridge'], ['타워 브리지', 'tower bridge'], ['런던탑', 'tower of london'], ['버킹엄', 'buckingham'], ['웨스트민스터', 'westminster'], ['세인트폴', 'st pauls'], ['피카딜리', 'piccadilly'], ['코벤트', 'covent'], ['옥스퍼드', 'oxford'], ['옥스포드', 'oxford'], ['리젠트', 'regent'], ['리전트', 'regent'], ['하이드', 'hyde'], ['캠든', 'camden'], ['소호', 'soho'], ['그리니치', 'greenwich'], ['버로우', 'borough'], ['버러', 'borough'], ['버몬지', 'bermondsey'], ['쇼디치', 'shoreditch'], ['워털루', 'waterloo'], ['빅토리아', 'victoria'], ['패딩턴', 'paddington'], ['유스턴', 'euston'], ['리버풀', 'liverpool'], ['카나리워프', 'canary wharf'], ['카나리 워프', 'canary wharf'], ['히드로', 'heathrow'], ['개트윅', 'gatwick'], ['스탠스테드', 'stansted'], ['브릭레인', 'brick lane'], ['첼시', 'chelsea'], ['켄싱턴', 'kensington'], ['나이츠브리지', 'knightsbridge'], ['해롯', 'harrods'], ['셀프리지', 'selfridges'], ['테이트', 'tate'], ['모던', 'modern'], ['스타벅스', 'starbucks'], ['맥도날드', 'mcdonalds'], ['버거킹', 'burger king'], ['테스코', 'tesco'], ['세인즈버리', 'sainsburys'], ['웨이트로즈', 'waitrose'], ['부츠', 'boots'], ['프렛', 'pret'], ['코스타', 'costa'], ['난도스', 'nandos'], ['프리마크', 'primark'], ['에펠탑', 'eiffel tower'], ['루브르', 'louvre'], ['개선문', 'arc de triomphe'], ['몽마르트', 'montmartre'], ['오르세', 'orsay'], ['샹젤리제', 'champs elysees'], ['그랑플라스', 'grand place'], ['오줌싸개', 'manneken pis'], ['파리', 'paris'], ['브뤼셀', 'brussels'], ['런던', 'london'], ['맨체스터', 'manchester'], ['에든버러', 'edinburgh'], ['박물관', 'museum'], ['미술관', 'gallery'], ['갤러리', 'gallery'], ['마켓', 'market'], ['시장', 'market'], ['공원', 'park'], ['가든', 'garden'], ['정원', 'garden'], ['광장', 'square'], ['스퀘어', 'square'], ['다리', 'bridge'], ['브리지', 'bridge'], ['궁전', 'palace'], ['성당', 'cathedral'], ['교회', 'church'], ['대학교', 'university'], ['대학', 'university'], ['병원', 'hospital'], ['도서관', 'library'], ['호텔', 'hotel'], ['공항', 'airport'], ['기차역', 'station'], ['역', 'station'], ['타워', 'tower'], ['극장', 'theatre'], ['서커스', 'circus'], ['거리', 'street'], ['스트리트', 'street'], ['카페', 'cafe'], ['식당', 'restaurant'], ['레스토랑', 'restaurant'], ['슈퍼', 'supermarket'], ['약국', 'pharmacy'], ['우체국', 'post office'], ['화장실', 'toilets']];
const koToEn = q => { let t = q; for (const [k, e] of KO_EN) t = t.split(k).join(' ' + e + ' '); t = t.replace(/\s+/g, ' ').trim(); return /[가-힣]/.test(t) ? '' : t; };
// 검색창 안내: 'near'로 근처 찾기
const photon = (q, bias) => fetch(`${PHOTON}api/?q=${encodeURIComponent(q)}&limit=10&lat=${bias.lat.toFixed(3)}&lon=${bias.lon.toFixed(3)}`).then(r => r.json()).then(j => (j.features || []).map(fromPhoton)).catch(() => null);
// Nominatim: 한국어 이름(name:ko)이 붙은 곳도 찾는다. 하루 사용 규칙(초당 1번)을 지키려고 필요할 때만 묻는다
const nomi = (q, bias, d = .6, bounded = 0) => { return fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=${bounded ? 20 : 8}&bounded=${bounded}&accept-language=ko,en&viewbox=${(bias.lon - d).toFixed(3)},${(bias.lat + d).toFixed(3)},${(bias.lon + d).toFixed(3)},${(bias.lat - d).toFixed(3)}`).then(r => r.ok ? r.json() : null)
  .then(a => a && a.map(e => ({ name: e.name || (e.display_name || '').split(',')[0], addr: (e.display_name || '').split(', ').slice(1, 4).join(', '), area: [...new Set([e.address?.neighbourhood, e.address?.quarter, e.address?.suburb].filter(Boolean))], lat: +(+e.lat).toFixed(5), lon: +(+e.lon).toFixed(5) }))).catch(() => null); };
// '카페 near Soho', 'restaurant in Camden', '소호 근처 카페', '버로우 주변 맛집' → 그곳 근처 추천
const KIND = [[/카페|커피|디저트|cafe|coffee|dessert/i, 'cafe', '카페'], [/식당|레스토랑|맛집|음식|밥집|먹을|브런치|restaurant|food|eat|dinner|lunch|brunch/i, 'restaurant', '식당']];
function parseNear(q) {
  let m = q.match(/^(.+?)\s+(?:near|around|in|nearby)\s+(.+)$/i), what, where;
  if (m) [, what, where] = m;
  else if ((m = q.match(/^(.+?)\s*(?:근처|주변|부근|인근)(?:에서|에|의)?\s+(.+)$/))) [, where, what] = m;
  else if ((m = q.match(/^(.+?)\s+(?:근처|주변|부근|인근)$/)) && KIND.some(([r]) => r.test(m[1]))) return null;
  if (!what || !where) return null;
  const k = KIND.find(([r]) => r.test(what));
  return { what: what.trim(), where: where.trim(), kind: k?.[1] || null, label: k?.[2] || what.trim() };
}
async function nearSearch(nr, bias, id, go) {
  const box = $('#results');
  const wq = /[가-힣]/.test(nr.where) && !inKorea(bias) ? koToEn(nr.where) || nr.where : nr.where;
  let places = (await photon(wq, bias)) || [];
  if (id !== qId) return;
  // 이름이 맞는 첫 결과 중 80 km 안의 것 (서버가 이미 가까운 순으로 준다)
  const c = places.find(p => hav([bias.lat, bias.lon], [p.lat, p.lon]) < 80000) || places[0];
  if (!c) { box.innerHTML = `<div class="loading">“${esc(nr.where)}”이(가) 어디인지 찾지 못했어요. 동네·역 이름이나 우편번호로 써 보세요</div>`; return; }
  const at = { name: c.name, addr: c.addr, lat: c.lat, lon: c.lon };
  if (nr.kind) {
    if (go) { $('#search').hidden = true; food.kind = nr.kind; openFood(at); return; }
    box.innerHTML = `<div class="group">${esc(c.name)} 근처 추천</div><div class="place"><button class="place" style="padding:0;min-height:0;flex:1" data-nearfood="${esc(JSON.stringify({ c: at, kind: nr.kind }))}"><span class="pi">${ICON[nr.kind === 'cafe' ? 'cafe' : 'food']}</span><span class="pt"><b>${esc(c.name)} 근처 ${nr.label} 추천 보기</b><span>${esc(c.addr || '')} · 가까운 곳, 새로 생긴 곳, 평점 좋은 곳</span></span></button></div>
      <div class="note" style="padding:12px 16px">다른 “${esc(nr.where)}”이면 동네·역 이름을 더 자세히 써 보세요.</div>`;
    return;
  }
  // 카페·식당이 아닌 것(펍, 약국, 서점…): 그곳 2 km 안에서 찾는다
  const wh = /[가-힣]/.test(nr.what) ? koToEn(nr.what) || nr.what : nr.what;
  await new Promise(r => setTimeout(r, 300)); if (id !== qId) return;
  const got = ((await nomi(wh, at, .02, 1)) || []).sort((a, b) => hav([at.lat, at.lon], [a.lat, a.lon]) - hav([at.lat, at.lon], [b.lat, b.lon]));
  if (id !== qId) return;
  box.innerHTML = got.length ? `<div class="group">${esc(c.name)} 근처 ${esc(nr.what)}</div>` + got.slice(0, 15).map(p => placeRow({ ...p, addr: dist(hav([at.lat, at.lon], [p.lat, p.lon])) + ' · ' + (p.addr || '') }, 'pin')).join('')
    : `<div class="loading">${esc(c.name)} 근처에서 “${esc(nr.what)}”을(를) 찾지 못했어요. 영어로 써 보세요 (예: pub near Soho)</div>`;
}
async function runSearch(q, go) {
  const id = ++qId, box = $('#results'); q = q.trim();
  if (!q) { box.innerHTML = savedList(); return; }
  box.innerHTML = '<div class="loading">찾는 중…</div>';
  const bias = here || origin() || { lat: map.getCenter().lat, lon: map.getCenter().lng };
  const nr = parseNear(q); if (nr) return nearSearch(nr, bias, id, go);
  const ko = /[가-힣]/.test(q), en = ko && !inKorea(bias) ? koToEn(q) : '';
  const jobs = [photon(q, bias)];
  if (en) jobs.push(photon(en, bias));
  if (POSTCODE.test(q)) jobs.unshift(fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(q)}`).then(r => r.json()).then(j => j.result ? [{ name: j.result.postcode, addr: [j.result.admin_ward, j.result.admin_district, j.result.country].filter(Boolean).join(', '), lat: j.result.latitude, lon: j.result.longitude }] : []).catch(() => []));
  let res = await Promise.all(jobs);
  if (id !== qId) return;
  // 가까운 결과가 적으면(특히 한국어로 찾을 때) Nominatim에도 묻는다
  const near = p => hav([bias.lat, bias.lon], [p.lat, p.lon]) < 80000;
  if (res.flat().filter(p => p && near(p)).length < 3) { await new Promise(r => setTimeout(r, 400)); if (id !== qId) return; res.push(await nomi(q, bias)); if (id !== qId) return; }
  if (res.every(x => x === null)) { box.innerHTML = '<div class="loading">검색 서버에 연결하지 못했어요. 잠시 뒤 다시 찾아 보세요</div>'; return; }
  // 같은 이름이 1.5 km 안에 또 나오면 한 번만, 가까운 곳(80 km 안)을 먼저
  const list = [];
  for (const p of res.flat().filter(Boolean)) if (!list.some(x => x.name.toLowerCase() === p.name.toLowerCase() && hav([x.lat, x.lon], [p.lat, p.lon]) < 1500)) list.push(p);
  const L2 = [...list.filter(near), ...list.filter(p => !near(p))].slice(0, 14);
  const hint = ko && !inKorea(bias) ? `<div class="note" style="padding:12px 16px">${L2.length ? '원하는 곳이 없으면' : '한국어 이름은 해외 지도에 없는 경우가 많아요.'} 영어 이름(예: Borough Market)이나 우편번호로 찾아 보세요.</div>` : '';
  box.innerHTML = (L2.length ? `<div class="group">검색 결과</div>` + L2.map(p => placeRow(p, 'pin')).join('') : '<div class="loading">찾은 곳이 없어요. 우편번호나 다른 이름으로 찾아 보세요</div>') + hint
    + `<div class="note" style="padding:4px 16px 16px"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}" target="_blank" rel="noopener">Google 지도에서 “${esc(q)}” 찾아보기</a></div>`;
}
// 어디 근처인지: 잘 알려진 동네(700 m 안) + 그곳의 작은 동네 이름 + 내 위치에서 거리
const AREAS = [['Soho', 51.5136, -0.1365], ['Covent Garden', 51.5117, -0.124], ['Mayfair', 51.5094, -0.1476], ['Marylebone', 51.519, -0.151], ['Fitzrovia', 51.5195, -0.138], ['Bloomsbury', 51.522, -0.125], ['Holborn', 51.5174, -0.12], ["King's Cross", 51.5308, -0.1238], ['Euston', 51.5282, -0.1337], ['Camden Town', 51.5392, -0.1426], ['Angel', 51.5322, -0.1058], ['Clerkenwell', 51.5235, -0.105], ['Shoreditch', 51.5265, -0.0786], ['Spitalfields', 51.5196, -0.0753], ['Whitechapel', 51.5195, -0.061], ['Bank', 51.5133, -0.0886], ["St Paul's", 51.5138, -0.0984], ['Tower Hill', 51.5098, -0.0766], ['London Bridge', 51.5051, -0.0865], ['Borough Market', 51.5055, -0.091], ['South Bank', 51.5055, -0.116], ['Waterloo', 51.5031, -0.1132], ['Westminster', 51.4995, -0.1248], ['Trafalgar Square', 51.508, -0.1281], ['Piccadilly Circus', 51.5101, -0.134], ['Leicester Square', 51.5103, -0.1301], ['Chinatown', 51.5116, -0.1312], ['Oxford Circus', 51.5152, -0.1419], ['Bond Street', 51.5142, -0.1494], ['Victoria', 51.4965, -0.1447], ['Knightsbridge', 51.5015, -0.1607], ['South Kensington', 51.4941, -0.1738], ['Chelsea', 51.4875, -0.1687], ['Notting Hill', 51.5094, -0.196], ['Paddington', 51.5154, -0.1755], ['Bayswater', 51.5122, -0.1879], ['Bermondsey', 51.498, -0.079], ['Elephant & Castle', 51.4946, -0.1005], ['Canary Wharf', 51.5054, -0.0235], ['Greenwich', 51.4826, -0.0077], ['Brixton', 51.4613, -0.1156], ['Clapham', 51.4618, -0.1384], ['Battersea', 51.479, -0.15], ['Hackney', 51.545, -0.0553], ['Dalston', 51.5465, -0.075], ['Peckham', 51.474, -0.069], ['Hampstead', 51.5566, -0.178], ['Stratford', 51.5416, -0.0033],
  ['Le Marais', 48.8590, 2.3620], ['Montmartre', 48.8867, 2.3431], ['Saint-Germain', 48.8540, 2.3330], ['Louvre', 48.8606, 2.3376], ['Champs-Élysées', 48.8698, 2.3075], ['Latin Quarter', 48.8493, 2.3470], ['Grand-Place', 50.8467, 4.3525], ['Sablon', 50.8400, 4.3560], ['Ixelles', 50.8330, 4.3660]];
function nearInfo(p) {
  if (!p || p.lat == null) return '';
  let best = null, bd = 700; for (const [n, la, lo] of AREAS) { const d = hav([p.lat, p.lon], [la, lo]); if (d < bd) { bd = d; best = n; } }
  const parts = [];
  if (best && best.toLowerCase() !== String(p.name).toLowerCase()) parts.push(best + ' 근처');
  for (const a of p.area || []) if (parts.length < 1 && !parts.some(x => x.toLowerCase().startsWith(a.toLowerCase())) && a.toLowerCase() !== String(p.name).toLowerCase()) parts.push(parts.length ? a : a + ' 근처');
  if (here) { const d = hav([here.lat, here.lon], [p.lat, p.lon]); if (d < 300000) parts.push('내 위치에서 ' + dist(d)); }
  return parts.join(' · ');
}
const isFav = p => S.favs.some(f => Math.abs(f.lat - p.lat) < 1e-4 && Math.abs(f.lon - p.lon) < 1e-4);
const enc = p => esc(JSON.stringify(p));
function placeRow(p, icon, noStar) {
  return `<div class="place"><button class="place" style="padding:0;min-height:0;flex:1" data-pick="${enc(p)}"><span class="pi">${ICON[icon]}</span><span class="pt"><b>${esc(p.name)}</b>${nearInfo(p) ? `<span class="nearline">${ICON.pin}${esc(nearInfo(p))}</span>` : ''}<span>${esc(p.addr || (p.lat.toFixed(4) + ', ' + p.lon.toFixed(4)))}</span>${loveOf(p)?.memo ? `<span class="memo-snip">${loveOf(p).sum?.by === 'ai' ? ICON.spark : ICON.note}${esc(loveOf(p).sum?.line || loveOf(p).memo.replace(/\s+/g, ' '))}</span>` : ''}</span></button>
    ${noStar ? '' : `<button class="icon-btn" data-place="${enc(plain(p))}" aria-label="${esc(p.name)} 평점·리뷰·메뉴 보기">${ICON.info}</button>${wantBtn(p)}<button class="star ${isFav(p) ? 'on' : ''}" data-fav="${enc(p)}" aria-label="${isFav(p) ? '즐겨찾기에서 빼기' : '즐겨찾기에 추가'}">${ICON.star}</button>`}</div>`;
}
function savedList() {
  let h = '';
  if (searchFor === 'from') h += `<div class="group">출발</div>` + `<div class="place"><button class="place" style="padding:0;min-height:0;flex:1" data-pick="here"><span class="pi">${ICON.here}</span><span class="pt"><b>현재 위치</b><span>${here ? '위치 확인됨' : locErr || '위치 확인 중'}</span></span></button></div>`;
  if (!['home', 'work'].includes(searchFor)) {
    h += `<div class="group">저장한 곳</div>`;
    h += S.home ? placeRow({ ...S.home }, 'home', true) : '';
    h += S.work ? placeRow({ ...S.work }, 'work', true) : '';
    h += S.favs.map(f => placeRow(f, 'star')).join('');
    if (S.recent.length) h += `<div class="group">최근</div>` + S.recent.map(f => placeRow(f, 'clock')).join('');
  }
  return h + `<div class="note" style="padding:16px">우편번호(예: SE1 9SG), 상호(예: Tate Modern), 건물 이름으로 찾을 수 있어요. “카페 near Soho”, “버로우 근처 맛집”처럼 쓰면 그곳 근처 추천을 보여 드려요. 지도를 길게 눌러 목적지를 고를 수도 있어요.</div>`;
}
function openSearch(forWhat) {
  searchFor = forWhat; $('#search').hidden = false; const q = $('#q'); q.value = '';
  q.placeholder = forWhat === 'place' ? '장소 찾기 · 카페, 가게, 건물, 우편번호' : forWhat === 'tour' ? '들를 곳 · 우편번호, 상호, 건물' : forWhat === 'via' ? '경유지 · 우편번호, 상호, 건물' : forWhat === 'friend' ? '친구가 있는 곳 · 역, 동네, 우편번호' : forWhat === 'note' ? '메모할 곳 · 카페, 가게 이름' : forWhat === 'love' ? '하트·리뷰할 곳 · 카페, 식당 이름' : forWhat === 'from' ? '출발지 · 우편번호, 상호, 건물' : forWhat === 'home' ? '집 주소 · 우편번호, 건물' : forWhat === 'work' ? '회사 · 우편번호, 상호, 건물' : '목적지 · 우편번호, 상호, 건물';
  $('#results').innerHTML = savedList(); setTimeout(() => q.focus(), 50);
}
$('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => runSearch(e.target.value), 350); });
$('#q').addEventListener('compositionend', e => { clearTimeout(qTimer); qTimer = setTimeout(() => runSearch(e.target.value), 350); });
$('#q').closest('form')?.addEventListener('submit', e => { e.preventDefault(); clearTimeout(qTimer); runSearch($('#q').value, true); $('#q').blur(); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { clearTimeout(qTimer); runSearch(e.target.value, true); e.target.blur(); } });
function pick(p) {
  $('#search').hidden = true;
  if (searchFor === 'home' || searchFor === 'work') { S[searchFor] = { ...p, name: searchFor === 'home' ? '집' : '회사', addr: p.addr || p.name }; save(); renderSettings(); $('#settings').hidden = false; toast((searchFor === 'home' ? '집' : '회사') + ' 위치를 저장했어요'); return; }
  if (searchFor === 'friend') { if (p === 'here') return; S.friend = p; save(); openMeet(); return; }
  if (searchFor === 'note') { if (p !== 'here') openNote(p); return; }
  if (searchFor === 'place') { if (p === 'here') return; S.recent = [p, ...S.recent.filter(r => r.name !== p.name)].slice(0, 8); save(); showPin(p); openPlace(p); return; }
  if (searchFor === 'love') { if (p !== 'here') openLove(p); return; }
  if (searchFor === 'tour') { if (p === 'here') { openTour(); return; } addTour(p); return; }
  if (searchFor === 'via') { if (p === 'here') return; S.via = [...S.via, { name: p.name, addr: p.addr, lat: p.lat, lon: p.lon, stay: 0 }].slice(0, 2); save(); renderTrip(); plan(); toast('경유지를 넣었어요'); return; }
  if (p !== 'here' && !['집', '회사'].includes(p.name)) { S.recent = [p, ...S.recent.filter(r => r.name !== p.name)].slice(0, 8); }
  if (searchFor === 'from') { S.from = p === 'here' ? { type: 'here' } : { type: 'place', ...p }; save(); plan(); if (meetBack) { meetBack = false; openMeet(); } else if (tourBack) { tourBack = false; tourChanged(); } }
  else setTo(p);
}
// 장소 찾기로 고른 곳: 목적지와 따로, 지도에 핀만 꽂는다
let findPin = null;
function showPin(p) { findPin?.remove(); findPin = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<div class="lovepin want">${ICON.find}</div>`, iconSize: [26, 26] }), title: p.name }).on('click', () => openPlace(p)).addTo(map); map.setView([p.lat, p.lon], Math.max(map.getZoom(), 16)); }
function setTo(p) { findPin?.remove(); findPin = null; S.to = p; save(); view = 'list'; if (live) stopLive(); renderTrip(); plan(); setSheet('half'); }

// ---------- 언제: 지금 출발 · 출발 시각 · 도착 시각 ----------
function whenNow() { const w = S.when; if (!w || w.type === 'now') return null; if (w.t < Date.now() - 5 * 60000) { S.when = null; save(); return null; } return w; }
const dayHm = t => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return hm(t); const tm = new Date(n); tm.setDate(n.getDate() + 1); return (d.toDateString() === tm.toDateString() ? '내일' : d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short' })) + ' ' + hm(t); };
const toInput = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
function openWhen() {
  const w = whenNow(), type = w?.type || 'depart', t = w?.t || Math.ceil((Date.now() + 30 * 60000) / 300000) * 300000;
  openTool('언제 가요?', `<div class="set-sec"><div class="seg" id="wType">${[['now', '지금 출발'], ['depart', '출발 시각'], ['arrive', '도착 시각']].map(([k, n]) => `<button data-wtype="${k}" aria-pressed="${(w ? type : 'now') === k}">${n}</button>`).join('')}</div>
    <label class="when-in"><span id="wLabel">${type === 'arrive' ? '이때까지 도착하고 싶어요' : '이때 출발해요'}</span><input type="datetime-local" id="whenIn" value="${toInput(t)}" step="300" aria-label="날짜와 시각"></label>
    <div class="tour-quick">${[['15', '15분 뒤'], ['30', '30분 뒤'], ['60', '1시간 뒤'], ['tom9', '내일 9시'], ['tom18', '내일 18시']].map(([k, n]) => `<button class="chip" data-wquick="${k}">${n}</button>`).join('')}</div>
    <p class="note">${S.via.length ? '경유지가 있으면 도착 시각 대신 출발 시각으로만 찾아요. ' : ''}도착 시각을 정하면 제때 닿는 경로 중 가장 늦게 나가도 되는 출발 시각을 알려 드려요. 출발 시각을 정하면 언제쯤 도착하는지 보여 드려요.</p>
    <div class="btn-row"><button class="btn go" data-act="whenApply">${ICON.clock}이 시각으로 찾기</button></div></div>`);
}
function whenApply() {
  const type = document.querySelector('#wType [aria-pressed=true]')?.dataset.wtype || 'now', t = Date.parse($('#whenIn').value);
  if (type !== 'now' && !(t > Date.now() - 5 * 60000)) { toast('지난 시각은 고를 수 없어요'); return; }
  S.when = type === 'now' ? null : { type: type === 'arrive' && S.via.length ? 'depart' : type, t }; save();
  $('#tool').hidden = true; renderTrip(); plan();
  toast(type === 'now' ? '지금 출발로 찾아요' : `${dayHm(t)} ${type === 'arrive' ? '도착' : '출발'}으로 찾아요`);
}

// ---------- 지하철 노선도 ----------
// 1) 지도 배경을 대중교통 노선도로 바꾸고 2) 지도 가운데를 지나는 지하철·기차 노선을 보여 주고
// 3) 노선을 누르면 그 노선을 지도에 그리고 역 목록을 순서대로 보여 준다
function setLineMap(on) {
  S.lineMap = !!on; save();
  if (on) { map.removeLayer(baseTiles); transitTiles.addTo(map); } else { map.removeLayer(transitTiles); baseTiles.addTo(map); }
  $('#lineMapBtn').classList.toggle('on', S.lineMap); $('#lineMapBtn').setAttribute('aria-pressed', S.lineMap);
}
const RAILMODES = /SUBWAY|METRO|RAIL|SUBURBAN|TRAM|FUNICULAR|MONORAIL/;
const OFFICIAL = [
  [p => inLondon(p), 'TfL 공식 지하철 노선도', 'https://tfl.gov.uk/maps/track/tube'],
  [p => inLondon(p), 'TfL 철도 전체 노선도 (Elizabeth line·Overground 포함)', 'https://tfl.gov.uk/maps/track'],
  [p => near(p, 48.857, 2.35, 40), '파리 RATP 노선도', 'https://www.ratp.fr/plans'],
  [p => near(p, 50.846, 4.357, 30), '브뤼셀 STIB 노선도', 'https://www.stib-mivb.be/network-maps'],
  [p => inKorea(p), '서울교통공사 사이버 스테이션', 'https://www.seoulmetro.co.kr/kr/cyberStation.do'],
];
let lineLayer = null, lineId = 0;
async function openLines() {
  const c = map.getCenter(), p = { lat: c.lat, lon: c.lng }, id = ++lineId;
  const links = OFFICIAL.filter(([f]) => f(p));
  openTool('지하철 노선도', `<div class="set-sec"><div class="set-row">${pi('subway')}<div class="grow"><b>지도에 노선도 보기</b><span>지하철·기차·트램·버스 노선을 이름과 함께 그려요</span></div><button class="btn small${S.lineMap ? ' primary' : ''}" data-act="lineMapToggle">${S.lineMap ? '켜짐' : '켜기'}</button></div>
    ${links.map(([, n, u]) => `<a class="btn" style="margin-top:8px" href="${u}" target="_blank" rel="noopener">${ICON.go}${esc(n)}</a>`).join('')}
    <a class="btn" style="margin-top:8px" href="https://www.google.com/maps/@${c.lat.toFixed(5)},${c.lng.toFixed(5)},14z/data=!5m1!1e2" target="_blank" rel="noopener">${ICON.go}Google 지도 대중교통 보기로 열기</a></div>
    <div class="set-sec"><h3>지도 가운데를 지나는 노선</h3><div id="lineChips"><div class="empty">${MASCOT(true)}<div class="say">노선을 찾는 중…</div></div></div>
    <p class="note">지도를 옮긴 뒤 다시 열면 그곳 노선을 보여 줘요. 노선을 누르면 지도에 그리고 역을 순서대로 보여 드려요.</p><div id="lineInfo"></div></div>`);
  const j = await getJ(`${APIX}experimental/map/routes?zoom=16&min=${(p.lat - .004).toFixed(4)},${(p.lon - .006).toFixed(4)}&max=${(p.lat + .004).toFixed(4)},${(p.lon + .006).toFixed(4)}`);
  if (id !== lineId || !$('#lineChips')) return;
  const by = new Map();
  for (const r of j?.routes || []) {
    if (!RAILMODES.test(r.mode)) continue;
    for (const t of r.transitRoutes || []) {
      const leg = { routeShortName: t.shortName, routeLongName: t.longName, agencyName: '', routeColor: t.color, mode: r.mode };
      const name = lineName(leg); if (!name || name === '?' || /->/.test(name)) continue;
      const k = lineKey(name), cur = by.get(k);
      if (!cur || cur.n < r.numStops) by.set(k, { name, n: r.numStops, idx: r.routeIdx, k: kindOf(r.mode, inKorea(p)), color: colorOf(leg, kindOf(r.mode, inKorea(p)), p) });
    }
  }
  const L2 = [...by.values()].sort((a, b) => (a.k === 'subway' ? 0 : 1) - (b.k === 'subway' ? 0 : 1) || a.name.localeCompare(b.name));
  $('#lineChips').innerHTML = L2.length ? `<div class="stars">${L2.map(l => `<button class="line linechip" data-lineshow="${esc(JSON.stringify(l))}" style="background:${l.color};color:${textOn(l.color)}">${ICON[l.k] || ICON.subway}${esc(l.name)}</button>`).join('')}</div>`
    : `<p class="note">${j ? '이 근처를 지나는 지하철·기차 노선이 없어요. 지도를 역 근처로 옮겨 보세요' : '노선 정보를 받지 못했어요. 잠시 뒤 다시 열어 보세요'}</p>`;
}
async function showLine(l) {
  const box = $('#lineInfo'); if (!box) return;
  box.innerHTML = `<div class="empty">${MASCOT(true)}<div class="say">${esc(l.name)} 역을 받는 중…</div></div>`;
  const d = await getJ(`${APIX}experimental/map/route-details?routeIdx=${l.idx}`);
  if (!d?.stops?.length) { box.innerHTML = '<p class="note">이 노선의 역을 받지 못했어요</p>'; return; }
  const st = d.stops.map(s => ({ name: s.name.replace(/\s+(?:Underground|Rail|DLR|Overground|Tube)?\s*(?:Station|Stn)$/i, '').trim() || s.name, lat: s.lat, lon: s.lon }));
  lineLayer?.remove(); lineLayer = L.layerGroup().addTo(map);
  const pts = []; for (const pl of d.polylines || []) { const q = decode(pl.polyline?.points || '', pl.polyline?.precision || 6); if (q.length > 1) { L.polyline(q, { color: l.color, weight: 6, opacity: .9 }).addTo(lineLayer); pts.push(...q); } }
  if (!pts.length) L.polyline(st.map(s => [s.lat, s.lon]), { color: l.color, weight: 6 }).addTo(lineLayer);
  st.forEach(s => L.circleMarker([s.lat, s.lon], { radius: 5, color: l.color, weight: 3, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(s.name).addTo(lineLayer));
  map.fitBounds(L.latLngBounds(st.map(s => [s.lat, s.lon])), { padding: [30, 30] });
  const starred = S.stars.some(s => lineKey(s) === lineKey(l.name));
  box.innerHTML = `<div class="linehead"><span class="line" style="background:${l.color};color:${textOn(l.color)}">${ICON[l.k] || ICON.subway}${esc(l.name)}</span><span class="note">${esc(st[0].name)} → ${esc(st[st.length - 1].name)} · ${st.length}개 역</span></div>
    <div class="btn-row"><button class="btn small${starred ? '' : ' primary'}" data-star="${esc(l.name)}" data-linestar>${ICON.star}${starred ? '내 노선에 있음' : '내 노선에 넣기'}</button><button class="btn small" data-act="lineClear">지도에서 지우기</button></div>
    <ol class="stations" style="--lc:${l.color}">${st.map(s => `<li><button data-pick-to="${esc(JSON.stringify({ name: s.name, addr: l.name, lat: s.lat, lon: s.lon }))}" aria-label="${esc(s.name)}로 길찾기"><span class="sdot"></span><b>${esc(s.name)}</b>${ICON.go}</button></li>`).join('')}</ol>
    <p class="note">역을 누르면 그 역으로 길을 찾아요. 한 방향 기준 역 순서예요.</p>`;
}

// ---------- 도구 패널 ----------
function openTool(title, html) { $('#toolTitle').textContent = title; $('#toolBody').innerHTML = html; $('#tool').hidden = false; $('#toolBody').scrollTop = 0; }
const pi = ic => `<span class="pi" style="width:36px;height:36px;border-radius:12px;background:var(--soft);color:var(--accent);display:grid;place-items:center;flex:none">${ICON[ic]}</span>`;

// ---------- 장소 메모: 화장실·와이파이 비밀번호 (이 기기에만) ----------
const nkey = p => p.lat.toFixed(4) + ',' + p.lon.toFixed(4);
const noteOf = p => p ? S.notes[nkey(p)] : null;
function memoCard(p) {
  if (!p) return '';
  const n = noteOf(p);
  if (!n) return `<div class="btn-row"><button class="btn" data-note="${enc(p)}">${ICON.note}이곳 메모 · 화장실·와이파이 비번</button></div>`;
  const row = (ic, label, v, secret) => v ? `<div class="memo-row">${ICON[ic]}<span class="k">${label}</span>${secret ? `<button class="v secret" data-reveal aria-label="${label} 보기">${esc(v)}</button>` : `<span class="v">${esc(v)}</span>`}<button class="icon-btn" data-copy="${esc(v)}" aria-label="${label} 복사">${ICON.copy}</button></div>` : '';
  return `<div class="memo"><div class="memo-head"><b>${ICON.note}내 메모</b><button class="btn small" data-note="${enc(p)}">고치기</button></div>
    ${row('wc', '화장실', n.wc, true)}${row('wifi', '와이파이', n.ssid)}${row('wifi', '비밀번호', n.pw, true)}${n.memo ? `<p class="note" style="margin:8px 0 0">${esc(n.memo)}</p>` : ''}</div>`;
}
function openNote(p) {
  const n = noteOf(p) || {};
  const f = (id, ic, label, v, ph) => `<label class="fld"><span>${ICON[ic]}${label}</span><input id="${id}" value="${esc(v || '')}" placeholder="${ph}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  openTool('장소 메모', `<div class="set-sec"><h3>${esc(p.name)}</h3>${p.addr ? `<p class="note" style="margin:-6px 0 10px">${esc(p.addr)}</p>` : ''}
    ${f('nWc', 'wc', '화장실 비밀번호', n.wc, '예: 2580#')}${f('nSsid', 'wifi', '와이파이 이름', n.ssid, '예: Cafe_Guest')}${f('nPw', 'wifi', '와이파이 비밀번호', n.pw, '영수증에 적힌 비밀번호')}
    <label class="fld"><span>${ICON.note}메모</span><textarea id="nMemo" rows="3" placeholder="예: 2층 창가 자리에 콘센트">${esc(n.memo || '')}</textarea></label>
    <div class="btn-row"><button class="btn primary" data-savenote="${enc(p)}">저장</button>${noteOf(p) ? `<button class="btn" data-delnote="${enc(p)}">지우기</button>` : ''}</div>
    <p class="note">이 기기의 브라우저에만 저장되고 어디로도 보내지 않아요. 암호화하지는 않으니 은행·카드 비밀번호는 적지 마세요.</p></div>`);
}
function openNotes() {
  const all = Object.values(S.notes);
  openTool('장소 메모', `<div class="btn-row" style="margin-top:4px"><button class="btn primary" data-setplace="note">${ICON.plus}메모할 곳 찾기</button></div>
    ${S.to ? `<div class="btn-row"><button class="btn" data-note="${enc(S.to)}">${ICON.pin}목적지 ${esc(S.to.name)}에 메모</button></div>` : ''}
    ${all.length ? `<div class="group" style="padding-left:2px">저장한 메모 ${all.length}곳</div>` + all.map(n => `<div class="place" style="padding:8px 0"><button class="place" style="padding:0;min-height:0;flex:1" data-note="${enc(n.p)}">${pi('note')}<span class="pt"><b>${esc(n.p.name)}</b><span>${[n.wc && '화장실', (n.ssid || n.pw) && '와이파이', n.memo && '메모'].filter(Boolean).join(' · ')}</span></span></button>
      <button class="icon-btn" data-pick-to="${enc(n.p)}" aria-label="${esc(n.p.name)}로 길찾기">${ICON.go}</button></div>`).join('')
    : `<div class="empty">${MASCOT(false)}<div class="say">아직 메모가 없어요</div><div class="note">자주 가는 카페의 화장실 비번, 와이파이를 적어 두세요</div></div>`}`);
}

// ---------- 하트 장소와 나만의 리뷰 (이 기기에만) ----------
const loveOf = p => p ? S.loves[nkey(p)] : null;
const plain = p => ({ name: p.name, addr: p.addr || '', lat: p.lat, lon: p.lon });
const starsTxt = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const heartBtn = (p, kind) => { const on = !!loveOf(p)?.heart; return `<button class="icon-btn heart${on ? ' on' : ''}" data-heart="${enc({ ...plain(p), kind })}" aria-pressed="${on}" aria-label="${esc(p.name)} 하트">${ICON.heart}</button>`; };
// 나중에 가고 싶은 곳 (가볼 곳)
const wantBtn = (p, big) => { const on = !!loveOf(p)?.want; return big ? `<button class="btn want${on ? ' on' : ''}" data-want="${enc({ ...plain(p), kind: p.kind })}" aria-pressed="${on}">${ICON.bookmark}${on ? '가볼 곳에 담음' : '가볼 곳에 담기'}</button>`
  : `<button class="icon-btn want${on ? ' on' : ''}" data-want="${enc({ ...plain(p), kind: p.kind })}" aria-pressed="${on}" aria-label="${esc(p.name)} 나중에 가볼 곳">${ICON.bookmark}</button>`; };
// ---------- 장소 정보: Google 평점·리뷰, 리뷰에 많이 나온 메뉴 ----------
const DISHES = [['flat white', '플랫화이트'], ['latte', '라테'], ['cappuccino', '카푸치노'], ['espresso', '에스프레소'], ['americano', '아메리카노'], ['cortado', '코르타도'], ['mocha', '모카'], ['matcha', '말차'], ['chai', '차이'], ['hot chocolate', '핫초코'], ['cold brew', '콜드브루'], ['croissant', '크루아상'], ['pain au chocolat', '뺑오쇼콜라'], ['cinnamon bun', '시나몬번'], ['cinnamon roll', '시나몬롤'], ['banana bread', '바나나브레드'], ['cheesecake', '치즈케이크'], ['carrot cake', '당근케이크'], ['brownie', '브라우니'], ['cookie', '쿠키'], ['scone', '스콘'], ['cake', '케이크'], ['pastries', '페이스트리'], ['pastry', '페이스트리'], ['sourdough', '사워도우'], ['bagel', '베이글'], ['toastie', '토스티'], ['sandwich', '샌드위치'], ['avocado toast', '아보카도 토스트'], ['eggs benedict', '에그 베네딕트'], ['shakshuka', '샥슈카'], ['pancake', '팬케이크'], ['waffle', '와플'], ['full english', '잉글리시 브렉퍼스트'], ['breakfast', '아침 메뉴'], ['brunch', '브런치'], ['burger', '버거'], ['fries', '감자튀김'], ['fish and chips', '피시앤칩스'], ['fish & chips', '피시앤칩스'], ['pizza', '피자'], ['margherita', '마르게리타'], ['pasta', '파스타'], ['carbonara', '카르보나라'], ['lasagne', '라자냐'], ['risotto', '리소토'], ['gnocchi', '뇨키'], ['steak', '스테이크'], ['sunday roast', '선데이 로스트'], ['roast', '로스트'], ['pie', '파이'], ['curry', '커리'], ['biryani', '비리야니'], ['naan', '난'], ['butter chicken', '버터치킨'], ['dumplings', '만두'], ['dim sum', '딤섬'], ['bao', '바오'], ['ramen', '라멘'], ['udon', '우동'], ['sushi', '스시'], ['sashimi', '사시미'], ['katsu', '카츠'], ['bibimbap', '비빔밥'], ['korean fried chicken', '한국식 치킨'], ['fried chicken', '프라이드치킨'], ['wings', '윙'], ['tacos', '타코'], ['burrito', '부리토'], ['falafel', '팔라펠'], ['kebab', '케밥'], ['shawarma', '샤와르마'], ['hummus', '후무스'], ['salad', '샐러드'], ['soup', '수프'], ['pho', '쌀국수'], ['pad thai', '팟타이'], ['noodles', '국수'], ['gelato', '젤라토'], ['ice cream', '아이스크림'], ['tiramisu', '티라미수'], ['doughnut', '도넛'], ['donut', '도넛'], ['churros', '추로스'], ['ribs', '립'], ['lobster', '랍스터'], ['oysters', '굴'], ['mussels', '홍합'], ['prawns', '새우'], ['calamari', '오징어튀김'], ['tapas', '타파스'], ['paella', '파에야'], ['bubble tea', '버블티'], ['smoothie', '스무디'], ['cocktail', '칵테일'], ['wine', '와인'], ['beer', '맥주']];
function topDishes(revs) {
  const cnt = new Map();
  for (const r of revs) {
    let t = ' ' + String(r.text?.text || r.originalText?.text || '').toLowerCase() + ' ';
    const seen = new Set();
    for (const [en, ko] of DISHES) { if (seen.has(ko)) continue; if (t.includes(en) || t.includes(ko)) { seen.add(ko); cnt.set(ko, (cnt.get(ko) || 0) + 1); t = t.split(en).join(' '); } }
  }
  return [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 5);
}
const gPlaceCache = new Map();
let placeId = 0;
function openPlace(p) {
  p = { ...plain(p), kind: p.kind }; const id = ++placeId;
  $('#search').hidden = true;
  openTool('장소 정보', `<div class="set-sec"><h3>${esc(p.name)}</h3><div id="sumHere" data-k="${esc(nkey(p))}">${sumHtml(p)}</div>${p.addr ? `<p class="note" style="margin:-2px 0 10px">${esc(p.addr)}</p>` : ''}
    <div class="btn-row">${wantBtn(p, true)}${heartBtn(p, p.kind)}<button class="btn primary" data-pick-to="${enc(plain(p))}">${ICON.go}길찾기</button></div></div>
    ${memoBox(p)}
    <div id="gInfo">${S.gkey ? `<div class="empty">${MASCOT(true)}<div class="say">Google 평점과 리뷰를 받는 중…</div></div>` : gNoKey(p)}</div>
    ${loveCard(p)}${pastTrips(p, '다녀온 기록')}`);
  if (S.gkey) loadPlace(p, id);
  if (memoSrc(loveOf(p))) summarize(p); // 예전 메모도 정리가 없거나 옛것이면 새로 정리
}
// 내 메모: 장소마다 자유롭게 적어 두는 글. 쓰는 대로 이 기기에 저장된다
const memoBox = p => { const v = loveOf(p); return `<div class="set-sec memo"><label class="fld"><span>${ICON.note}내 메모 <em id="memoOk" class="memo-ok" hidden>저장됨</em></span>
  <textarea id="memoText" rows="3" data-memo="${enc({ ...plain(p), kind: p.kind })}" placeholder="예: 창가 자리 좋음 · 수요일 휴무 · 친구 생일에 다시 오기">${esc(v?.memo || '')}</textarea></label>
  ${v?.memoAt ? `<p class="note" style="margin:4px 0 0">${new Date(v.memoAt).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}에 고침</p>` : ''}</div>`; };
// ---------- 메모 AI 정리: 한 줄 요약 + 핵심 정리 ----------
// 키가 있으면 Claude가 정리하고, 없거나 실패하면 휴대폰 안에서 문장을 나눠 간단히 정리한다
const memoSrc = v => [v?.memo, v?.review].filter(Boolean).join('\n').trim();
const hashStr = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
// 키 없이 휴대폰 안에서: 문장을 나누고 종류(시간·휴무, 메뉴, 자리, 가격, 기분…)를 알아내 쓸모 있는 것부터
const DAYK = '월화수목금토일';
const SUM_KINDS = [
  ['secret', /비번|비밀번호|password|\bpw\b|wi-?fi\s*\S*\d{4,}/i],
  ['time', /\d{1,2}\s*시|\d{1,2}:\d{2}|오전|오후|아침|저녁|밤|영업|오픈|마감|문\s*닫|라스트\s*오더|(?:^|[^가-힣])[월화수목금토일](?:요일)?(?:[,·와과\s]|$)|휴무|쉬는\s*날|주말|평일|\b(?:mon|tue|wed|thu|fri|sat|sun)/i],
  ['money', /£|€|\$|₩|\d+\s*(?:원|파운드|유로|달러)|가격|비싸|저렴|싸다|싸요|가성비/],
  ['food', new RegExp('메뉴|맛있|맛집|추천|시그니처|' + DISHES.map(d => d[1]).filter((x, i, a) => a.indexOf(x) === i).join('|') + '|' + DISHES.map(d => d[0].replace(/[&]/g, '\\$&')).join('|'), 'i')],
  ['seat', /자리|좌석|창가|테라스|콘센트|충전|와이파이|wifi|화장실|조용|시끄|넓|좁|층/i],
  ['crowd', /붐비|웨이팅|줄\s*서|대기|예약|사람\s*많|한산/],
  ['mood', /좋아|좋음|좋다|최고|별로|친절|불친절|분위기|예쁘|깔끔|다시|또\s*오|생일|데이트|친구/],
];
const SUM_ORDER = ['time', 'crowd', 'food', 'money', 'seat', 'mood', 'other', 'secret'];
const sumKind = x => (SUM_KINDS.find(([, re]) => re.test(x)) || ['other'])[0];
// 군더더기 빼고 짧게: "정말 라테가 진하고 맛있어요!" → "라테가 진하고 맛있어요"
const tidy = x => x.replace(/^(?:그리고|근데|그런데|참고로|아\s|음\s)\s*/, '').replace(/\s*(?:정말|진짜|너무|완전|엄청|꽤)\s+/g, ' ').replace(/[!~.。…]+$/, '').replace(/\s+/g, ' ').trim();
function shortOf(x, kind) {
  if (kind === 'secret') return '비밀번호 메모 있음';
  const off = x.match(/([월화수목금토일](?:요일)?(?:\s*[,·와과]\s*[월화수목금토일](?:요일)?)*)\s*(?:은|는|엔|에는)?\s*(?:휴무|쉼|쉬어|쉽니다|문\s*닫|안\s*열)/);
  if (off) return off[1].replace(/요일/g, '').replace(/\s*[,·와과]\s*/g, '·') + '요일 휴무';
  const days = d => d ? d.replace(/요일/g, '').replace(/\s*[,·와과]\s*/g, '·') + ' ' : '';
  const until = x.match(/^(?:.*?([월화수목금토일](?:요일)?(?:\s*[,·와과]\s*[월화수목금토일](?:요일)?)*|주말|평일)\S*\s*)?.*?((?:아침|오전|오후|저녁|밤)?\s*\d{1,2}(?::\d{2}|\s*시(?:\s*\d{1,2}\s*분|\s*반)?))\s*까지/);
  if (until) return days(until[1]) + until[2].replace(/\s+/g, ' ').trim() + '까지';
  return x.length > 20 ? x.slice(0, 19) + '…' : x;
}
function localSum(t) {
  const parts = t.split(/\n+|(?<=[.!?。])\s+|\s*[·•|/]\s*|(?<=요|다|음|함|임|좋아|있어)[,.]?\s+(?=\S)/).map(x => tidy(x.replace(/^(?:[-*•]|\d+[.)])\s*/, ''))).filter(x => x.length > 1);
  const uniq = [...new Set(parts)].slice(0, 8).map((x, i) => ({ x, i, k: sumKind(x) }));
  if (!uniq.length) return { line: t.slice(0, 30), points: [], by: 'local' };
  const ranked = [...uniq].sort((a, b) => SUM_ORDER.indexOf(a.k) - SUM_ORDER.indexOf(b.k) || a.i - b.i);
  // 한 줄: 쓸모 있는 것 두 가지를 짧게 이어서
  let line = '';
  for (const u of ranked) { const s2 = shortOf(u.x, u.k); const next = line ? line + ' · ' + s2 : s2; if (line && next.length > 32) break; line = next; if (line.length > 22) break; }
  // 자세히: 종류 순서로, 비밀번호는 값 대신 표시만
  const points = ranked.map(u => u.k === 'secret' ? '비밀번호 메모 있음 (메모 칸에서 보기)' : u.x);
  return { line, points: [...new Set(points)], by: 'local' };
}
let anthropicMod = null;
async function claudeSum(p, t) {
  anthropicMod ??= import('https://esm.sh/@anthropic-ai/sdk');
  const { default: Anthropic } = await anthropicMod;
  // 사용자가 직접 넣은 자기 키로, 이 기기에서 Anthropic에 바로 보낸다
  const client = new Anthropic({ apiKey: S.akey, dangerouslyAllowBrowser: true });
  const res = await client.beta.messages.create({
    model: 'claude-opus-5-5', max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['line', 'points'],
      properties: { line: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } } } } },
    system: '너는 여행자가 장소에 남긴 개인 메모를 정리한다. 메모에 있는 사실만 쓰고 지어내지 않는다. line: 장소 이름 아래에 붙일 한국어 한 줄 요약, 30자 이내, 가장 쓸모 있는 정보 먼저. points: 핵심 정리 2~6개, 각각 짧은 한국어 명사형 문장(예: "금요일 밤 10시까지 영업"). 비밀번호·카드번호 같은 민감한 값은 그대로 옮기지 말고 "비밀번호 메모 있음"처럼 쓴다.',
    messages: [{ role: 'user', content: `장소: ${p.name}${p.addr ? ' (' + p.addr + ')' : ''}\n메모:\n${t}` }],
  });
  if (res.stop_reason === 'refusal') throw new Error('refused');
  const txt = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
  const j = JSON.parse(txt);
  if (!j.line) throw new Error('empty');
  return { line: String(j.line).slice(0, 60), points: (j.points || []).map(String).slice(0, 8), by: 'ai' };
}
const sumBusy = new Set();
async function summarize(p, force) {
  const k = nkey(p), v = S.loves[k], t = memoSrc(v);
  if (!t) { if (v?.sum) setLove(p, { sum: null }); return null; }
  const h = hashStr(t);
  if (!force && v.sum?.h === h && v.sum.by === 'ai') return v.sum; // 휴대폰 정리는 가벼워서 열 때마다 새로 한다
  if (sumBusy.has(k)) return v.sum; sumBusy.add(k);
  let sum = null;
  if (S.akey && navigator.onLine) { try { sum = await claudeSum(p, t); } catch (e) { console.warn('AI 정리 실패', e); toast('AI 정리를 못 해서 간단히 정리했어요'); } }
  sum ??= localSum(t);
  sum.h = h; sum.at = Date.now(); sumBusy.delete(k);
  if (memoSrc(S.loves[k]) === t) setLove(p, { sum });
  showSum(p);
  return sum;
}
const sumHtml = (p, open) => { const s = loveOf(p)?.sum; if (!s) return ''; return `<div class="sumbox"><div class="sumline">${s.by === 'ai' ? ICON.spark : ICON.note}<b>${esc(s.line)}</b>${s.points?.length ? `<button class="linkbtn" data-sumopen aria-expanded="${!!open}">${open ? '접기' : '자세히 보기'}</button>` : ''}</div>
  <ul class="sumpts" ${open ? '' : 'hidden'}>${(s.points || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${open ? `<p class="note sumby">${s.by === 'ai' ? 'Claude가 내 메모를 정리했어요' : '휴대폰 안에서 정리했어요 · 메모는 어디로도 보내지 않아요'}</p>` : ''}</div>`; };
function showSum(p) { const b = $('#sumHere'); if (b && b.dataset.k === nkey(p)) { const open = b.querySelector('[data-sumopen]')?.getAttribute('aria-expanded') === 'true'; b.innerHTML = sumHtml(p, open); } }
let memoTimer = null, sumTimer = null;
document.addEventListener('focusout', e => { const t = e.target; if (t.id === 'memoText' && t.value.trim()) { clearTimeout(sumTimer); setTimeout(() => summarize(JSON.parse(t.dataset.memo)), 600); } });
document.addEventListener('input', e => {
  const t = e.target; if (t.id !== 'memoText') return;
  clearTimeout(memoTimer);
  memoTimer = setTimeout(() => { const p = JSON.parse(t.dataset.memo), m = t.value.trim(); setLove(p, { memo: m, memoAt: m ? Date.now() : 0 }); clearTimeout(sumTimer); sumTimer = setTimeout(() => summarize(p), 2500); const ok = $('#memoOk'); if (ok) { ok.hidden = false; clearTimeout(ok._t); ok._t = setTimeout(() => ok.hidden = true, 1500); } }, 500);
});
const gMenuQ = p => `https://www.google.com/search?q=${encodeURIComponent(p.name + ' ' + (p.addr || '').split(',').slice(-2).join(' ') + ' menu best dishes')}`;
const gNoKey = p => `<div class="set-sec"><h3>${ICON.star} Google 평점·리뷰</h3><p class="note">Google 지도에서 이 장소의 평점, 리뷰, 메뉴 사진을 열어 볼 수 있어요.</p>
  <div class="btn-row"><a class="btn primary" href="${gSearch(p)}" target="_blank" rel="noopener">${ICON.map}평점·리뷰 보기</a><a class="btn" href="${gMenuQ(p)}" target="_blank" rel="noopener">${ICON.food}인기 메뉴 찾아보기</a></div>
  <p class="note">설정에 Google Places API 키를 넣으면 앱 안에서 평점, 최근 리뷰, 리뷰에 많이 나온 메뉴 TOP 5를 바로 보여 줘요.</p></div>`;
async function loadPlace(p, id) {
  const box = () => id === placeId ? $('#gInfo') : null, k = nkey(p);
  let g = gPlaceCache.get(k);
  if (!g) {
    try {
      const r = await fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': S.gkey, 'X-Goog-FieldMask': 'places.displayName,places.rating,places.userRatingCount,places.googleMapsUri,places.reviews,places.priceLevel,places.primaryTypeDisplayName,places.currentOpeningHours.openNow,places.editorialSummary,places.location' },
        body: JSON.stringify({ textQuery: p.name, maxResultCount: 1, languageCode: 'ko', locationBias: { circle: { center: { latitude: p.lat, longitude: p.lon }, radius: 300 } } }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'HTTP ' + r.status);
      g = j.places?.[0] || null;
      if (g?.location && hav([p.lat, p.lon], [g.location.latitude, g.location.longitude]) > 600) g = null; // 이름만 같은 먼 곳
      gPlaceCache.set(k, g);
    } catch (e) { const b = box(); if (b) b.innerHTML = `<div class="set-sec"><p class="note">Google에서 받지 못했어요: ${esc(e.message || e)}</p></div>` + gNoKey(p); return; }
  }
  const b = box(); if (!b) return;
  if (!g) { b.innerHTML = `<div class="set-sec"><p class="note">Google 지도에서 이 장소를 찾지 못했어요.</p></div>` + gNoKey(p); return; }
  const revs = g.reviews || [], dishes = topDishes(revs), price = { PRICE_LEVEL_INEXPENSIVE: '£', PRICE_LEVEL_MODERATE: '££', PRICE_LEVEL_EXPENSIVE: '£££', PRICE_LEVEL_VERY_EXPENSIVE: '££££' }[g.priceLevel];
  b.innerHTML = `<div class="set-sec ginfo"><div class="g-head"><span class="g-rate">★ ${g.rating ? g.rating.toFixed(1) : '–'}</span><span>${g.userRatingCount ? `리뷰 ${g.userRatingCount.toLocaleString()}개` : '리뷰 없음'}${[g.primaryTypeDisplayName?.text, price, g.currentOpeningHours ? (g.currentOpeningHours.openNow ? '지금 영업 중' : '지금 문 닫음') : ''].filter(Boolean).map(x => ' · ' + esc(x)).join('')}</span></div>
    ${g.editorialSummary?.text ? `<p class="note" style="margin:8px 0 0">${esc(g.editorialSummary.text)}</p>` : ''}
    <h3 style="margin-top:14px">${ICON.food} 리뷰에 많이 나온 메뉴 TOP 5</h3>
    ${dishes.length ? `<ol class="dishes">${dishes.map(([d, n], i) => `<li><span class="num">${i + 1}</span><b>${esc(d)}</b><span>리뷰 ${n}개에서 언급</span></li>`).join('')}</ol>` : '<p class="note">리뷰에서 메뉴 이름을 찾지 못했어요.</p>'}
    <p class="note">Google이 주는 최근 리뷰 ${revs.length}개에서 센 거라 대략적인 순위예요. <a href="${gMenuQ(p)}" target="_blank" rel="noopener">인기 메뉴 더 찾아보기</a></p>
    ${revs.length ? `<h3 style="margin-top:14px">${ICON.star} 최근 리뷰</h3>${revs.map(r => `<details class="grev"><summary><b>${'★'.repeat(r.rating || 0)}</b> ${esc(r.authorAttribution?.displayName || '')} <span>${esc(r.relativePublishTimeDescription || '')}</span><p>${esc(r.text?.text || r.originalText?.text || '')}</p></summary></details>`).join('')}` : ''}
    <div class="btn-row"><a class="btn" href="${g.googleMapsUri || gSearch(p)}" target="_blank" rel="noopener">${ICON.map}Google 지도에서 리뷰 더 보기</a></div></div>`;
}
function setLove(p, patch) {
  const k = nkey(p), v = { p: plain(p), kind: p.kind || S.loves[k]?.kind || '', at: Date.now(), ...S.loves[k], ...patch };
  if (v.heart || v.want || v.rate || v.review || v.memo) S.loves[k] = v; else delete S.loves[k];
  save(); drawEnds();
}
function loveCard(p) {
  if (!p) return '';
  const v = loveOf(p);
  if (!v?.rate && !v?.review) return `<div class="btn-row">${heartBtn(p).replace('icon-btn heart', 'btn heart')}<button class="btn" data-love="${enc(plain(p))}">${ICON.star}리뷰 쓰기</button></div>`;
  return `<div class="memo love"><div class="memo-head"><b>${ICON.star}내 리뷰 <span class="rate" aria-label="별 ${v.rate || 0}개">${starsTxt(v.rate || 0)}</span></b>${heartBtn(p)}<button class="btn small" data-love="${enc(plain(p))}">고치기</button></div>
    ${v.review ? `<p style="margin:6px 0 0;white-space:pre-wrap">${esc(v.review)}</p>` : ''}${v.day ? `<p class="note" style="margin:6px 0 0">${esc(v.day)} 방문</p>` : ''}</div>`;
}
function openLove(p) {
  const v = loveOf(p) || {};
  openTool('나만의 리뷰', `<div class="set-sec"><h3>${esc(p.name)}</h3>${p.addr ? `<p class="note" style="margin:-6px 0 10px">${esc(p.addr)}</p>` : ''}
    <div class="rate-pick" role="radiogroup" aria-label="별점">${[1, 2, 3, 4, 5].map(n => `<button role="radio" data-rate="${n}" aria-checked="${n === (v.rate || 0)}" aria-label="별 ${n}개" class="${n <= (v.rate || 0) ? 'on' : ''}">${ICON.star}</button>`).join('')}</div>
    <label class="fld"><span>${ICON.note}리뷰</span><textarea id="lvText" rows="4" placeholder="예: 라테가 진하고 창가 자리가 좋아요. 주말엔 붐벼요">${esc(v.review || '')}</textarea></label>
    <label class="fld"><span>${ICON.clock}다녀온 날</span><input id="lvDay" type="date" value="${esc(v.day || '')}"></label>
    <label class="check"><input type="checkbox" id="lvHeart"${v.heart || !loveOf(p) ? ' checked' : ''}> ${ICON.heart} 하트 장소에 담기</label>
    <div class="btn-row"><button class="btn primary" data-savelove="${enc(plain(p))}">저장</button>${loveOf(p) ? `<button class="btn" data-dellove="${enc(plain(p))}">지우기</button>` : ''}<button class="btn" data-pick-to="${enc(plain(p))}">${ICON.go}길찾기</button></div>
    <p class="note">이 기기에만 저장돼요. 다른 사람에게 보이지 않아요.</p></div>${pastTrips(p, '다녀온 기록')}`);
}
let lovesTab = 'all';
function openLoves() {
  const all = Object.values(S.loves).filter(v => lovesTab === 'all' || (lovesTab === 'want' ? v.want : lovesTab === 'memo' ? v.memo : lovesTab === 'review' ? v.rate || v.review : v.kind === lovesTab)).sort((a, b) => (b.rate || 0) - (a.rate || 0) || b.at - a.at);
  const tabs = [['all', '전체'], ['want', '가볼 곳'], ['memo', '메모'], ['cafe', '카페'], ['restaurant', '식당'], ['review', '리뷰'], ['trips', '다녀온 길']];
  if (lovesTab === 'trips') {
    const ts = S.trips || [];
    openTool('하트 장소', `<div class="seg">${tabs.map(([k, n]) => `<button data-lovetab="${k}" aria-pressed="${lovesTab === k}">${n}</button>`).join('')}</div>
      <div class="past" style="background:none;padding:0">${ts.length ? ts.map(t => tripRow(t, true)).join('') : `<div class="empty">${MASCOT(false)}<div class="say">아직 다녀온 기록이 없어요</div><div class="note">출발하기로 안내를 받아 도착하면 여기 남아요</div></div>`}</div>`);
    return;
  }
  openTool('하트 장소', `<div class="seg">${tabs.map(([k, n]) => `<button data-lovetab="${k}" aria-pressed="${lovesTab === k}">${n}</button>`).join('')}</div>
    <div class="btn-row"><button class="btn primary" data-setplace="love">${ICON.plus}장소 찾아서 하트·리뷰</button></div>
    <div class="spots">${all.length ? all.map(v => `<div class="spot"><button class="spot-main" ${v.memo && !v.rate && !v.review && !v.heart ? `data-place="${enc({ ...v.p, kind: v.kind })}"` : `data-love="${enc(v.p)}"`}><span class="pi">${ICON[v.kind === 'restaurant' ? 'food' : v.kind === 'cafe' ? 'cafe' : 'pin']}</span>
      <span class="pt"><b>${esc(v.p.name)}</b><span>${[v.want ? '가볼 곳' : '', v.rate ? starsTxt(v.rate) : '', v.memo ? '메모: ' + (v.sum?.line || v.memo.replace(/\s+/g, ' ')) : '', v.review ? v.review.replace(/\s+/g, ' ') : v.want || v.memo ? '' : '리뷰 쓰기'].filter(Boolean).map(esc).join(' · ')}</span></span></button>
      ${wantBtn({ ...v.p, kind: v.kind })}${heartBtn(v.p, v.kind)}<button class="icon-btn" data-pick-to="${enc(v.p)}" aria-label="${esc(v.p.name)}로 길찾기">${ICON.go}</button></div>`).join('')
    : `<div class="empty">${MASCOT(false)}<div class="say">${lovesTab === 'memo' ? '아직 메모한 곳이 없어요' : lovesTab === 'want' ? '아직 가볼 곳이 없어요' : '아직 하트한 곳이 없어요'}</div><div class="note">${lovesTab === 'memo' ? '장소를 검색해 ⓘ를 누르면 메모를 남길 수 있어요' : lovesTab === 'want' ? '검색 결과나 카페·식당 목록에서 책갈피를 누르면 여기 모여요' : '카페·식당 목록에서 ♡를 누르면 여기 모여요'}</div></div>`}</div>`);
}

// ---------- 친구와 중간에서 만나기 ----------
let meetId = 0;
function openMeet() {
  const me = origin(), f = S.friend;
  openTool('친구와 만나기', `<div class="set-sec"><h3>누구와 어디서?</h3>
    <div class="set-row">${pi('here')}<div class="grow"><b>나</b><span>${S.from.type === 'here' ? (here ? '현재 위치' : '현재 위치를 찾는 중') : esc(S.from.name)}</span></div><button class="btn small" data-setplace="from-meet">바꾸기</button></div>
    <div class="set-row">${pi('meet')}<div class="grow"><b>친구</b><span>${f ? esc(f.name) : '친구가 있는 곳을 골라 주세요'}</span></div><button class="btn small${f ? '' : ' primary'}" data-setplace="friend">${f ? '바꾸기' : '고르기'}</button></div>
    <div class="btn-row"><button class="btn go" data-act="findMeet"${!f || !me ? ' disabled' : ''}>${ICON.meet}둘 다 가기 좋은 곳 찾기</button></div></div>
    <div id="meetRes"></div>`);
}
// 도착까지 걸리는 시간(분). 실패하면 null
async function quickTime(a, b) {
  try {
    const r = await fetch(`${API}plan?fromPlace=${ll5(a)}&toPlace=${ll5(b)}&numItineraries=2&timetableView=false&time=${new Date().toISOString()}`, { signal: AbortSignal.timeout?.(12000) }); if (!r.ok) return null;
    const j = await r.json(), all = [...(j.itineraries || []), ...(j.direct || [])]; if (!all.length) return null;
    return Math.round(Math.min(...all.map(i => Date.parse(i.endTime) - Date.now())) / 60000);
  } catch { return null; }
}
async function findMeet() {
  const a = origin(), b = S.friend, box = $('#meetRes'), id = ++meetId; if (!a || !b) return;
  box.innerHTML = `<div class="empty">${MASCOT(true)}<div class="say">가운데쯤 정류장을 살펴보는 중…</div></div>`;
  const mid = { lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 }, D = hav([a.lat, a.lon], [b.lat, b.lon]);
  const r = Math.min(3500, Math.max(600, D / 5)), dLat = r / 111320, dLon = r / (111320 * Math.cos(mid.lat * R));
  let stops = [];
  try { const res = await fetch(`${API}map/stops?min=${(mid.lat - dLat).toFixed(5)},${(mid.lon - dLon).toFixed(5)}&max=${(mid.lat + dLat).toFixed(5)},${(mid.lon + dLon).toFixed(5)}`); stops = await res.json(); } catch {}
  if (id !== meetId) return;
  // 같은 역은 하나로, 큰 역(중요도)과 지하철·기차역을 먼저
  const by = new Map();
  for (const s of stops || []) { const k = s.parentId || s.name.replace(/ (Underground )?Station$/i, ''); const rail = (s.modes || []).some(m => !/BUS|COACH/.test(m)); const sc = (s.importance || 0) * (rail ? 3 : 1); if (!by.has(k) || by.get(k).sc < sc) by.set(k, { ...s, sc, rail }); }
  const cand = [...by.values()].sort((x, y) => y.sc - x.sc).slice(0, 4).map(s => ({ name: s.name, addr: s.rail ? '역' : '정류장', lat: +s.lat.toFixed(5), lon: +s.lon.toFixed(5) }));
  if (!cand.length) cand.push({ name: '두 사람의 가운데', addr: '', lat: +mid.lat.toFixed(5), lon: +mid.lon.toFixed(5) });
  // 경로 서버가 한꺼번에 많이 받으면 거절하니 두 곳씩 묻고, 나온 만큼 바로 보여 준다
  const done = [];
  for (let i = 0; i < cand.length; i += 2) {
    const t = await Promise.all(cand.slice(i, i + 2).map(c => Promise.all([quickTime(a, c), quickTime(b, c)])));
    if (id !== meetId) return;
    t.forEach(([me, fr], j) => { if (me != null && fr != null) done.push({ c: cand[i + j], me, fr, score: Math.max(me, fr) + Math.abs(me - fr) * .5 }); });
    showMeet(done, i + 2 < cand.length);
  }
}
function showMeet(list, more) {
  const box = $('#meetRes'), res = [...list].sort((x, y) => x.score - y.score);
  if (!res.length) { box.innerHTML = more ? `<div class="empty">${MASCOT(true)}<div class="say">걸리는 시간을 재는 중…</div></div>` : `<div class="empty">${MASCOT(false)}<div class="say">알맞은 곳을 찾지 못했어요</div><button class="btn primary" data-act="findMeet">${ICON.refresh}다시 찾기</button></div>`; return; }
  box.innerHTML = `<div class="group" style="padding-left:2px">둘 다 비슷하게 걸리는 곳</div>` + res.map((x, i) => `<div class="meet${i ? '' : ' best'}">
    <div class="meet-top"><b>${esc(x.c.name)}</b>${i || more ? '' : '<span class="tag">추천</span>'}</div>
    <div class="meet-t"><span>${ICON.here}나 <b>${x.me}분</b></span><span>${ICON.meet}친구 <b>${x.fr}분</b></span></div>
    <div class="btn-row" style="margin:10px 0 0"><button class="btn small primary" data-pick-to="${enc(x.c)}">${ICON.go}여기로 길찾기</button><button class="btn small" data-food="${enc(x.c)}">${ICON.cafe}근처 카페·식당</button></div></div>`).join('')
    + (more ? `<p class="note" style="text-align:center">다른 곳도 재는 중…</p>` : `<p class="note">대중교통으로 지금 출발할 때 걸리는 시간이에요. 친구에게 정류장 이름을 보내 주세요.</p>`);
}

// ---------- 여러 곳 들르기: 가장 좋은 순서 ----------
// 들를 곳 사이 걸리는 시간을 모두 재고(가까우면 걷기로 바로 셈), 가능한 순서를 모두 따져 합이 가장 적은 순서를 고른다
const TOUR_MAX = 7;
let tourId = 0, tourRes = null, tourBack = false;
const tourCache = new Map();
const walkMin = m => Math.max(1, Math.round(m * 1.25 / 75));
const tdur = m => m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ' ' + (m % 60) + '분' : ''}` : `${m}분`;
const tourSig = () => JSON.stringify([S.from.type === 'here' ? 'here' : ll5(S.from), S.tour.stops.map(s => [ll5(s), s.stay || 0]), S.tour.end]);
async function legTime(a, b) {
  const d = hav([a.lat, a.lon], [b.lat, b.lon]);
  if (d < 700) return { m: walkMin(d), walk: true };
  const k = ll5(a) + '>' + ll5(b), c = tourCache.get(k);
  if (c && Date.now() - c.at < 15 * 60000) return c.v;
  const m = await quickTime(a, b);
  // 경로 서버가 답하지 않으면 거리로 어림한다 (도시 대중교통 평균 약 18 km/h + 기다림)
  if (m == null) return d < 1500 ? { m: walkMin(d), walk: true, est: true } : { m: Math.round(10 + d / 300), est: true };
  const v = walkMin(d) <= m ? { m: walkMin(d), walk: true } : { m: Math.max(1, m) };
  tourCache.set(k, { at: Date.now(), v }); return v;
}
// 0은 출발지, 1..n은 들를 곳. end: free(어디서 끝나도 됨) · back(출발지로 돌아옴) · last(마지막에 넣은 곳에서 끝)
function bestOrder(T, n, end) {
  const fixed = end === 'last' ? n : 0, free = [];
  for (let i = 1; i <= n; i++) if (i !== fixed) free.push(i);
  let best = null, bestC = Infinity; const used = [], path = [];
  const go = (at, cost) => {
    if (cost >= bestC) return;
    if (path.length === free.length) {
      const c = cost + (fixed ? T[at][fixed] : 0) + (end === 'back' ? T[at][0] : 0);
      if (c < bestC) { bestC = c; best = fixed ? [...path, fixed] : [...path]; } return;
    }
    for (const j of free) if (!used[j]) { used[j] = true; path.push(j); go(j, cost + T[at][j]); path.pop(); used[j] = false; }
  };
  go(0, 0); return { order: best, cost: bestC };
}
const orderCost = (T, order, end) => { let c = 0, at = 0; for (const j of order) { c += T[at][j]; at = j; } return c + (end === 'back' ? T[at][0] : 0); };
function openTour() {
  const o = origin(), t = S.tour, n = t.stops.length;
  const hearts = Object.values(S.loves).filter(v => v.heart && !t.stops.some(s => nkey(s) === nkey(v.p))).slice(0, 8);
  const endNote = { free: '가장 덜 걸리게 끝나는 곳도 함께 골라요', back: '다 들른 뒤 출발지로 돌아와요', last: n ? `마지막에 넣은 ${t.stops[n - 1].name}에서 끝나요` : '마지막에 넣은 곳에서 끝나요' }[t.end];
  openTool('여러 곳 들르기', `<div class="set-sec"><h3>어디서 출발해요?</h3>
    <div class="set-row">${pi('here')}<div class="grow"><b>출발</b><span>${S.from.type === 'here' ? (here ? '현재 위치' : '현재 위치를 찾는 중') : esc(S.from.name)}</span></div><button class="btn small" data-setplace="from-tour">바꾸기</button></div></div>
    <div class="set-sec"><h3>들를 곳 ${n}/${TOUR_MAX}</h3>
    ${n ? `<ol class="tour-in">${t.stops.map((s, i) => `<li><span class="num">${i + 1}</span><span class="grow"><b>${esc(s.name)}</b>${s.addr ? `<span>${esc(s.addr)}</span>` : ''}</span>
      <button class="stay" data-tstay="${i}" aria-label="${esc(s.name)}에서 머무는 시간 ${s.stay || 0}분, 바꾸기">${s.stay ? s.stay + '분' : '안 머묾'}</button><button class="icon-btn" data-untour="${i}" aria-label="${esc(s.name)} 빼기">${ICON.x}</button></li>`).join('')}</ol>`
      : `<p class="note">가야 할 곳을 넣으면 가장 덜 걸리는 순서를 찾아 드려요. 넣는 순서는 상관없어요.</p>`}
    <div class="btn-row"><button class="btn${n ? '' : ' primary'}" data-setplace="tour"${n >= TOUR_MAX ? ' disabled' : ''}>${ICON.plus}${n >= TOUR_MAX ? `${TOUR_MAX}곳까지 넣을 수 있어요` : '장소 넣기'}</button></div>
    ${hearts.length && n < TOUR_MAX ? `<div class="tour-quick"><span>하트 장소</span>${hearts.map(v => `<button class="chip" data-addtour="${enc(v.p)}">${ICON.heart}${esc(v.p.name)}</button>`).join('')}</div>` : ''}</div>
    <div class="set-sec"><h3>어디서 끝내요?</h3><div class="seg">${[['free', '어디든'], ['back', '출발지로'], ['last', '마지막 곳']].map(([k, l]) => `<button data-tend="${k}" aria-pressed="${t.end === k}">${l}</button>`).join('')}</div>
    <p class="note">${esc(endNote)}</p>
    <div class="btn-row"><button class="btn go" data-act="findTour"${!o || !n ? ' disabled' : ''}>${ICON.tour}가장 좋은 순서 찾기</button></div></div>
    <div id="tourRes"></div>`);
  if (tourRes && tourRes.sig === tourSig()) showTour();
}
function tourChanged() { tourId++; tourRes = null; save(); openTour(); }
function addTour(p) {
  const t = S.tour;
  if (t.stops.some(s => nkey(s) === nkey(p))) { toast('이미 넣은 곳이에요'); openTour(); return; }
  if (t.stops.length >= TOUR_MAX) { toast(`${TOUR_MAX}곳까지 넣을 수 있어요`); openTour(); return; }
  t.stops.push({ name: p.name, addr: p.addr || '', lat: p.lat, lon: p.lon, stay: 0 }); tourChanged();
}
async function findTour() {
  const o = origin(), st = S.tour.stops, n = st.length, end = S.tour.end, id = ++tourId; if (!o || !n) return;
  const P = [{ ...o, name: S.from.type === 'here' ? '현재 위치' : S.from.name }, ...st];
  const pairs = [];
  for (let i = 0; i <= n; i++) for (let j = 1; j <= n; j++) if (i !== j && !(end === 'last' && i === n)) pairs.push([i, j]);
  if (end === 'back') for (let i = 1; i <= n; i++) pairs.push([i, 0]);
  const T = P.map(() => P.map(() => 0)), info = P.map(() => P.map(() => null)), sig = tourSig();
  tourRes = { loading: true, done: 0, total: pairs.length, sig }; showTour();
  // 경로 서버가 한꺼번에 많이 받으면 거절하니 셋씩 묻는다
  let k = 0;
  const worker = async () => { while (k < pairs.length) { const [i, j] = pairs[k++]; const v = await legTime(P[i], P[j]); if (id !== tourId) return; T[i][j] = v.m; info[i][j] = v; tourRes.done++; const el = $('#tourProg'); if (el) el.textContent = `${tourRes.done}/${tourRes.total}`; } };
  await Promise.all([worker(), worker(), worker()]);
  if (id !== tourId) return;
  const best = bestOrder(T, n, end), given = st.map((_, i) => i + 1);
  tourRes = { P, T, info, end, sig, order: best.order, cost: best.cost, givenC: orderCost(T, given, end), stays: st.reduce((s, v) => s + (v.stay || 0), 0) };
  showTour();
}
function showTour() {
  const box = $('#tourRes'), r = tourRes; if (!box || !r) return;
  if (r.loading) { box.innerHTML = `<div class="empty">${MASCOT(true)}<div class="say">구간마다 걸리는 시간을 재는 중… <span id="tourProg">${r.done}/${r.total}</span></div></div>`; return; }
  const seq = [0, ...r.order, ...(r.end === 'back' ? [0] : [])];
  let rows = `<li class="tp start"><span class="num">${ICON.here}</span><b>${esc(r.P[0].name)}</b></li>`, est = false;
  for (let k = 1; k < seq.length; k++) {
    const a = seq[k - 1], b = seq[k], v = r.info[a][b], p = r.P[b]; est ||= v.est;
    rows += `<li class="tm">${v.walk ? ICON.walk : ICON.bus}<span>${v.est ? '약 ' : ''}${tdur(v.m)}${v.walk ? ' 걷기' : ''}</span></li>`;
    rows += b === 0 ? `<li class="tp start"><span class="num">${ICON.home}</span><b>출발지로 돌아와요</b></li>` : `<li class="tp"><span class="num">${k}</span><b>${esc(p.name)}</b>${p.stay ? `<span>${p.stay}분 머묾</span>` : ''}</li>`;
  }
  const gain = r.givenC - r.cost;
  box.innerHTML = `<div class="meet best tour-out"><div class="meet-top"><b>가장 좋은 순서</b><span class="tag">이동 ${tdur(r.cost)}</span></div>
    <div class="meet-t"><span>${ICON.clock}다 돌면 <b>${tdur(r.cost + r.stays)}</b></span>${gain >= 3 ? `<span>넣은 순서보다 <b>${tdur(gain)}</b> 덜 걸려요</span>` : ''}</div>
    <ol class="tour-seq">${rows}</ol>
    <div class="btn-row" style="margin:12px 0 0"><button class="btn go" data-act="tourGo">${ICON.go}이 순서로 길찾기</button></div></div>
    <p class="note">${gain < 3 ? '넣은 순서가 이미 가장 좋아요. ' : ''}지금 출발할 때 대중교통과 걷기로 걸리는 시간으로 골랐어요${est ? '. ‘약’은 경로 서버가 답하지 않아 거리로 어림한 시간이에요' : ''}. 길찾기를 누르면 들를 곳이 순서대로 경유지로 들어가고, 구간마다 자세한 경로를 보여 드려요.</p>`;
}
function tourGo() {
  const r = tourRes; if (!r?.order) return;
  const strip = p => ({ name: p.name, addr: p.addr || '', lat: p.lat, lon: p.lon }), seq = r.order.map(i => r.P[i]);
  let to;
  if (r.end === 'back') { const s = r.P[0]; to = S.from.type === 'here' ? { name: '출발했던 곳', addr: '', lat: +s.lat.toFixed(5), lon: +s.lon.toFixed(5) } : strip(s); S.via = seq.map(p => ({ ...strip(p), stay: p.stay || 0 })); }
  else { to = strip(seq[seq.length - 1]); S.via = seq.slice(0, -1).map(p => ({ ...strip(p), stay: p.stay || 0 })); }
  $('#tool').hidden = true; setTo(to); toast(`${seq.length}곳을 가장 좋은 순서로 넣었어요`);
}

// ---------- 근처 카페·식당 ----------
const CUISINE = { coffee_shop: '커피', italian: '이탈리안', korean: '한식', japanese: '일식', chinese: '중식', indian: '인도', thai: '태국', pizza: '피자', burger: '버거', french: '프랑스', vietnamese: '베트남', mexican: '멕시칸', sushi: '스시', ramen: '라멘', seafood: '해산물', steak_house: '스테이크', vegan: '비건', vegetarian: '채식', breakfast: '브런치', brunch: '브런치', cake: '케이크', tea: '차', bubble_tea: '버블티', turkish: '터키', greek: '그리스', spanish: '스페인', lebanese: '레바논', american: '미국식', british: '영국식', fish_and_chips: '피시앤칩스', noodle: '국수', asian: '아시안', donut: '도넛', ice_cream: '아이스크림', sandwich: '샌드위치' };
let food = { kind: 'cafe', sort: 'near' }, foodId = 0;
function openFood(c) { food = { ...food, c, osm: null, g: null }; renderFood(); loadFood(); }
// 장소: Nominatim(OpenStreetMap)에서 주변 900 m. 처음 지도에 올라온 날은 OSM API의 1판에서 읽는다
async function loadFood() {
  const { c, kind } = food, id = ++foodId, now = Date.now(), Y = 365 * 864e5;
  const dLat = 900 / 111320, dLon = 900 / (111320 * Math.cos(c.lat * R));
  let raw;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${kind}&format=jsonv2&limit=40&bounded=1&extratags=1&accept-language=${encodeURIComponent(navigator.language || 'en')}&viewbox=${(c.lon - dLon).toFixed(5)},${(c.lat + dLat).toFixed(5)},${(c.lon + dLon).toFixed(5)},${(c.lat - dLat).toFixed(5)}`);
    if (!r.ok) throw new Error(); raw = await r.json();
  } catch { if (id === foodId) { food.osm = 'error'; renderFood(); } return; }
  if (id !== foodId) return;
  food.osm = raw.filter(e => e.category === 'amenity' && (kind === 'cafe' ? e.type === 'cafe' : /restaurant|fast_food/.test(e.type)) && e.name).map(e => {
    const t = e.extratags || {}, lat = +e.lat, lon = +e.lon, st = Date.parse(t.opening_date || t.start_date || '');
    return { name: e.name, lat: +lat.toFixed(5), lon: +lon.toFixed(5), addr: (e.display_name || '').split(', ').slice(1, 3).join(', '), osm: (e.osm_type || '')[0] + e.osm_id,
      cuisine: (t.cuisine || '').split(';').map(x => CUISINE[x.trim()] || x.trim().replace(/_/g, ' ')).filter(Boolean).slice(0, 2).join(' · '), born: st || NaN, isNew: st > now - 1.5 * Y, d: hav([c.lat, c.lon], [lat, lon]) };
  });
  renderFood();
  if (food.sort === 'rating' && S.gkey) loadGoogle();
  // 처음 등록된 날 (실패해도 목록은 그대로)
  const ids = k => food.osm.filter(p => p.osm[0] === k).map(p => p.osm.slice(1) + 'v1').join(',');
  const born = new Map();
  await Promise.all([['n', 'nodes'], ['w', 'ways']].map(async ([k, kind2]) => { const q = ids(k); if (!q) return;
    try { const r = await fetch(`https://api.openstreetmap.org/api/0.6/${kind2}.json?${kind2}=${q}`); const j = await r.json(); for (const e of j.elements || []) born.set(k + e.id, Date.parse(e.timestamp)); } catch {} }));
  if (id !== foodId || !Array.isArray(food.osm)) return;
  for (const p of food.osm) { const b = born.get(p.osm); if (!p.born && b) { p.born = b; p.isNew = b > now - 1.5 * Y; } }
  renderFood();
}
async function loadGoogle() {
  const { c, kind } = food, id = foodId; food.g = 'loading'; renderFood();
  try {
    const r = await fetch('https://places.googleapis.com/v1/places:searchNearby', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': S.gkey, 'X-Goog-FieldMask': 'places.displayName,places.rating,places.userRatingCount,places.location,places.googleMapsUri,places.shortFormattedAddress,places.primaryTypeDisplayName' },
      body: JSON.stringify({ includedTypes: [kind === 'cafe' ? 'cafe' : 'restaurant'], maxResultCount: 20, rankPreference: 'POPULARITY', languageCode: 'ko', locationRestriction: { circle: { center: { latitude: c.lat, longitude: c.lon }, radius: 1200 } } }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'HTTP ' + r.status);
    if (id !== foodId) return;
    food.g = (j.places || []).filter(p => p.rating).map(p => ({ name: p.displayName?.text, lat: +p.location.latitude.toFixed(5), lon: +p.location.longitude.toFixed(5), addr: p.shortFormattedAddress || '', cuisine: p.primaryTypeDisplayName?.text || '', rating: p.rating, n: p.userRatingCount || 0, url: p.googleMapsUri, d: hav([c.lat, c.lon], [p.location.latitude, p.location.longitude]) }))
      .sort((a, b) => (b.rating * b.n + 4.2 * 25) / (b.n + 25) - (a.rating * a.n + 4.2 * 25) / (a.n + 25));
  } catch (e) { food.g = { err: String(e.message || e) }; }
  renderFood();
}
const gSearch = p => `https://www.google.com/maps/search/${encodeURIComponent(p.name)}/@${p.lat},${p.lon},18z`;
function foodRow(p) {
  return `<div class="spot"><button class="spot-main" data-pick-to="${enc({ name: p.name, addr: p.addr, lat: p.lat, lon: p.lon })}"><span class="pi">${ICON[food.kind === 'cafe' ? 'cafe' : 'food']}</span>
    <span class="pt"><b>${esc(p.name)}${p.isNew ? '<em class="new">NEW</em>' : ''}</b><span>${[loveOf(p)?.rate ? `내 별점 ${'★'.repeat(loveOf(p).rate)}` : '', p.rating ? `★ ${p.rating.toFixed(1)} (${p.n.toLocaleString()})` : '', p.cuisine, dist(p.d), p.isNew && p.born ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short' }).format(p.born) + ' 지도에 등록' : ''].filter(Boolean).map(esc).join(' · ')}</span></span></button>
    ${wantBtn({ name: p.name, addr: p.addr, lat: p.lat, lon: p.lon, kind: food.kind })}${heartBtn({ name: p.name, addr: p.addr, lat: p.lat, lon: p.lon }, food.kind)}<button class="icon-btn" data-place="${enc({ name: p.name, addr: p.addr, lat: p.lat, lon: p.lon, kind: food.kind })}" aria-label="${esc(p.name)} 평점·리뷰·메뉴 보기">${ICON.info}</button></div>`;
}
function renderFood() {
  const { c, kind, sort } = food, seg = (k, list) => `<div class="seg">${list.map(([v, n]) => `<button data-${k}="${v}" aria-pressed="${food[k === 'fkind' ? 'kind' : 'sort'] === v}">${n}</button>`).join('')}</div>`;
  let body = '';
  const src = sort === 'rating' && S.gkey ? food.g : food.osm;
  if (sort === 'rating' && !S.gkey) {
    body = `<div class="set-sec" style="text-align:center">${MASCOT(false)}<h3 style="margin-top:6px">평점 높은 ${kind === 'cafe' ? '카페' : '식당'}</h3><p class="note">Google 지도에서 이 근처의 평점 높은 ${kind === 'cafe' ? '카페' : '식당'}를 찾아 열어요.<br>열린 뒤 위쪽 <b>평점</b> 필터에서 <b>4.5 이상</b>을 고르면 그런 곳만 보여요.</p>
      <div class="btn-row"><a class="btn primary" href="https://www.google.com/maps/search/${encodeURIComponent(kind === 'cafe' ? 'top rated cafes' : 'top rated restaurants')}/@${c.lat},${c.lon},16z" target="_blank" rel="noopener">${ICON.map}Google 지도에서 평점 높은 곳 보기</a></div>
      <p class="note">설정에 Google Places API 키를 넣으면 앱 안에서 평점 순 목록을 보여 줘요.</p></div>`;
  } else if (src === null || src === 'loading' || src === undefined) body = `<div class="empty">${MASCOT(true)}<div class="say">근처를 둘러보는 중…</div></div>`;
  else if (src === 'error') body = `<div class="empty">${MASCOT(false)}<div class="say">장소 서버가 바빠요</div><button class="btn primary" data-act="foodRetry">${ICON.refresh}다시 시도</button></div>`;
  else if (src.err) body = `<div class="empty">${MASCOT(false)}<div class="say">Google에서 받지 못했어요</div><div class="note">${esc(src.err)}</div></div>`;
  else {
    let L = [...src];
    if (sort === 'near') L.sort((a, b) => a.d - b.d);
    if (sort === 'new') L = L.filter(p => p.isNew).sort((a, b) => b.born - a.born);
    body = L.length ? L.slice(0, 40).map(foodRow).join('') + `<p class="note">${sort === 'new' ? 'OpenStreetMap 지도에 최근 1년 반 사이 처음 올라온 곳이에요. 실제 개업일과 다를 수 있어요. ' : ''}ⓘ를 누르면 평점·리뷰·인기 메뉴를, 책갈피를 누르면 나중에 가볼 곳에 담아요.</p>`
      : `<div class="empty">${MASCOT(false)}<div class="say">${sort === 'new' ? '근처에 새로 생긴 곳이 아직 없어요' : '근처에서 찾지 못했어요'}</div></div>`;
  }
  openTool(kind === 'cafe' ? '근처 카페' : '근처 식당', `<p class="note" style="margin:0 2px 10px">${ICON.pin.replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-3px"')} ${esc(c.name || '이 근처')} 주변 900 m</p>
    ${seg('fkind', [['cafe', '카페'], ['restaurant', '식당']])}<div style="height:8px"></div>${seg('fsort', [['near', '가까운 순'], ['new', '새로 생긴 곳'], ['rating', '평점 좋은 곳']])}<div class="spots">${body}</div>`);
}
const foodCenter = v => v === 'to' && S.to ? S.to : v === 'here' ? (here ? { name: '내 위치', ...here } : { name: '지도 가운데', lat: map.getCenter().lat, lon: map.getCenter().lng }) : JSON.parse(v);

// ---------- 설정 ----------
function renderSettings() {
  const pl = (k, ic, label) => { const p = S[k]; return `<div class="set-row"><span class="pi" style="width:36px;height:36px;border-radius:50%;background:var(--well);display:grid;place-items:center">${ICON[ic]}</span><div class="grow"><b>${label}</b><span>${p ? esc(p.addr || (p.lat.toFixed(4) + ', ' + p.lon.toFixed(4))) : '설정 안 함'}</span></div>
    <button class="btn" data-setplace="${k}">검색</button><button class="btn" data-sethere="${k}">현재 위치</button>${p && k === 'work' ? `<button class="icon-btn" data-clear="${k}" aria-label="${label} 지우기">${ICON.x}</button>` : ''}</div>`; };
  $('#setBody').innerHTML = `
  ${loadAllFonts()}<div class="set-sec"><h3>글씨 크기</h3><div class="seg">${[[.88, '작게'], [1, '보통'], [1.15, '크게'], [1.3, '아주 크게']].map(([v, n]) => `<button data-fsize="${v}" aria-pressed="${(S.fsize || 1) === v}">${n}</button>`).join('')}</div></div>
  <div class="set-sec"><h3>글씨체</h3><div class="fonts">${FONTS.map(([k, n, fam, fsa]) => `<button class="fontpick" data-fontpick="${k}" aria-pressed="${(S.font || 'pen') === k}" style="font-family:${fam ? `'${fam}',` : ''}-apple-system,sans-serif;font-size-adjust:${fsa || 'none'}">${n}<small>가나다 Abc 123</small></button>`).join('')}</div></div>
  <div class="set-sec"><h3>테마</h3><div class="themes">${THEMES.map(([k, n, bg, ac]) => `<button class="theme" data-themepick="${k}" aria-pressed="${(S.theme || 'auto') === k}"><span class="sw" style="background:${k === 'auto' ? 'linear-gradient(135deg,#F6F7FB 50%,#14161C 50%)' : bg}"><i style="background:${ac || '#8AB0FF'}"></i></span>${n}</button>`).join('')}</div></div>
  <div class="set-sec"><h3>집과 회사</h3>${pl('home', 'home', '집')}${pl('work', 'work', '회사')}</div>
  <div class="set-sec"><h3>내 노선 · 좋아하는 버스와 노선</h3>
    <div class="stars">${S.stars.map(s => `<span class="chip">${ICON.star.replace('<svg', '<svg style="width:15px;height:15px;color:#d18b00;fill:currentColor"')}${esc(s)}<button data-unstar="${esc(s)}" aria-label="${esc(s)} 빼기">${ICON.x}</button></span>`).join('') || '<span class="note">아직 없어요</span>'}</div>
    <form class="add" id="starForm"><input id="starIn" placeholder="노선 번호 · 예: 1, N1, Jubilee, 2호선" aria-label="노선 번호" autocomplete="off"><button class="btn primary">추가</button></form>
    <p class="note">'내 노선' 탭은 이 노선이 들어간 경로만 보여줘요. 경로 상세에서 노선을 바로 추가할 수도 있어요.</p></div>
  <div class="set-sec"><h3>즐겨찾기</h3>${S.favs.length ? S.favs.map((f, i) => `<div class="set-row"><div class="grow"><b>${esc(f.name)}</b><span>${esc(f.addr || '')}</span></div><button class="icon-btn" data-unfav="${i}" aria-label="${esc(f.name)} 지우기">${ICON.x}</button></div>`).join('') : '<p class="note">검색 결과의 별을 눌러 추가하세요.</p>'}</div>
  <div class="set-sec"><h3>장소 메모</h3><div class="set-row">${pi('note')}<div class="grow"><b>${Object.keys(S.notes).length}곳</b><span>화장실·와이파이 비밀번호</span></div><button class="btn small" data-act="notes">보기</button></div>
    <div class="set-row">${pi('heart')}<div class="grow"><b>하트 ${Object.values(S.loves).filter(v => v.heart).length}곳 · 리뷰 ${Object.values(S.loves).filter(v => v.rate || v.review).length}개</b><span>내가 좋아하는 카페·식당</span></div><button class="btn small" data-act="loves">보기</button></div></div>
  <div class="set-sec"><h3>Google 평점 (선택)</h3><p class="note" style="margin-top:0">Google Places API 키를 넣으면 카페·식당의 Google 평점 순 목록을 앱 안에서 보여 줘요. 키는 이 기기에만 저장되고 Google에만 보내져요. 키가 없어도 Google 지도 링크로 평점을 볼 수 있어요.</p>
    ${S.gkey ? `<div class="set-row"><div class="grow"><b>키 저장됨</b><span>····${esc(S.gkey.slice(-4))}</span></div><button class="btn small" data-act="delkey">지우기</button></div>` : `<form class="add" id="gkeyForm"><input id="gkeyIn" type="password" placeholder="API 키 붙여넣기" aria-label="Google Places API 키" autocomplete="off"><button class="btn primary">저장</button></form>`}</div>
  <div class="set-sec"><h3>AI 메모 정리 (선택)</h3><p class="note" style="margin-top:0">Claude API 키를 넣으면 장소 메모를 Claude가 읽고 한 줄 요약과 핵심 정리로 바꿔 줘요. 키는 이 기기에만 저장되고 Anthropic에만 보내져요. 사용한 만큼 API 요금이 나가요. 키가 없으면 휴대폰 안에서 간단히 정리해요.</p>
    ${S.akey ? `<div class="set-row"><div class="grow"><b>키 저장됨</b><span>····${esc(S.akey.slice(-4))}</span></div><button class="btn small" data-act="delakey">지우기</button></div>` : `<form class="add" id="akeyForm"><input id="akeyIn" type="password" placeholder="Claude API 키 붙여넣기" aria-label="Claude API 키" autocomplete="off"><button class="btn primary">저장</button></form>`}</div>
  <div class="set-sec"><h3>거리 단위</h3><div class="seg">${[['auto', '자동'], ['km', 'km · m'], ['mi', 'mi · ft']].map(([u, n]) => `<button data-units="${u}" aria-pressed="${S.units === u}">${n}</button>`).join('')}</div></div>
  <div class="set-sec"><h3>정보</h3><p class="note">경로: Transitous (유럽·미주·한국 등 공개 시간표와 실시간 정보). 요금은 런던·파리·브뤼셀·뉴욕·수도권의 2025년 교통카드 요금으로 어림한 값이에요. 카페·식당: OpenStreetMap. 장소 검색: Photon·OpenStreetMap, 영국 우편번호 postcodes.io. 지도: OpenStreetMap.<br>집·회사·즐겨찾기는 이 기기에만 저장돼요. 경로를 찾을 때 출발·도착 좌표가 경로 서버로, 검색어가 검색 서버로 보내져요.</p>
  <button class="btn" data-act="reset" style="margin-top:8px">모든 설정 지우기</button></div>`;
  const af = $('#akeyForm'); if (af) af.onsubmit = e => { e.preventDefault(); const v = $('#akeyIn').value.trim(); if (v) { S.akey = v; save(); renderSettings(); toast('키를 저장했어요'); } };
  const gf = $('#gkeyForm'); if (gf) gf.onsubmit = e => { e.preventDefault(); const v = $('#gkeyIn').value.trim(); if (v) { S.gkey = v; save(); renderSettings(); toast('키를 저장했어요'); } };
  $('#starForm').onsubmit = e => { e.preventDefault(); const v = $('#starIn').value.trim(); if (v && !S.stars.some(s => norm(s) === norm(v))) { S.stars.push(v); save(); renderSettings(); render(); } };
}

// ---------- 알림 ----------
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200); }

// ---------- 이벤트 ----------
$('#fromBtn').onclick = () => openSearch('from');
$('#toBtn').onclick = () => openSearch('to');
$('#findBtn').onclick = () => openSearch('place');
$('#gearBtn').onclick = () => { renderSettings(); $('#settings').hidden = false; };
$('#viaBtn').onclick = () => { if (!S.to) { toast('목적지를 먼저 골라 주세요'); return; } openSearch('via'); };
$('#swapBtn').onclick = () => {
  if (!S.to) return;
  const o = origin(); if (!o) { toast('현재 위치를 아직 몰라요'); return; }
  const newFrom = { type: 'place', ...S.to }, newTo = S.from.type === 'here' ? { name: '출발했던 곳', addr: '', lat: +o.lat.toFixed(5), lon: +o.lon.toFixed(5) } : { name: S.from.name, addr: S.from.addr, lat: S.from.lat, lon: S.from.lon };
  S.from = newFrom; S.to = newTo; save(); plan();
};
if (S.lineMap) setLineMap(true);
$('#lineMapBtn').onclick = () => { setLineMap(!S.lineMap); toast(S.lineMap ? '노선도 지도로 바꿨어요 · 노선 목록은 아래 지하철 노선도 칸에서' : '보통 지도로 돌아왔어요'); };
$('#locBtn').onclick = () => { if (!here) { toast(locErr || '위치를 찾는 중이에요'); return; } follow = !follow || !live; $('#locBtn').classList.toggle('on', follow); map.setView([here.lat, here.lon], Math.max(map.getZoom(), 15)); };
map.on('dragstart', () => { if (follow) { follow = false; $('#locBtn').classList.remove('on'); } });
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-close]'); if (!t) return;
  const d = t.dataset;
  if (t.hasAttribute('data-close')) { t.closest('.panel').hidden = true; return; }
  if (d.mode) { S.mode = d.mode; save(); if (d.mode === 'bus' && plans?.list && !plans.busMore) { plan(); return; } if (d.mode === 'mine') loadLine(); const L0 = listFor(S.mode); selKey = L0[0]?.key ?? null; view = 'list'; render(); drawRoute(); if (current()) fitRoute(); return; }
  if (d.key) { if (selKey === d.key) { view = 'detail'; render(); } else { selKey = d.key; render(); drawRoute(); fitRoute(); } return; }
  if ('sumopen' in d) { const b = $('#sumHere'), open = t.getAttribute('aria-expanded') !== 'true', p = Object.values(S.loves).find(v => nkey(v.p) === b?.dataset.k)?.p; if (p) b.innerHTML = sumHtml(p, open); return; }
  if (d.pick) { pick(d.pick === 'here' ? 'here' : JSON.parse(d.pick)); return; }
  if (d.fav) { const p = JSON.parse(d.fav); S.favs = isFav(p) ? S.favs.filter(f => !(Math.abs(f.lat - p.lat) < 1e-4 && Math.abs(f.lon - p.lon) < 1e-4)) : [...S.favs, p]; save(); t.classList.toggle('on', isFav(p)); toast(isFav(p) ? '즐겨찾기에 추가했어요' : '즐겨찾기에서 뺐어요'); return; }
  if (d.quick) { const p = d.quick === 'home' ? S.home : d.quick === 'work' ? S.work : S.favs[+d.quick.slice(3)]; if (p) setTo({ ...p }); return; }
  if (d.pickline) { S.pickLine = d.pickline; save(); loadLine(); const L0 = listFor('mine'); selKey = L0[0]?.key ?? null; view = 'list'; render(); drawRoute(); if (current()) fitRoute(); return; }
  if (d.lineshow) { showLine(JSON.parse(d.lineshow)); return; }
  if (d.star) { const n = d.star; S.stars = S.stars.some(s => lineKey(s) === lineKey(n)) ? S.stars.filter(s => lineKey(s) !== lineKey(n)) : [...S.stars, n]; save(); render();
    if ('linestar' in d) { const on = S.stars.some(s => lineKey(s) === lineKey(n)); t.classList.toggle('primary', !on); t.innerHTML = ICON.star + (on ? '내 노선에 있음' : '내 노선에 넣기'); toast(on ? n + ' 노선을 내 노선에 넣었어요' : n + ' 노선을 내 노선에서 뺐어요'); }
    return; }
  if (d.unstar) { S.stars = S.stars.filter(s => s !== d.unstar); save(); renderSettings(); render(); return; }
  if (d.unfav) { S.favs.splice(+d.unfav, 1); save(); renderSettings(); return; }
  if (d.units) { S.units = d.units; save(); renderSettings(); render(); return; }
  if (d.setplace) { $('#settings').hidden = true; $('#tool').hidden = true; meetBack = tourBack = false; if (d.setplace === 'from-meet') { meetBack = true; openSearch('from'); } else if (d.setplace === 'from-tour') { tourBack = true; openSearch('from'); } else openSearch(d.setplace); return; }
  if (d.nearfood) { const x = JSON.parse(d.nearfood); $('#search').hidden = true; food.kind = x.kind; openFood(x.c); return; }
  if (d.addtour) { addTour(JSON.parse(d.addtour)); return; }
  if (d.untour) { S.tour.stops.splice(+d.untour, 1); tourChanged(); return; }
  if (d.tstay) { const v = S.tour.stops[+d.tstay], steps = [0, 15, 30, 60, 90, 120]; v.stay = steps[(steps.indexOf(v.stay || 0) + 1) % steps.length]; save(); if (tourRes?.order) { tourRes.stays = S.tour.stops.reduce((s, x) => s + (x.stay || 0), 0); tourRes.P = [tourRes.P[0], ...S.tour.stops]; tourRes.sig = tourSig(); } openTour(); return; }
  if (d.tend) { S.tour.end = d.tend; tourChanged(); return; }
  if (d.wtype) { document.querySelectorAll('[data-wtype]').forEach(b => b.setAttribute('aria-pressed', b === t)); $('#wLabel').textContent = d.wtype === 'arrive' ? '이때까지 도착하고 싶어요' : d.wtype === 'now' ? '지금 바로 출발해요' : '이때 출발해요'; $('#whenIn').disabled = d.wtype === 'now'; return; }
  if (d.wquick) { const q = d.wquick, x = new Date(); let t; if (q.startsWith('tom')) { x.setDate(x.getDate() + 1); x.setHours(+q.slice(3), 0, 0, 0); t = +x; } else t = Math.ceil((Date.now() + +q * 60000) / 300000) * 300000; $('#whenIn').value = toInput(t); if (document.querySelector('[data-wtype=now]')?.getAttribute('aria-pressed') === 'true') document.querySelector('[data-wtype=depart]').click(); return; }
  if (d.fsize) { S.fsize = +d.fsize; save(); applyFont(); renderSettings(); return; }
  if (d.fontpick) { S.font = d.fontpick; save(); applyFont(); renderSettings(); return; }
  if (d.themepick) { S.theme = d.themepick; save(); applyTheme(); renderSettings(); return; }
  if (d.unvia) { S.via.splice(+d.unvia, 1); save(); renderTrip(); plan(); return; }
  if (d.stay) { const v = S.via[+d.stay], steps = [0, 15, 30, 60, 90]; v.stay = steps[(steps.indexOf(v.stay || 0) + 1) % steps.length]; save(); renderTrip(); plan(); return; }
  if (d.food) { $('#tool').hidden = true; openFood(foodCenter(d.food)); return; }
  if (d.fkind) { food.kind = d.fkind; food.osm = food.g = null; renderFood(); loadFood(); return; }
  if (d.fsort) { food.sort = d.fsort; renderFood(); if (d.fsort === 'rating' && S.gkey && (!food.g || food.g.err)) loadGoogle(); return; }
  if (d.pickTo) { const p = JSON.parse(d.pickTo); $('#tool').hidden = true; setTo({ name: p.name, addr: p.addr || '', lat: p.lat, lon: p.lon }); return; }
  if (d.note) { $('#tool').hidden = true; openNote(JSON.parse(d.note)); return; }
  if (d.want) { const p = JSON.parse(d.want), on = !loveOf(p)?.want; setLove(p, { want: on, ...(p.kind ? { kind: p.kind } : {}) });
    document.querySelectorAll('[data-want]').forEach(b => { if (nkey(JSON.parse(b.dataset.want)) === nkey(p)) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (b.classList.contains('btn')) b.innerHTML = ICON.bookmark + (on ? '가볼 곳에 담음' : '가볼 곳에 담기'); } });
    toast(on ? '나중에 가볼 곳에 담았어요' : '가볼 곳에서 뺐어요'); return; }
  if (d.place) { openPlace(JSON.parse(d.place)); return; }
  if (d.heart) { const p = JSON.parse(d.heart), on = !loveOf(p)?.heart; setLove(p, { heart: on, ...(p.kind ? { kind: p.kind } : {}) });
    document.querySelectorAll('[data-heart]').forEach(b => { if (nkey(JSON.parse(b.dataset.heart)) === nkey(p)) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } });
    toast(on ? '하트 장소에 담았어요 ♥' : '하트를 뺐어요'); return; }
  if (d.love) { openLove(JSON.parse(d.love)); return; }
  if (d.rate) { const n = +d.rate; document.querySelectorAll('[data-rate]').forEach(b => { b.classList.toggle('on', +b.dataset.rate <= n); b.setAttribute('aria-checked', +b.dataset.rate === n); }); $('.rate-pick').dataset.v = n; return; }
  if (d.savelove) { const p = JSON.parse(d.savelove), pick = $('.rate-pick'), cur = loveOf(p)?.rate || 0;
    setLove(p, { rate: pick.dataset.v ? +pick.dataset.v : cur, review: $('#lvText').value.trim(), day: $('#lvDay').value, heart: $('#lvHeart').checked }); if (memoSrc(loveOf(p))) summarize(p);
    toast('리뷰를 저장했어요'); openLoves(); if (view === 'detail') render(); return; }
  if (d.dellove) { delete S.loves[nkey(JSON.parse(d.dellove))]; save(); drawEnds(); toast('지웠어요'); openLoves(); if (view === 'detail') render(); return; }
  if (d.lovetab) { lovesTab = d.lovetab; openLoves(); return; }
  if (d.savenote) { const p = JSON.parse(d.savenote), v = id => $(id).value.trim(), n = { p: { name: p.name, addr: p.addr || '', lat: p.lat, lon: p.lon }, wc: v('#nWc'), ssid: v('#nSsid'), pw: v('#nPw'), memo: v('#nMemo') };
    if (n.wc || n.ssid || n.pw || n.memo) S.notes[nkey(p)] = n; else delete S.notes[nkey(p)]; save(); toast('메모를 저장했어요'); openNotes(); render(); return; }
  if (d.delnote) { delete S.notes[nkey(JSON.parse(d.delnote))]; save(); toast('메모를 지웠어요'); openNotes(); render(); return; }
  if (t.hasAttribute('data-reveal')) { t.classList.toggle('shown'); return; }
  if (d.copy) { navigator.clipboard?.writeText(d.copy).then(() => toast('복사했어요'), () => toast('복사하지 못했어요')); return; }
  if (d.sethere) { if (!here) { toast(locErr || '위치를 찾는 중이에요'); return; } S[d.sethere] = { name: d.sethere === 'home' ? '집' : '회사', addr: '현재 위치에서 저장', lat: +here.lat.toFixed(5), lon: +here.lon.toFixed(5) }; save(); renderSettings(); toast('저장했어요'); return; }
  if (d.clear) { S[d.clear] = null; save(); renderSettings(); return; }
  const act = d.act;
  if (act === 'list') { view = 'list'; render(); }
  else if (act === 'live') startLive();
  else if (act === 'stop') stopLive();
  else if (act === 'replan') plan();
  else if (act === 'pickFrom') openSearch('from');
  else if (act === 'settings') { renderSettings(); $('#settings').hidden = false; }
  else if (act === 'meet') openMeet();
  else if (act === 'findMeet') findMeet();
  else if (act === 'atStop') { if (live) { const nx = stopMarks.find(s => !s.st.closed && s.along > live.last + 30); if (nx) { live.manual = nx.along; live.last = nx.along; toast(nx.name + '에 왔어요'); } updateLive(); } }
  else if (act === 'tour') openTour();
  else if (act === 'when') openWhen();
  else if (act === 'whenApply') whenApply();
  else if (act === 'findTour') findTour();
  else if (act === 'tourGo') tourGo();
  else if (act === 'lines') { $('#settings').hidden = true; openLines(); }
  else if (act === 'lineMapToggle') { setLineMap(!S.lineMap); t.classList.toggle('primary', S.lineMap); t.textContent = S.lineMap ? '켜짐' : '켜기'; }
  else if (act === 'lineClear') { lineLayer?.remove(); lineLayer = null; $('#lineInfo').innerHTML = ''; }
  else if (act === 'notes') { $('#settings').hidden = true; openNotes(); }
  else if (act === 'alerts') { S.alerts = !S.alerts; save(); if (S.alerts) primeAlerts(); toast(S.alerts ? '내릴 곳 알림을 켰어요' : '내릴 곳 알림을 껐어요'); updateLive(); }
  else if (act === 'loves') { $('#settings').hidden = true; openLoves(); }
  else if (act === 'foodRetry') { food.osm = null; renderFood(); loadFood(); }
  else if (act === 'delkey') { S.gkey = ''; save(); renderSettings(); }
  else if (act === 'delakey') { S.akey = ''; save(); renderSettings(); }
  else if (act === 'reset') { if (t.dataset.sure) { localStorage.removeItem(KEY); location.reload(); } else { t.dataset.sure = 1; t.textContent = '한 번 더 누르면 지워져요'; } }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.panel').forEach(p => p.hidden = true); });

// 시간이 흐르면 다시 그리고, 오래된 경로는 새로 찾는다
setInterval(() => {
  if (live) { updateLive(); return; }
  if (document.hidden) return;
  if (plans?.at && Date.now() - plans.at > 3 * 60000 && navigator.onLine) plan(); else if (plans?.list && view === 'list') render();
}, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && plans?.at && Date.now() - plans.at > 60000 && !live && navigator.onLine) plan(); });
// 안내 중에는 위치가 안 와도(지하) 시간표 추정으로 자주 다시 그린다
setInterval(() => { if (live && !document.hidden) updateLive(); }, 8000);
addEventListener('online', () => { if (!live) { if (plans?.stale || plans?.error) plan(); else render(); } else updateLive(); });
addEventListener('offline', () => { if (live) updateLive(); else render(); });

// ---------- 시작 ----------
applyFont();
applyTheme();
setSheet('half');
render();
startWatch();
const restored = restoreLive();
if (restored) toast('하던 안내를 이어서 해요');
else if (S.from.type !== 'here' && S.to) plan();
else if (S.to) fitRoute();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
