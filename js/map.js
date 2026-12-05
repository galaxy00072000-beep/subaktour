/* 골프장 이동 시간 지도 — 데이터는 data/golf-map.js (window.SUBAK_MAP)
   ?shot=1 : 블로그·카톡용 캡처 모드 (지도와 제목·범례만) */
(function () {
  'use strict';
  var D = window.SUBAK_MAP;
  var shot = /[?&]shot=1/.test(location.search);
  if (shot) document.body.classList.add('shot');

  var tier = function (max) { return max <= 30 ? 'near' : max <= 45 ? 'mid' : 'far'; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var track = function (name, params) { try { if (window.gtag) window.gtag('event', name, params || {}); } catch (e) { } };

  // 안내 문구
  document.getElementById('note').textContent = '※ ' + D.note;

  // 가까운 순 목록 (지도가 안 떠도 보이게 먼저 그림)
  var sorted = D.points.slice().sort(function (a, b) { return a.max - b.max || a.name.localeCompare(b.name, 'ko'); });
  var list = document.getElementById('list');
  sorted.forEach(function (p) {
    var li = document.createElement('li');
    li.className = 'pt ' + tier(p.max);
    li.innerHTML = '<i class="d ' + tier(p.max) + '"></i><b>' + esc(p.name) + '</b><span class="tm">' + esc(p.time) + '</span>' +
      '<span class="dir">' + esc(p.dir) + (p.courses.length > 1 ? ' · ' + esc(p.courses.join(', ')) : '') + '</span>';
    li.tabIndex = 0;
    li.dataset.name = p.name;
    list.appendChild(li);
  });

  if (!window.L) return; // 지도 라이브러리를 못 불러온 경우: 목록만 보여 줌

  var map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.25, attributionControl: true });
  // 휴대폰처럼 좁은 화면: 이름표 자리를 몇 군데 바꿔 겹치지 않게
  var narrow = map.getSize().x < 560;
  var smallSide = { '카오키여우': 'top' };
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 16, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  // ★ 파타야 시내
  var c = D.center;
  L.marker([c.lat, c.lng], {
    icon: L.divIcon({ className: 'star', html: '★', iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 1000, keyboard: false
  }).addTo(map).bindTooltip(c.name, { permanent: true, direction: narrow ? 'top' : 'left', offset: narrow ? [0, -12] : [-12, 0], className: 't-center' });

  var offs = { left: [-9, 0], right: [9, 0], top: [0, -9], bottom: [0, 9] };
  var markers = {};
  var bounds = [[c.lat, c.lng]];
  D.points.forEach(function (p) {
    var t = tier(p.max);
    var m = L.circleMarker([p.lat, p.lng], { radius: 8, weight: 2, color: '#fff', fillOpacity: 1, className: 'dot ' + t }).addTo(map);
    var side = (narrow && smallSide[p.name]) || p.side || 'right';
    // 휴대폰에선 '약 '을 숨겨 이름표를 짧게 (css .ya)
    m.bindTooltip('<b>' + esc(p.name) + '</b> ' + esc(p.time).replace(/^약 /, '<i class="ya">약 </i>'), { permanent: true, direction: side, offset: offs[side], className: 't-' + t, interactive: true });
    var pop = (p.photo ? '<img src="' + esc(p.photo) + '" alt="' + esc(p.name) + ' 골프장" width="240" height="150" loading="lazy">' : '') +
      '<b>' + esc(p.name) + '</b>' +
      (p.courses.length > 1 ? '<span class="cs">' + esc(p.courses.join(' · ')) + '</span>' : '') +
      '<span>' + esc(p.dir) + '</span><span class="tm ' + t + '">시내에서 ' + esc(p.time) + '</span>';
    m.bindPopup(pop, { maxWidth: 260, className: 'gpop' });
    m.on('popupopen', function () { track('map_open_course', { course: p.name }); });
    m.getTooltip().on('click', function () { m.openPopup(); });
    markers[p.name] = m;
    bounds.push([p.lat, p.lng]);
  });

  // 이름표가 점 옆으로 나가므로 좌우 여백을 넉넉히 (오른쪽 이름표가 더 김)
  var fit = function () {
    if (shot) return map.fitBounds(bounds, { padding: [70, 150] });
    var small = map.getSize().x < 560;
    map.fitBounds(bounds, small ? { paddingTopLeft: [55, 25], paddingBottomRight: [95, 25] } : { paddingTopLeft: [130, 40], paddingBottomRight: [190, 40] });
  };
  fit();
  // 가로 폭이 바뀔 때만 다시 맞춤 (휴대폰 스크롤로 주소창이 접힐 때 손님이 확대한 화면이 풀리지 않게)
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    map.invalidateSize();
    fit();
  });

  // 목록 누르면 지도에서 열기
  var open = function (e) {
    var li = e.target.closest('li.pt'); if (!li) return;
    var m = markers[li.dataset.name]; if (!m) return;
    document.getElementById('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
    m.openPopup();
  };
  list.addEventListener('click', open);
  list.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(e); });
})();
