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
  // 글자 없는 깔끔한 바탕 지도 (Esri 밝은 회색) — 지명은 아래 areas 로 한국어만 몇 곳 얹음
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16,
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
  }).addTo(map);
  // 바탕 지도 두 색 입히기: Esri 회색 바다(밝기 .816)는 푸른색, 땅(.937)은 따뜻한 흰색, 도로(1)는 흰색
  (function () {
    var stops = [[0, [61, 90, 102]], [0.816, [176, 210, 222]], [0.9, [236, 238, 232]], [0.937, [247, 245, 239]], [1, [255, 255, 255]]];
    var at = function (l, ch) {
      for (var i = 1; i < stops.length; i++) if (l <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], t = (l - a[0]) / (b[0] - a[0]);
        return ((a[1][ch] + (b[1][ch] - a[1][ch]) * t) / 255).toFixed(3);
      }
      return '1';
    };
    var tbl = function (ch) { var v = []; for (var i = 0; i <= 200; i++) v.push(at(i / 200, ch)); return v.join(' '); };
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.innerHTML = '<filter id="duo" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer>' +
      '<feFuncA type="discrete" tableValues="0 1"/><feFuncR type="table" tableValues="' + tbl(0) + '"/><feFuncG type="table" tableValues="' + tbl(1) + '"/><feFuncB type="table" tableValues="' + tbl(2) + '"/>' +
      '</feComponentTransfer></filter>';
    document.body.appendChild(svg);
  })();
  var areas = [
    { name: '타이만', lat: 12.93, lng: 100.74, cls: 'sea' },
    { name: '시라차', lat: 13.165, lng: 100.915 },
    { name: '사타힙', lat: 12.66, lng: 100.905 },
    { name: '우타파오 공항', lat: 12.68, lng: 101.005 }
  ];
  areas.forEach(function (a) {
    L.marker([a.lat, a.lng], { icon: L.divIcon({ className: 'area ' + (a.cls || ''), html: '<span>' + a.name + '</span>', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(map);
  });

  // 파타야 시내 (수박 로고)
  var c = D.center;
  var hubMarker = L.marker([c.lat, c.lng], {
    icon: L.divIcon({ className: 'hub', html: '<img src="images/logo.png" alt="">', iconSize: shot ? [58, 58] : narrow ? [34, 34] : [44, 44] }), zIndexOffset: 1000, keyboard: false
  }).addTo(map);
  // 휴대폰에선 이름표가 람차방과 겹쳐서 '파타야 시내' 글자는 컴퓨터·그림에서만
  if (!narrow) hubMarker.bindTooltip(c.name, { permanent: true, direction: 'left', offset: [shot ? -33 : -26, 0], className: 't-center' });

  // 시내 → 골프장 곡선 (거리가 아니라 방향만 보여 주는 장식선)
  var arc = function (b) {
    var ax = c.lng, ay = c.lat, bx = b.lng, by = b.lat, dx = bx - ax, dy = by - ay;
    var mx = (ax + bx) / 2 - dy * 0.18, my = (ay + by) / 2 + dx * 0.18, pts = [];
    for (var i = 0; i <= 24; i++) {
      var t = i / 24, u = 1 - t;
      pts.push([u * u * ay + 2 * u * t * my + t * t * by, u * u * ax + 2 * u * t * mx + t * t * bx]);
    }
    return pts;
  };

  var offs = { left: [-11, 0], right: [11, 0], top: [0, -11], bottom: [0, 11] };
  var markers = {};
  var bounds = [[c.lat, c.lng]];
  D.points.forEach(function (p) {
    var t = tier(p.max);
    L.polyline(arc(p), { weight: 2, opacity: 1, className: 'arc ' + t, interactive: false }).addTo(map);
    var m = L.circleMarker([p.lat, p.lng], { radius: 7, weight: 3, color: '#fff', fillOpacity: 1, className: 'dot ' + t }).addTo(map);
    var side = (narrow && smallSide[p.name]) || p.side || 'right';
    // 이름표: 흰 바탕에 골프장 이름 + 색깔 시간 칸 ('약'은 빼고 짧게, 팝업엔 그대로)
    m.bindTooltip('<span class="nm">' + esc(p.name) + '</span><span class="tm">' + esc(p.time.replace(/^약 /, '')) + '</span>', { permanent: true, direction: side, offset: offs[side], className: 'tag t-' + t, interactive: true });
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
