/* 홈(index.html, 2026-12-23 새 디자인): 첫 화면 영상 + 이번 주 코스 상태(블로그) + 골프장 3단계 탭 (요금 없음, 사실은 공식 블로그·golf-guide 기준). 견적 계산기는 quote.html */
(function () {
  /* 첫 화면 영상: 움직임 줄이기 설정이면 멈추고 포스터 사진만 */
  var vid = document.getElementById('h3video');
  if (vid && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    vid.removeAttribute('autoplay'); vid.pause(); vid.classList.add('still');
  }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* 이번 주 코스 상태: data/blog-latest.js (tools/블로그최신글.py 가 만듦). 없거나 비면 칸 숨김 */
  var B = window.SUBAK_BLOG, pbox = document.getElementById('h3posts');
  if (B && B.posts && B.posts.length && pbox) {
    var FALL = 'images/home/hero-waterside.jpg';
    pbox.innerHTML = B.posts.slice(0, 3).map(function (p) {
      var d = (p.d || '').split('-');
      var ds = d.length === 3 ? (+d[1]) + '월 ' + (+d[2]) + '일' : '';
      return '<li><a href="' + esc(p.u) + '" target="_blank" rel="noopener">' +
        '<img src="' + esc(p.img || FALL) + '" alt="" loading="lazy" width="500" height="500" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=\'' + FALL + '\'">' +
        '<span class="h3-pdate">' + esc(ds) + ' 블로그</span><b>' + esc(p.t) + '</b></a></li>';
    }).join('');
    document.getElementById('status').hidden = false;
  }

  /* 골프장 고르기: prices.js golfTiers (사장님 2026-12-22 확정) + 사진(golf.photo) + 이동 시간(golf-map.js).
     설명은 공식 블로그·직접 라운딩 근거가 있는 곳만 */
  var DESC = {
    '시암 워터사이드': ['18홀 중 12개 홀에 물이 있지만 페어웨이가 넓습니다. 직접 쳐 보니 페어웨이와 그린 모두 최상급이었어요.', ['컨디션 2위']],
    '시암 롤링힐스': ['언덕진 페어웨이에 항아리 벙커가 많습니다. 저희가 돌아본 곳 중 그린 상태가 가장 좋았습니다.', ['컨디션 1위', '어려운 편']],
    '람차방': ['잭 니클라우스가 설계한 27홀. 1인 1캐디·1카트이고, 2026년 12월에도 페어웨이 상태가 좋았습니다.', ['27홀']],
    '파타나': ['리조트 단지 안의 27홀. 페어웨이가 좁고 굴곡이 심해 한 샷 한 샷 신중해야 하는 코스입니다.', ['27홀', '컨디션 3위', '어려운 편']],
    '부라파': ['36홀이라 밀리는 일이 적습니다. 동코스는 넓고 평탄해서 초보자가 섞인 일행에게 좋아요.', ['36홀', '컨디션 4위', '초보 OK']],
    '피닉스': ['마운틴·오션·레이크 27홀. 넓지만 벙커를 조심해야 하고, 프리티캐디를 지정할 수 있습니다.', ['27홀', '프리티캐디']],
    '파타야 CC': ['시내에서 가깝고 코스가 무난합니다. 평일 아침 6~7시대 티업이면 밀리지 않고 돌 수 있었어요.', ['시내 가까움']],
    '이스턴 스타': ['평지형이라 편해 보이지만 전장이 길고 벙커가 65개입니다. 초급부터 상급까지 함께 치기 좋아요.', ['초보 OK']],
    '방프라': ['나무가 숲처럼 빽빽하고 숨은 해저드가 있습니다. 그린이 빠르고, 홀마다 원숭이를 만날 수 있어요.', []],
    /* 2026-12-23 추가 12곳 — 출처: 공식 블로그 224364947730(올드)·224414201205(플랜테이션)·223627769871(치찬)·224518808928(헤르메스)·
       224274595519·223921723726(세인트 앤드류·라용 단지)·223973558229(그린우드)·224307777342(파타비아)·223598647464(트레저힐)·
       224055275811·223611341810(뿌딸루앙), 위치는 golf-map.js, 27홀 가능 여부는 prices.js 9홀 요금 */
    '시암 올드': ['매년 혼다 LPGA 타일랜드가 열리는 코스. 오래된 나무가 페어웨이 양옆에 늘어서 있고, 그린이 빠르고 굴곡이 심합니다.', ['LPGA 대회', '어려운 편']],
    '시암 플랜테이션': ['시암CC에서 하나뿐인 27홀. 다른 시암 코스보다 무난하지만 그린 굴곡이 심해 퍼팅은 신중해야 합니다.', ['27홀']],
    '치찬': ['황금 부처 절벽을 배경으로 2018년에 문을 연 18홀. 전장이 긴 편이고 벙커가 많습니다.', ['절벽 부처 풍경']],
    '카오키여우': ['시내 북쪽 카오키여우 동물원 쪽에 있습니다. 방프라·부라파·람차방과 같은 방향이라 북쪽 골프장끼리 묶기 좋아요.', ['27홀 가능']],
    '헤르메스': ['옛 파릿차를 새로 손본 18홀. 바람이 많이 불어 클럽 고르기가 까다롭고, 난이도는 중상입니다.', ['옛 파릿차', '바람 많음']],
    '그린밸리': ['라용 반창 단지에서 세인트 앤드류·실키오크와 클럽하우스를 함께 씁니다. 2026년 5월 타이 PGA 대회가 열린 코스예요.', ['27홀 가능', '라용 3곳 단지']],
    '세인트 앤드류': ['파 6 홀이 두 개나 있는 긴 코스. 페어웨이 굴곡이 심하고 그린이 빠른 2단이 많아 상급자용입니다.', ['파6 두 개', '어려운 편']],
    '그린우드': ['A·B·C 27홀. A는 넓고, B는 벙커·해저드가 많고, C는 숲길 같습니다. 그린 빠르기가 날마다 달라요.', ['27홀']],
    '파타비아': ['닉 팔도가 리뉴얼 설계를 맡은 코스. 그린이 빠르고 굴곡이 심해 퍼팅이 재미있는 곳입니다.', []],
    '트레저힐': ['반븡 언덕 지형의 18홀(파72·7,401야드). 가성비 골프장 가운데 난이도가 높은 편입니다.', ['어려운 편']],
    '실키오크': ['라용 반창 단지에서 세인트 앤드류·그린밸리와 클럽하우스를 함께 쓰는 코스입니다.', ['27홀 가능', '라용 3곳 단지']],
    '뿌딸루앙': ['태국 해군이 운영하는 36홀(사우스·노스·웨스트·이스트). 페어웨이는 떡잔디지만 그린 관리는 중급 골프장 못지않아요.', ['36홀', '해군 골프장']]
  };
  var TIERCLS = { '고급': 't-hi', '중급': 't-mid', '가성비': 't-val' };
  var BLOGQ = { '시암 워터사이드': '워터사이드', '시암 롤링힐스': '롤링힐스', '시암 올드': '시암 올드', '시암 플랜테이션': '플랜테이션', '이스턴 스타': '이스턴스타', '파타야 CC': '파타야CC' };
  var D0 = window.SUBAK || {}, M = window.SUBAK_MAP, TIME = {};
  if (M && M.points) M.points.forEach(function (pt) { (pt.courses || []).forEach(function (c) { TIME[c] = pt.time; }); });
  function quote(name) {
    var p = new URLSearchParams({ n: '3', g: '4', c: '0', s: '원파티오 Deluxe', ap: '수완나품', gm: '12h', gf: '1:' + name + ' 18홀|2:|3:', o: '1111' });
    return 'quote.html#q=' + encodeURIComponent(p.toString());
  }
  var tabs = document.getElementById('h3tabs'), cards = document.getElementById('h3cards');
  var tiers = D0.golfTiers || [];
  function card(full, tier) {
    var n = full.replace(/ 18홀$/, '');
    var g = (D0.golf || []).filter(function (x) { return x.name === full; })[0] || {};
    var ds = DESC[n], t = TIME[n];
    var pic = g.photo ? '<img src="' + esc(g.photo) + '" alt="' + esc(n) + ' 코스" loading="lazy" width="400" height="300">'
      : '<div class="h3-nopic ' + TIERCLS[tier] + '"><span>' + esc(n) + '</span></div>';
    var tags = ['<li class="' + TIERCLS[tier] + '">' + esc(tier) + '</li>'].concat((ds ? ds[1] : []).map(function (x) { return '<li>' + esc(x) + '</li>'; }));
    return '<article class="h3-card">' + pic + '<div class="h3-card-b"><h3>' + esc(n) + '</h3>' +
      (t ? '<span class="h3-where">파타야 시내에서 ' + esc(t) + '</span>' : '') +
      (ds ? '<p>' + esc(ds[0]) + '</p>' : '') + '<ul class="h3-tags">' + tags.join('') + '</ul>' +
      '<div class="h3-card-btns"><a href="https://blog.naver.com/PostSearchList.naver?blogId=subaktour&amp;orderType=sim&amp;searchText=' + encodeURIComponent(BLOGQ[n] || n) + '" target="_blank" rel="noopener">후기 찾아보기</a>' +
      '<a class="go" href="' + quote(n) + '">이곳으로 견적</a></div></div></article>';
  }
  function showTier(i, focus) {
    Array.prototype.forEach.call(tabs.children, function (b, j) {
      b.setAttribute('aria-selected', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1;
    });
    cards.setAttribute('aria-labelledby', 'h3tab' + i);
    cards.innerHTML = tiers[i].golf.map(function (f) { return card(f, tiers[i].name); }).join('');
    if (focus) tabs.children[i].focus();
  }
  if (tabs && cards && tiers.length) {
    var ORDER = ['고급', '중급', '가성비'];
    tiers = ORDER.map(function (n) { return tiers.filter(function (t) { return t.name === n; })[0]; }).filter(Boolean);
    tabs.innerHTML = tiers.map(function (t, i) {
      return '<button type="button" role="tab" id="h3tab' + i + '" class="' + TIERCLS[t.name] + '"><b>' + esc(t.name) + '</b><span>' + esc(t.desc) + ' · ' + t.golf.length + '곳</span></button>';
    }).join('');
    Array.prototype.forEach.call(tabs.children, function (b, i) {
      b.addEventListener('click', function () { showTier(i); });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); showTier((i + 1) % tiers.length, true); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); showTier((i + tiers.length - 1) % tiers.length, true); }
      });
    });
    showTier(0);
  }

  /* 골프장·숙소 수, 아래 업체 정보 (data/prices.js 값) */
  var D = window.SUBAK;
  if (D) {
    var C2 = D.contact || {};
    var g = document.getElementById('st-golf'), st = document.getElementById('st-stay'), f = document.getElementById('foot');
    if (g) g.textContent = D.golf.length + '곳';
    if (st) st.textContent = D.stays.filter(function (x) { return !x.reference || D.showReferenceHotels; }).length + '곳';
    if (f) f.innerHTML = '<b>수박투어</b> · 태국 파타야 골프 전문 여행사 · 사업자번호 ' + (C2.bizNo || '') + '<br>한국 ' + (C2.korea || '') + ' · 태국 ' + (C2.thailand || '') + ' · 카카오톡 ' + D.kakaoId;
  }

  /* 사진 모음(객실·차량·공항): 누르면 크게 (이전·다음, 화살표 키, 바깥 누르면 닫힘) */
  var gal = document.querySelectorAll('.v2gal-list a'), lb = document.getElementById('v2lb');
  if (gal.length && lb && lb.showModal) {
    var li = 0, im = lb.querySelector('img'), cap = lb.querySelector('.v2lb-cap');
    var open = function (i) { li = (i + gal.length) % gal.length; im.src = gal[li].getAttribute('href'); im.alt = gal[li].querySelector('img').alt; cap.textContent = gal[li].getAttribute('data-cap') + '  ' + (li + 1) + ' / ' + gal.length; if (!lb.open) lb.showModal(); };
    gal.forEach(function (a, i) { a.addEventListener('click', function (e) { e.preventDefault(); open(i); }); });
    lb.querySelector('.v2lb-x').addEventListener('click', function () { lb.close(); });
    lb.querySelector('.v2lb-p').addEventListener('click', function () { open(li - 1); });
    lb.querySelector('.v2lb-n').addEventListener('click', function () { open(li + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') open(li - 1); if (e.key === 'ArrowRight') open(li + 1); });
  }
})();
