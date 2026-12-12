/* 홈(index.html): 첫 화면 사진 넘기기 + 골프장 카드 (요금 없음, 사실은 공식 블로그·golf-guide 기준). 견적 계산기는 quote.html */
(function () {
  /* 사진 넘기기 — 움직임 줄이기 설정이면 자동으로 넘기지 않음 */
  var figs = document.querySelectorAll('#v2slides figure');
  var dots = document.getElementById('v2dots');
  var cur = 0, timer = null;
  function show(i) {
    figs[cur].classList.remove('on'); dots.children[cur].removeAttribute('aria-current');
    cur = (i + figs.length) % figs.length;
    figs[cur].classList.add('on'); dots.children[cur].setAttribute('aria-current', 'true');
  }
  if (figs.length && dots) {
    figs.forEach(function (f, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', (i + 1) + '번째 사진');
      b.addEventListener('click', function () { show(i); restart(); });
      dots.appendChild(b);
    });
    dots.children[0].setAttribute('aria-current', 'true');
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function restart() { if (still) return; clearInterval(timer); timer = setInterval(function () { show(cur + 1); }, 6000); }
    restart();
  }

  /* 골프장 카드 */
  var C = [
    { n: '시암 워터사이드', img: 'images/golf/siam-waterside.jpg', where: '동쪽 · 30분 이내', d: '18홀 중 12개 홀에 물이 있지만 페어웨이가 넓습니다. 직접 쳐 보니 페어웨이와 그린 모두 최상급이었어요.', t: ['18홀', '컨디션 2위'], q: '시암' },
    { n: '시암 롤링힐스', img: 'images/golf/siam-rolling-hills.jpg', where: '동쪽 · 30분 이내', d: '언덕진 페어웨이에 항아리 벙커가 많습니다. 저희가 돌아본 곳 중 그린 상태가 가장 좋았습니다.', t: ['18홀', '컨디션 1위', '어려운 편'], q: '롤링힐스' },
    { n: '파타나', img: 'images/golf/pattana.jpg', where: '북동쪽 · 약 45분', d: '리조트 단지 안의 27홀. 페어웨이가 좁고 굴곡이 심해 한 샷 한 샷 신중해야 하는 코스입니다.', t: ['27홀', '컨디션 3위', '어려운 편'], q: '파타나' },
    { n: '부라파', img: 'images/golf/burapha.jpg', where: '북쪽 · 약 40분', d: '36홀이라 밀리는 일이 적습니다. 동코스는 넓고 평탄해서 초보자가 섞인 일행에게 좋아요.', t: ['36홀', '컨디션 4위', '초보 OK'], q: '부라파' },
    { n: '피닉스', img: 'images/golf/phoenix.jpg', where: '남동쪽 · 약 30분', d: '마운틴·오션·레이크 27홀. 넓지만 벙커를 조심해야 하고, 프리티캐디를 지정할 수 있습니다.', t: ['27홀', '프리티캐디'], q: '피닉스' },
    { n: '이스턴 스타', img: 'images/golf/eastern-star.jpg', where: '남동쪽 · 약 40분', d: '평지형이라 편해 보이지만 전장이 길고 벙커가 65개입니다. 초급부터 상급까지 함께 치기 좋아요.', t: ['18홀', '초보 OK'], q: '이스턴스타' },
    { n: '방프라', img: 'images/golf/bangpra.jpg', where: '북쪽 · 약 50분', d: '나무가 숲처럼 빽빽하고 숨은 해저드가 있습니다. 그린이 빠르고, 홀마다 원숭이를 만날 수 있어요.', t: ['18홀', '가성비'], q: '방프라' },
    { n: '파타야 CC', img: 'images/golf/pattaya-cc.jpg', where: '동쪽 · 약 30분', d: '시내에서 가깝고 코스가 무난합니다. 평일 아침 6~7시대 티업이면 밀리지 않고 돌 수 있었어요.', t: ['18홀', '시내 가까움'], q: '파타야CC' }
  ];
  function quote(name) {
    var p = new URLSearchParams({ n: '3', g: '4', c: '0', s: '원파티오 Deluxe', ap: '수완나품', gm: '12h', gf: '1:' + name + ' 18홀|2:|3:', o: '1111' });
    return 'quote.html#q=' + encodeURIComponent(p.toString());
  }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var box = document.getElementById('v2cards');
  if (box) {
    box.innerHTML = C.map(function (c) {
      return '<article class="v2card"><img src="' + c.img + '" alt="' + esc(c.n) + ' 코스" loading="lazy" width="400" height="300">' +
        '<div class="v2card-b"><h3>' + esc(c.n) + '</h3><span class="v2where">파타야 시내에서 ' + esc(c.where) + '</span>' +
        '<p>' + esc(c.d) + '</p><ul class="v2tags">' + c.t.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<div class="v2card-btns"><a href="https://blog.naver.com/PostSearchList.naver?blogId=subaktour&amp;orderType=sim&amp;searchText=' + encodeURIComponent(c.q) + '" target="_blank" rel="noopener">후기 찾아보기</a>' +
        '<a class="go" href="' + quote(c.n) + '">이곳으로 견적</a></div></div></article>';
    }).join('');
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
