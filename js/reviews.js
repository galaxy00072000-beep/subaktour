/* 이용후기 (reviews.html, 2026-12-10)
   - 보이는 후기: 구글 시트 '이용후기' 탭에서 사장님이 '공개'를 체크한 것만 (Apps Script 주소?type=reviews)
   - 후기 보내기: 같은 Apps Script 로 type:'review' 를 보냄 → 시트에 저장 + 사장님께 메일. 바로 공개되지 않음.
   - Apps Script 가 아직 후기 기능이 없는 옛 버전이면(?type=reviews 가 JSON 이 아니면) 보내지 않고 카톡 안내. */
(function () {
  var D = window.SUBAK || {}, url = D.inquiryUrl || '';
  var list = document.getElementById('revList');
  var ready = false;

  function stars(n) { var s = ''; for (var i = 1; i <= 5; i++) s += i <= n ? '★' : '☆'; return s; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function show(reviews) {
    list.innerHTML = '';
    if (!reviews.length) {
      list.appendChild(el('p', 'v2rev-empty', '아직 올라온 후기가 없습니다. 다녀오신 분은 아래에서 첫 후기를 남겨 주세요.'));
      return;
    }
    reviews.forEach(function (r) {
      var a = el('article', 'v2rev-card');
      var st = el('p', 'v2rev-stars', stars(r.rating)); st.setAttribute('aria-label', '별점 ' + r.rating + '점');
      a.appendChild(st);
      a.appendChild(el('p', 'v2rev-text', r.text));
      var meta = [r.name, r.when, r.people].filter(Boolean).join(' · ');
      a.appendChild(el('p', 'v2rev-meta', meta));
      list.appendChild(a);
    });
  }

  if (url) {
    fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'type=reviews')
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { j = null; }
        if (j && j.ok && Array.isArray(j.reviews)) { ready = true; show(j.reviews); }
        else show([]);
      })
      .catch(function () { show([]); });
  } else show([]);

  /* 글자 수 */
  var tx = document.getElementById('rvText'), cnt = document.getElementById('rvCount');
  tx.addEventListener('input', function () { cnt.textContent = tx.value.length + ' / 2000'; });

  /* 보내기 */
  var f = document.getElementById('revForm'), msg = document.getElementById('rvMsg'), btn = document.getElementById('rvSend');
  var last = 0;
  function say(t, bad) { msg.textContent = t; msg.classList.toggle('bad', !!bad); }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('rvName').value.trim(), text = tx.value.trim();
    if (document.getElementById('rvHp').value) return;               // 스팸 로봇
    if (!name) { say('홈페이지에 보일 이름을 적어 주세요.', true); document.getElementById('rvName').focus(); return; }
    if (text.length < 10) { say('후기를 10자 이상 적어 주세요.', true); tx.focus(); return; }
    if (!document.getElementById('rvAgree').checked) { say('홈페이지 게시 동의에 체크해 주세요.', true); return; }
    if (Date.now() - last < 60000) { say('방금 보내셨어요. 잠시 뒤에 다시 보내 주세요.', true); return; }
    if (!url || !ready) { say('지금은 후기 접수를 준비 중입니다. 카카오톡(subak0720)으로 보내 주시면 대신 올려 드릴게요.', true); return; }
    var star = document.querySelector('input[name="rvStar"]:checked');
    var data = { type: 'review', name: name, when: document.getElementById('rvWhen').value.trim(),
      people: document.getElementById('rvPeople').value.trim(), rating: star ? Number(star.value) : 5,
      text: text, contact: document.getElementById('rvContact').value.trim() };
    btn.disabled = true; last = Date.now();
    fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), keepalive: true })
      .then(function () {
        f.reset(); cnt.textContent = '0 / 2000';
        say('후기를 보냈습니다. 감사합니다! 수박투어가 확인한 뒤 이 페이지에 올라갑니다.');
        if (window.gtag) gtag('event', 'review_submit', { rating: data.rating });
      })
      .catch(function () { say('보내지 못했어요. 잠시 뒤 다시 해 보시거나 카카오톡(subak0720)으로 보내 주세요.', true); last = 0; })
      .then(function () { btn.disabled = false; });
  });
})();
