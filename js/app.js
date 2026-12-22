/* 수박투어 견적 계산기 — 계산 로직
   요금과 설정은 data/prices.js 에서 읽습니다. 이 파일은 요금이 바뀌어도 고칠 필요가 없습니다.

   가격 규칙 (견적서 시트와 같음)
   - 골프: 토·일 또는 공휴일이면 주말 판매가, 아니면 주중 판매가 × 골프 인원
   - 호텔: 숙박한 밤 날짜가 피크면 peak, 연휴면 holiday, 그 외 base × 객실 수
   - 풀빌라: base × 1채, 박마다
   - 차량: 도착일 공항→파타야, 골프 날(중간 날) 12시간, 마지막 날 공항 샌딩
           마지막 날 '하루 종일 이용 후 공항'은 수완나품일 때만 (VAN 4,000 / SUV 3,500)
   - 원화 = 바트 합계 × 환율, 1인 금액 = 합계 ÷ 총 인원(골프 + 동반) */
(() => {
  const D = window.SUBAK;
  if (!D) { document.body.insertAdjacentHTML('afterbegin', '<p style="padding:16px;color:#c00">data/prices.js 를 읽지 못했어요. 파일 이름과 쉼표·따옴표를 확인해 주세요.</p>'); return; }

  /* ── 준비 ── */
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('ko-KR');
  const won = baht => Math.round(baht * D.rate);
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  // 참고요금 호텔(reference: true)은 showReferenceHotels가 true일 때만 보여 줌
  const STAYS = D.stays.filter(g => !g.reference || D.showReferenceHotels);
  const allStays = STAYS.flatMap(g => g.items.map(it => ({ ...it, group: g })));
  const findStay = name => allStays.find(s => s.name === name);
  const findGolf = name => D.golf.find(g => g.name === name);

  const addDay = (iso, k) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + k)).toISOString().slice(0, 10); };
  const dow = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  const short = iso => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))} (${WD[dow(iso)]})`;
  const md = iso => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}`;
  const isWeekend = iso => dow(iso) === 0 || dow(iso) === 6 || D.dates.publicHoliday.includes(iso);
  // 호텔마다 피크·연휴 날짜가 다르면 그 호텔의 peakDates/holidayDates를, 없으면 공통 날짜를 씀
  const isPeak = (iso, g) => ((g && g.peakDates) || D.dates.peak).includes(iso);
  const isHoliday = (iso, g) => ((g && g.holidayDates) || D.dates.holiday).includes(iso);
  const golfTag = g => g.tag || '';
  // 골프장 3단계 (prices.js golfTiers). 단계에 없는 골프장은 '그 밖의 골프장'으로 묶음
  const TIERS = (() => {
    const t = (D.golfTiers || []).map((x, k) => ({ ...x, k, list: (x.golf || []).map(findGolf).filter(Boolean) }));
    const inT = new Set(t.flatMap(x => x.list.map(g => g.name)));
    const rest = D.golf.filter(g => !inT.has(g.name));
    if (rest.length) t.push({ name: '그 밖의 골프장', desc: '', k: t.length, list: rest });
    return t;
  })();
  const tierOf = name => TIERS.find(t => t.list.some(g => g.name === name));
  // 27홀 = 18홀 + 9홀 (9홀 요금이 있는 골프장만)
  // 그 날짜에 맞는 요금 (seasons 기간이면 그 요금으로 덮어씀: 4/1부터 비수기 등)
  const rateOn = (g, d) => { if (!g) return g; const s = (g.seasons || []).find(x => d >= x.from && d <= x.to); return s ? { ...g, ...s, inSeason: true } : g; };
  const hasNine = g => !!(g && g.nineWeekday && g.nineWeekend);
  const is27 = (i, g) => S.holes[i] === 27 && hasNine(g);
  const golfPrice = (g, we, h27) => (we ? g.weekend : g.weekday) + (h27 ? (we ? g.nineWeekend : g.nineWeekday) : 0);
  const golfName = (g, h27) => h27 ? g.name.replace('18홀', '27홀 (18+9홀)') : g.name;
  // 요금표 기간 밖(성수기 to 이후 ~ 비수기 시작 전 등)이거나 주말 전용인데 평일이면 '요금 확인 필요' → 합계에서 뺌
  const golfAsk = (g, iso) => !g.inSeason && !!((g.from && iso < g.from) || (g.to && iso > g.to) || (g.weekendOnly && dow(iso) % 6 !== 0));

  /* ── 상태 ── */
  const ex = D.example;
  const S = {
    nights: ex.nights, golfers: ex.golfers, guests: ex.guests,
    stay: ex.stay, open: null, rooms: 2, roomsAuto: true,
    ap: ex.airport, cls: 'VAN', clsAuto: true, gmode: '12h', golf: { ...ex.golf }, holes: {}, active: 1,
  };
  // 도착일: 내일부터, 요금표가 있는 마지막 날까지만 고를 수 있게
  const pad2 = n => String(n).padStart(2, '0');
  const tnow = new Date(), todayL = `${tnow.getFullYear()}-${pad2(tnow.getMonth() + 1)}-${pad2(tnow.getDate())}`;
  const minArr = addDay(todayL, 1);
  const lastRate = [...D.golf.flatMap(g => [g.to, ...(g.seasons || []).map(s => s.to)]), ...STAYS.map(g => g.validTo)].filter(Boolean).sort().at(-1);
  const defArr = ex.arrival >= minArr ? ex.arrival : addDay(minArr, 30);
  $('arr').min = minArr;
  if (lastRate) $('arr').max = lastRate;
  // 처음에는 도착일을 비워 둠 → 손님이 고르기 전에는 금액 대신 '도착일을 골라 주세요' (공유 링크로 열면 그 날짜)
  $('arr').value = '';
  const hasArr = () => !!$('arr').value;
  /* 방문 기록(GA4). 함수 선언이라 render()보다 먼저 써도 됨 */
  function ev(name, params) { try { if (window.gtag) window.gtag('event', name, params || {}); } catch (err) { /* 통계 실패는 무시 */ } }
  var FUNNEL = { fromLink: false, shown: false, arrPicked: false };
  // 도착일이 없을 때도 화면 구조(1일차·2일차…)를 만들려고 내부적으로만 defArr를 씀. 날짜·금액은 hasArr()일 때만 보여 줌
  const arrival = () => { const v = $('arr').value; return !v ? defArr : v < minArr ? minArr : v; };
  const dayLabel = (i, d) => hasArr() ? short(d) : `${i + 1}일차`;
  const NEED = '태국 도착일을 고르면 그 날짜 요금으로 견적이 나와요.';
  const total = () => S.golfers + S.guests;

  function golfNote(g, iso) {
    if (g.inSeason) return g.seasonNote || '';
    if (g.weekendOnly && dow(iso) % 6 !== 0) return '주말에만 운영 — 확인 필요';
    if ((g.from && iso < g.from) || (g.to && iso > g.to)) return '이 날짜 요금 확인 필요';
    return g.note || '';
  }

  function autoFill() {
    if (S.roomsAuto) S.rooms = Math.max(1, Math.ceil(total() / D.perRoom));
    if (S.clsAuto) S.cls = total() <= D.carCapacity.SUV ? 'SUV' : 'VAN';
    S.active = Math.min(Math.max(1, S.active), S.nights);
  }

  /* ── 그림: 첫 화면 노을 골프장, 골프장 카드 썸네일 ── */
  function drawScene() {
    const palm = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${f}"><path d="M0 0 C6 -60 14 -120 30 -170 L36 -168 C22 -118 14 -60 10 0Z"/>${[[-70, -10], [-40, -40], [10, -55], [60, -30], [80, 0], [-20, 15]].map(([dx, dy]) => `<path d="M32 -170 Q${32 + dx / 2} ${-190 + dy / 2} ${32 + dx} ${-160 + dy} Q${32 + dx / 2} ${-175 + dy / 3} 32 -168Z"/>`).join('')}</g>`;
    $('scene').innerHTML = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2a4a"/><stop offset=".45" stop-color="#e0714f"/><stop offset=".8" stop-color="#ffc27a"/></linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2a07a"/><stop offset="1" stop-color="#7a4a5e"/></linearGradient>
      <linearGradient id="fw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fbf5a"/><stop offset="1" stop-color="#2f6e35"/></linearGradient></defs>
      <rect width="1200" height="560" fill="url(#sky)"/>
      <circle cx="840" cy="300" r="70" fill="#ffe3a6" opacity=".95"/>
      <rect y="300" width="1200" height="70" fill="url(#sea)"/>
      <path d="M0 330 Q150 290 320 320 T640 315 T980 300 T1200 320 V560 H0Z" fill="#3e5a3a" opacity=".85"/>
      <path d="M0 380 Q260 330 520 370 T1200 350 V560 H0Z" fill="#2c4a2e"/>
      <path d="M260 560 Q420 420 760 400 Q980 390 1200 430 V560Z" fill="url(#fw)"/>
      <ellipse cx="900" cy="452" rx="120" ry="20" fill="#9fd36d" opacity=".9"/>
      <line x1="910" y1="452" x2="910" y2="372" stroke="#f4efe6" stroke-width="3"/><path d="M910 372 L950 384 L910 396Z" fill="#e3344a"/>
      <path d="M0 470 Q300 430 560 560 H0Z" fill="#1f3a23"/>
      ${palm(1040, 470, 1.2, '#1c2b1f')}${palm(1120, 500, .95, '#162418')}${palm(140, 520, 1.1, '#162418')}${palm(980, 520, .7, '#1c2b1f')}`;
  }
  const thumb = (i, on) => {
    let s = (i + 3) * 9301 % 233280; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const skies = [['#ffb38a', '#ffe1b8'], ['#9fd3f0', '#e3f4fb'], ['#f59e8a', '#ffd8a8'], ['#a9c8ee', '#f2f7ff']], sk = skies[i % 4];
    const h1 = 40 + r() * 15, h2 = 50 + r() * 12, pond = r() > .5, fx = 60 + r() * 120;
    return `<svg viewBox="0 0 240 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="t${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sk[0]}"/><stop offset="1" stop-color="${sk[1]}"/></linearGradient></defs>
      <rect width="240" height="92" fill="url(#t${i})"/><path d="M0 ${h1} Q60 ${h1 - 14} 120 ${h1} T240 ${h1 - 6} V92 H0Z" fill="#5d8b55"/>
      <path d="M0 ${h2} Q80 ${h2 - 10} 160 ${h2 + 2} T240 ${h2} V92 H0Z" fill="#3f7343"/>
      <path d="M0 92 Q${fx} ${h2 + 4} 240 ${h2 + 14} V92Z" fill="#8fcf6a"/>${pond ? `<ellipse cx="${200 - fx / 2}" cy="82" rx="34" ry="7" fill="#6fb6d8"/>` : ''}
      <line x1="${fx + 40}" y1="${h2 + 12}" x2="${fx + 40}" y2="${h2 - 12}" stroke="#fff" stroke-width="1.5"/><path d="M${fx + 40} ${h2 - 12} l12 4 l-12 4z" fill="${on ? '#e3344a' : '#ffffff'}"/></svg>`;
  };

  /* ── 숙소 1박 판매가 (견적 줄과 객실 카드가 같은 값을 씀) ── */
  function nightPrice(stay, d) {
    const sg = stay.group;
    if (sg.type !== 'room') return { p: stay.base, tag: '' };
    const pk = isPeak(d, sg) && stay.peak, hl = isHoliday(d, sg) && stay.holiday;
    // 기간별 요금(seasons)이 있으면 그 날짜 요금, 할증일(surchargeDates)이면 surcharge를 더함
    const ss = (stay.seasons || []).find(x => d >= x.from && d <= x.to), base = ss ? ss.price : stay.base;
    const sur = (sg.surchargeDates || []).includes(d) ? sg.surcharge || 0 : 0;
    // 블랙아웃이거나 계약 기간 밖이면 요금을 알 수 없으므로 '요금 확인 필요'(ask)
    const bo = (sg.blackout || []).includes(d), out = !!((sg.validFrom && d < sg.validFrom) || (sg.validTo && d > sg.validTo));
    const tag = sg.reference ? ' · 참고요금' : bo ? ' · 블랙아웃' : out ? ' · 기간 외' : pk ? ' · 피크' : hl ? ' · 연휴' : sur ? ' · 할증' : '';
    return { p: pk ? stay.peak : hl ? stay.holiday : base + sur, tag, ask: bo || out };
  }

  /* ── 견적 줄 만들기 ── */
  function build() {
    const arr = arrival(), N = S.nights, out = [];
    const stay = findStay(S.stay);
    const cars = Math.max(1, Math.ceil(total() / D.carCapacity[S.cls]));
    const canFull = S.ap === '수완나품' && !!D.cars[S.cls].day12hToSuvarnabhumi;
    const car = D.cars[S.cls];
    for (let i = 0; i <= N; i++) {
      const d = addDay(arr, i), rows = [];
      if (i < N && stay) {
        const { p, tag, ask } = nightPrice(stay, d);
        rows.push(['숙소' + tag, stay.name, stay.group.type === 'room' ? S.rooms : 1, p, !!ask]);
      }
      const g = S.golf[i] && rateOn(findGolf(S.golf[i]), d);
      if (i === 0 && $('pick').checked) rows.push(['차량', `전용 ${S.cls} : ${S.ap} → 파타야`, cars, car.toPattaya[S.ap]]);
      if (i > 0 && i < N && g && $('golfcar').checked) rows.push(S.gmode === 'rt' && car.golfRoundTrip
        ? ['차량', `전용 ${S.cls} : 파타야 골프장 왕복`, cars, car.golfRoundTrip]
        : ['차량', `전용 ${S.cls} : 파타야 12시간`, cars, car.day12h]);
      if (i === N && i > 0) {
        if ((g || $('full').checked) && canFull) rows.push(['차량', `전용 ${S.cls} : 파타야 12시간 → 수완나품 공항`, cars, car.day12hToSuvarnabhumi]);
        else if ($('send').checked) rows.push(['차량', `전용 ${S.cls} : 파타야 → ${S.ap}`, cars, car.toAirport[S.ap]]);
      }
      if (g) { const we = isWeekend(d), h27 = is27(i, g); rows.push(['골프 · ' + (we ? '주말' : '주중'), golfName(g, h27), S.golfers, golfPrice(g, we, h27), golfAsk(g, d)]); }
      if (rows.length) out.push({ d, rows });
    }
    return { days: out, cars, canFull };
  }

  /* ── 입력 화면 ── */
  function renderInputs() {
    $('o-nights').textContent = `${S.nights}박`;
    $('o-golfers').textContent = `${S.golfers}명`;
    $('o-guests').textContent = `${S.guests}명`;
    $('o-rooms').textContent = `${S.rooms}실`;
    const arr = arrival();
    const on = hasArr();
    $('period').textContent = `${pLabel()} · ${on ? `${short(arr)} ~ ${short(addDay(arr, S.nights))}` : '도착일 미정'} · 총 ${total()}명`;
    $('arr').classList.toggle('need', !on);
    const jw = [];
    if (!on) jw.push(NEED);
    if (S.golfers <= (D.joinNoticeMax || 0)) jw.push(`골프 ${S.golfers}명은 다른 팀과 함께 치는 조인 라운드가 될 수 있어요. 확정할 때 안내해 드려요.`);
    if ($('arr').value && $('arr').value < minArr) jw.push('지난 날짜는 고를 수 없어서 내일 날짜로 계산했어요.');
    if (on && lastRate && addDay(arr, S.nights) > lastRate) jw.push(`요금표는 ${lastRate}까지 있어요. 그 이후 날짜는 요금 확인이 필요해요.`);
    $('joinwarn').hidden = !jw.length; $('joinwarn').textContent = jw.join(' ');

    // 숙소: 분류 카드 → 펼친 객실 카드
    const cur = findStay(S.stay), curGroup = cur ? cur.group : null;
    const open = STAYS.find(g => g.group === S.open) || curGroup;
    $('stays').innerHTML = STAYS.map(g => {
      const sub = curGroup === g ? `선택: ${cur.label}` : g.reference ? `약 ${fmt(g.items[0].base)}바트 · 참고요금` : g.desc;
      return `<button type="button" class="card" data-group="${g.group}" aria-pressed="${open === g}">${g.photo ? `<img src="${g.photo}" alt="${g.group}" loading="lazy">` : ''}<b>${g.group}</b><span>${sub}</span></button>`;
    }).join('') + `<button type="button" class="card" data-group="" aria-pressed="${!cur && !S.open}"><b>숙소 없음</b><span>골프·차량만</span></button>`;
    $('subs').hidden = !open;
    const nightsList = Array.from({ length: S.nights }, (_, i) => addDay(arr, i));
    $('subs').innerHTML = open ? `<p class="note" style="margin:0 0 8px">${open.group} 객실 선택 · ${on ? `판매가 (${md(arr)}부터 ${S.nights}박 기준)` : '기본 판매가 (날짜에 따라 달라져요)'}</p><div class="cards">` + open.items.map(it => {
      const ps = nightsList.map(d => nightPrice({ ...it, group: open }, d).p), lo = Math.min(...ps), hi = Math.max(...ps), sum = ps.reduce((a, b) => a + b, 0);
      const per = open.type === 'villa' ? `1채 · ${it.bedrooms * D.perBedroom}명까지` : `객실당 ${D.perRoom}명`;
      const s = on ? `판매가 1박 ${open.reference ? '약 ' : ''}${lo === hi ? fmt(lo) : `${fmt(lo)}~${fmt(hi)}`}바트 · ${S.nights}박 ${fmt(sum)}바트 · ${per}${open.reference ? ' · 확정 시 안내' : ''}`
        : `판매가 1박 ${open.reference ? '약 ' : ''}${fmt(it.base)}바트부터 · ${per}`;
      return `<button type="button" class="card" data-stay="${it.name}" aria-pressed="${S.stay === it.name}"><b>${it.label}</b><span>${s}</span></button>`;
    }).join('') + '</div>' : '';
    const isRoom = cur && cur.group.type === 'room';
    $('roomrow').hidden = !isRoom;
    const w = cur && cur.group.type === 'villa' && cur.bedrooms * D.perBedroom < total() ? `${cur.label}는 ${cur.bedrooms * D.perBedroom}명 기준이에요. 더 큰 풀빌라를 권해요.`
      : isRoom && S.rooms * D.perRoom < total() ? `객실 ${S.rooms}실은 ${S.rooms * D.perRoom}명 기준이에요.` : '';
    // 계약 기간 밖이거나 블랙아웃 날짜가 끼면 안내
    let w2 = '';
    if (cur && on) {
      const g = cur.group, nightsList = Array.from({ length: S.nights }, (_, i) => addDay(arr, i));
      const bo = nightsList.filter(d => (g.blackout || []).includes(d));
      if (bo.length) w2 = `${g.group}: ${bo.map(md).join(', ')} 블랙아웃 기간이라 예약이 어려워요. 다른 숙소를 권해요.`;
      else if (nightsList.some(d => (g.validFrom && d < g.validFrom) || (g.validTo && d > g.validTo))) w2 = `${g.group} 계약 요금 기간(${g.validFrom} ~ ${g.validTo}) 밖의 날짜가 있어요. 요금 확인이 필요해요.`;
    }
    const ww = [w, w2].filter(Boolean).join(' ');
    $('staywarn').hidden = !ww; $('staywarn').textContent = ww;

    // 날짜별 골프
    const opts = sel => '<option value="">골프 없음</option>' + TIERS.map(t => `<optgroup label="${t.name}${t.desc ? ` · ${t.desc}` : ''}">`
      + t.list.map(g => `<option ${g.name === sel ? 'selected' : ''}>${g.name}</option>`).join('') + '</optgroup>').join('');
    let h = '';
    for (let i = 1; i <= S.nights; i++) {
      const d = addDay(arr, i), we = isWeekend(d), g = rateOn(findGolf(S.golf[i]), d);
      const h27 = is27(i, g);
      const price = !g ? '' : on ? `${h27 ? '27홀' : '18홀'} 1인 ${fmt(golfPrice(g, we, h27))}바트`
        : `${h27 ? '27홀' : '18홀'} 1인 주중 ${fmt(golfPrice(g, false, h27))} · 주말 ${fmt(golfPrice(g, true, h27))}바트`;
      const note = g && on ? golfNote(g, d) : '';
      const hb = g ? `<div class="holes">${[18, 27].map(n => `<button type="button" data-hday="${i}" data-h="${n}" aria-pressed="${(n === 27) === h27}" ${n === 27 && !hasNine(g) ? 'disabled title="9홀 요금 없음"' : ''}>${n}홀</button>`).join('')}</div>` : '';
      h += `<div class="day ${S.active === i ? 'on' : ''}" data-act="${i}"><div class="d">${dayLabel(i, d)}${on ? `<span class="tag ${we ? 'we' : ''}">${we ? '주말' : '주중'}</span>` : ''}${i === S.nights ? '<span class="tag">출국일</span>' : ''}</div>`
        + `<div><div class="gsel"><select data-day="${i}" aria-label="${dayLabel(i, d)} 골프장">${opts(S.golf[i])}</select>${hb}</div>`
        + (price || note ? `<p class="note" style="margin:4px 0 0">${price}${note ? ` <span style="color:var(--warn)">${note}</span>` : ''}</p>` : '') + '</div></div>';
    }
    $('days').innerHTML = h;

    // 골프장 카드: 고른 날짜(주중/주말) 기준 1인 요금
    // 도착일이 없으면 기본(성수기) 주중 요금
    const ad = addDay(arr, S.active), awe = on && isWeekend(ad);
    $('gcount').textContent = on ? `${D.golf.length}곳 · ${md(ad)} ${awe ? '주말' : '주중'} 요금 기준` : `${D.golf.length}곳 · 주중 기본 요금 (주말·기간별로 달라요)`;
    $('courses').innerHTML = TIERS.map(t => `<div class="tierhead t${t.k}"><b>${t.name}</b>${t.desc ? `<span>${t.desc}</span>` : ''}<em>${t.list.length}곳</em></div>` + t.list.map(g0 => {
      const i = D.golf.indexOf(g0), g = on ? rateOn(g0, ad) : g0;
      const used = Object.entries(S.golf).filter(([k, v]) => v === g.name && Number(k) <= S.nights).map(([k]) => on ? md(addDay(arr, Number(k))) : `${Number(k) + 1}일차`);
      const p = awe ? g.weekend : g.weekday, tag = golfTag(g);
      return `<button type="button" class="course" data-course="${g.name}" aria-pressed="${used.length > 0}">${g.photo ? `<img src="${g.photo}" alt="${g.name}" loading="lazy">` : thumb(i, used.length > 0)}${tag ? `<span class="badge">${tag}</span>` : ''}${used.length ? `<span class="used">${used.join(' · ')}</span>` : ''}`
        + `<div class="cb"><b>${g.name}</b><span class="pr">1인 <strong>${fmt(p)}바트</strong> · 약 ${fmt(won(p))}원</span>`
        + (hasNine(g) ? `<span class="pr nine">27홀 +${fmt(awe ? g.nineWeekend : g.nineWeekday)}바트</span>` : '') + `</div></button>`;
    }).join('')).join('');

    // 차량
    $('gmode').innerHTML = [['12h', `12시간 전용 ${fmt(D.cars[S.cls].day12h)}바트`], ['rt', `골프장 왕복 ${fmt(D.cars[S.cls].golfRoundTrip || 0)}바트`]]
      .filter(([k]) => k === '12h' || D.cars[S.cls].golfRoundTrip).map(([k, t]) => `<button type="button" data-gmode="${k}" aria-pressed="${S.gmode === k}">${t}</button>`).join('');
    $('gmode').hidden = !$('golfcar').checked;
    $('ap').innerHTML = ['수완나품', '돈므앙'].map(a => `<button type="button" data-ap="${a}" aria-pressed="${S.ap === a}">${a}</button>`).join('');
    $('cls').innerHTML = Object.keys(D.cars).map(c => `<button type="button" class="card" data-cls="${c}" aria-pressed="${S.cls === c}"><b>${c} · 최대 ${D.carCapacity[c]}명</b><span>공항 ${fmt(D.cars[c].toPattaya[S.ap])}바트 · 골프 날 12시간 ${fmt(D.cars[c].day12h)}바트${D.cars[c].golfRoundTrip ? ` · 골프장 왕복 ${fmt(D.cars[c].golfRoundTrip)}바트` : ''}${D.cars[c].day12hToSuvarnabhumi ? ` · 마지막 날 12시간 → 수완나품 공항 ${fmt(D.cars[c].day12hToSuvarnabhumi)}바트` : ''} (1대 기준)</span></button>`).join('');
  }

  /* ── 견적 화면 ── */
  function renderQuote() {
    const { days, cars, canFull } = build();
    let sum = 0, golfSum = 0, asks = 0, h = '';
    for (const day of days) {
      h += `<tr class="dh"><td colspan="3">${short(day.d)}</td></tr>`;
      for (const [k, n, q, p, ask] of day.rows) {
        if (ask) { asks++; h += `<tr class="ask"><td><span class="kind">${k}</span>${n}</td><td class="n" colspan="2">요금 확인 필요</td></tr>`; continue; }
        sum += q * p;
        if (k.startsWith('골프')) golfSum += q * p;
        h += `<tr><td><span class="kind">${k}</span>${n}</td><td class="n">${fmt(p)} × ${q}</td><td class="n">${fmt(q * p)}<small class="w">₩${fmt(won(q * p))}</small></td></tr>`;
      }
    }
    const on = hasArr();
    $('lines').innerHTML = !on ? `<tr><td>${NEED}</td></tr>` : h || '<tr><td>항목을 골라 주세요.</td></tr>';
    const krw = won(sum), t = Math.max(1, total()), stay = findStay(S.stay);
    const rounds = Object.entries(S.golf).filter(([k, v]) => v && Number(k) <= S.nights).length;
    const per = perPerson(sum, golfSum);
    // 2026-12-18: 큰 글씨는 1인 금액(손님은 1인 금액으로 비교), 총액은 아래 작은 줄
    const pl = per.split ? '골프 1인' : '1인';
    if (on) $('krw').innerHTML = `<small class="bigl">${pl}</small>₩ ${fmt(per.gK)}`; else $('krw').textContent = '도착일을 골라 주세요';
    $('barl').textContent = on ? `${pl} 예상` : '예상'; $('barkrw').textContent = on ? `₩ ${fmt(per.gK)}` : '도착일 선택';
    $('krw').classList.toggle('pending', !on);
    if ($('arrhint')) $('arrhint').hidden = on;   // 도착일 안내 띠: 날짜를 고르면 숨김
    if (on && !FUNNEL.shown) { FUNNEL.shown = true; ev('quote_price_shown', { from_link: FUNNEL.fromLink ? 1 : 0, nights: S.nights }); }
    $('totl').textContent = `${t}명 총`;
    $('tot').textContent = on ? `₩ ${fmt(krw)} · ฿ ${fmt(sum)}` : '-';
    $('ppw').hidden = !(on && per.split);
    $('pp').textContent = on && per.split ? `₩ ${fmt(per.cK)}` : '-';
    $('qwarn').hidden = !asks || !on;
    $('qwarn').textContent = `요금 확인이 필요한 항목 ${asks}개는 합계에서 빠져 있어요. 문의 주시면 확인해 드려요.`;
    $('qper').textContent = pLabel();
    $('chips').innerHTML = [`${total()}명`, `${rounds}라운드`, stay ? stay.name : '숙소 없음', `${S.cls} ${cars}대`].map(c => `<span>${c}</span>`).join('');
    $('rate').textContent = `환율 1바트 = ${D.rate}원 (${D.rateNote}) · 요금 기준일 ${D.updated} · 예상 견적이며 예약 가능 여부 확인 후 확정됩니다.`;
    $('carnote').textContent = `총 ${total()}명 → ${S.cls} ${cars}대`;
    const cw = S.golf[S.nights] && !canFull ? '출국일 골프는 수완나품 출국일 때 하루 종일 차량으로 가능해요. 그 외는 상담으로 맞춰 드려요.'
      : $('full').checked && !canFull ? '하루 종일 이용 후 공항은 수완나품만 가능해서 일반 샌딩으로 계산했어요.' : '';
    $('carwarn').hidden = !cw; $('carwarn').textContent = cw;
    $('full').disabled = !canFull;

    // 예약 문의 영역의 선택 내역
    const arr = arrival();
    const golfLines = Object.entries(S.golf).filter(([k, v]) => v && Number(k) <= S.nights).sort((a, b) => a[0] - b[0]).map(([k, v]) => { const dd = addDay(arr, Number(k)), gg = rateOn(findGolf(v), dd); return `${on ? md(dd) : `${Number(k) + 1}일차`} ${golfName(gg, is27(Number(k), gg))}`; });
    $('summary').innerHTML = [
      on ? `일정: ${short(arr)} ~ ${short(addDay(arr, S.nights))} (${pLabel()})` : `일정: 도착일 미정 (${pLabel()})`,
      `인원: 골프 ${S.golfers}명 + 동반 ${S.guests}명`,
      `숙소: ${stay ? `${stay.name}${stay.group.type === 'room' ? ` ${S.rooms}실` : ''}` : '없음'}`,
      `골프: ${golfLines.length ? golfLines.join(', ') : '없음'}`,
      `차량: ${S.cls} ${cars}대 · ${S.ap} 공항`,
    ].map(x => `<li>${x}</li>`).join('');
    $('sumper').textContent = !on ? NEED : `${per.split ? `골프 1인 약 ₩ ${fmt(per.gK)} · 동반 1인 약 ₩ ${fmt(per.cK)}` : `1인 약 ₩ ${fmt(per.gK)}`} · 총 ฿ ${fmt(sum)}`;
    $('sumkrw').textContent = on ? `₩ ${fmt(krw)}` : '';

    const b = $('krw'); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 220);
    return { days, sum, krw, asks, golfSum, per };
  }

  /* ── 1인 금액: 동반 인원이 있으면 골프비는 골퍼끼리, 숙소·차량은 전체 인원으로 나눔 ── */
  // 2026-12-18: 블로그·추천 코스와 같은 한국식 표기(3박 5일)를 먼저, 태국 현지 날짜는 괄호로
  const pLabel = () => `${S.nights}박 ${S.nights + 2}일 (태국 ${S.nights}박 ${S.nights + 1}일)`;
  function perPerson(sum, golfSum) {
    const t = Math.max(1, total());
    if (!S.guests) {
      const k = Math.round(won(sum) / t), bt = Math.round(sum / t);
      return { split: false, gB: bt, gK: k, text: `₩ ${fmt(k)} · ฿ ${fmt(bt)}` };
    }
    const shared = (sum - golfSum) / t, gb = golfSum / Math.max(1, S.golfers) + shared;
    const r = { split: true, gB: Math.round(gb), gK: Math.round(gb * D.rate), cB: Math.round(shared), cK: Math.round(shared * D.rate) };
    r.text = `골프 ₩ ${fmt(r.gK)} · 동반 ₩ ${fmt(r.cK)}`;
    return r;
  }

  /* ── 날짜별 견적서 (수박투어 '태국 여행 견적서' 양식, 바트·원화 함께) ── */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const longDate = iso => `${iso} (${WD[dow(iso)]})`;
  const todayIso = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  function renderSheet() {
    const { days } = build(), arr = arrival(), t = Math.max(1, total()), stay = findStay(S.stay), C = D.contact || {};
    let sum = 0, golfSum = 0, asks = 0, body = '';
    const dayBodies = [];   // 날짜마다 따로 묶음 (휴대폰에서는 날짜별 카드로 보임)
    const teeV = $('tee').value, teeTxt = teeV === '오전' || teeV === '오후' ? `티오프 ${teeV} 희망` : '티오프 시간 미정';
    // '시간' 칸: 정확한 시각은 확정 때 정하므로 언제 쓰는 항목인지 적음
    const timeOf = (kind, name, di) => kind === '숙소' ? (di === 0 ? '체크인' : '숙박')
      : kind === '차량' ? (/→ 파타야$/.test(name) ? '항공 도착 후' : /12시간 →|→ (수완나품|돈므앙)/.test(name) ? (/12시간/.test(name) ? '골프 후 공항 이동' : '출국 시간 맞춰') : '골프 일정')
      : teeTxt;
    for (const [di, day] of days.entries()) {
      body = '';
      const we = isWeekend(day.d), cls = dow(day.d) === 0 || D.dates.publicHoliday.includes(day.d) ? 'sun' : dow(day.d) === 6 ? 'sat' : '';
      day.rows.forEach(([k, n, q, p, ask], j) => {
        if (ask) asks++;
        else { sum += q * p; if (k.startsWith('골프')) golfSum += q * p; }
        const kind = k.split(' · ')[0], tag = k.split(' · ')[1] || '';
        const sub = kind === '숙소' ? [stay && stay.group.desc, tag].filter(Boolean).join(' · ')
          : kind === '차량' ? '기사 + 유류비 + 통행료 포함'
          : `그린피 + 카트피 + 캐디피 포함 · ${tag || (we ? '주말' : '주중')}`;
        body += `<tr${j === 0 ? ' class="first"' : ''}>`
          + (j === 0 ? `<td class="date ${cls}" rowspan="${day.rows.length}">${longDate(day.d)}</td>` : '');
        const tm = timeOf(kind, n, di);
        body += `<td class="tm">${tm}</td><td class="kind ${kind === '숙소' ? 'k-stay' : kind === '차량' ? 'k-car' : 'k-golf'}">${kind}</td>`
          + `<td class="pname"><b>${esc(n)}</b><small>${esc(sub)}<span class="mtm"> · ${tm}</span></small></td>`
          + `<td class="c">${q}</td>`
          + (ask ? '<td class="ask" colspan="3">요금 확인 필요 (합계 제외)</td></tr>'
                 : `<td class="n unit">฿ ${fmt(p)}</td><td class="n sb">฿ ${fmt(q * p)}</td><td class="n sw">₩ ${fmt(won(q * p))}</td></tr>`);
      });
      if (body) dayBodies.push(body);
    }
    const shb = $('shbody');
    shb.parentNode.querySelectorAll('tbody.shday').forEach(el => el.remove());
    if (!hasArr()) shb.innerHTML = `<tr><td colspan="8" class="c msg">${NEED}</td></tr>`;
    else if (!dayBodies.length) shb.innerHTML = '<tr><td colspan="8" class="c msg">위에서 일정과 항목을 골라 주세요.</td></tr>';
    else {
      shb.innerHTML = dayBodies[0];
      shb.parentNode.insertAdjacentHTML('beforeend', dayBodies.slice(1).map(b => `<tbody class="shday">${b}</tbody>`).join(''));
    }
    const krw = won(sum);
    const info = [
      ['업체명', '수박투어', '고객명', `${esc($('nm').value.trim() || '고객')} 님`],
      ['사업자번호', C.bizNo || '', '인원', `${t}명${S.guests ? ` (골프 ${S.golfers} · 동반 ${S.guests})` : ''}`],
      ['연락처', `한국 : ${C.korea || ''}<br>태국 : ${C.thailand || ''}<br>카카오톡 : ${D.kakaoId || ''}`, '여행 시작일', hasArr() ? `${arr}<br><span class="sm">여행 종료일</span> ${addDay(arr, S.nights)}` : '미정'],
      ['계좌번호', D.bank ? esc(D.bank) : '-', '견적일 · 환율', `${todayIso()} · ${D.rate}`],
      ['', '', '예상 금액', hasArr() ? `<b>₩ ${fmt(krw)}</b>` : '-'],
    ];
    $('shinfo').innerHTML = info.map(([a, b, c, d]) => `<tr>${a ? `<th>${a}</th><td>${b}</td>` : '<td colspan="2" class="blank"></td>'}<th class="r">${c}</th><td>${d}</td></tr>`).join('');
    $('shincl').textContent = D.included;
    $('shexcl').textContent = D.excluded;
    $('shnote').textContent = `예상 견적입니다. 골프장·숙소 예약 가능 여부를 확인한 뒤 확정 견적서를 보내 드립니다.${asks ? ` 요금 확인이 필요한 ${asks}개 항목은 합계에서 빠져 있습니다.` : ''} (요금 기준일 ${D.updated} · 1바트 = ${D.rate}원)`;
    const on = hasArr(), per = perPerson(sum, golfSum);
    $('shthb').textContent = on ? `฿ ${fmt(sum)}` : '-';
    $('shkrw').textContent = on ? `₩ ${fmt(krw)}` : '-';
    $('shperlabel').textContent = per.split ? `골프 1인 금액 (${S.golfers}명)` : `1인 금액 (${t}명 기준)`;
    $('shpthb').textContent = on ? `฿ ${fmt(per.gB)}` : '-';
    $('shpkrw').textContent = on ? `₩ ${fmt(per.gK)}` : '-';
    $('shper2').hidden = !per.split || !on;
    if (per.split) {
      $('shper2label').textContent = `동반 1인 금액 (${S.guests}명)`;
      $('shp2thb').textContent = `฿ ${fmt(per.cB)}`;
      $('shp2krw').textContent = `₩ ${fmt(per.cK)}`;
    }
  }
  /* 구글 애널리틱스(GA4)에 손님이 누른 버튼 기록 (index.html에 GA4 코드가 없으면 아무 일도 안 함) */
  const track = (name, params) => ev(name, params);

  $('printBtn').addEventListener('click', () => { track('print_quote'); renderSheet(); window.print(); });
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target.id === 'nm' || e.target.id === 'tee') renderSheet(); }));

  /* 견적서 이미지 저장: html2canvas로 그림 파일을 만들어 휴대폰은 공유(카톡 등), 컴퓨터는 다운로드 */
  const H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  const loadH2C = () => window.html2canvas ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = H2C; s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
  $('imgBtn').addEventListener('click', async () => {
    track('save_quote_image');
    const b = $('imgBtn'), label = b.textContent;
    b.disabled = true; b.textContent = '이미지 만드는 중…';
    try {
      renderSheet();
      await loadH2C();
      const canvas = await window.html2canvas($('sheetDoc'), { scale: 2, backgroundColor: '#ffffff', useCORS: true });
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      const name = `수박투어_견적서_${hasArr() ? arrival() : todayIso()}.png`;
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        try { await navigator.share({ files: [file], title: '수박투어 견적서' }); }
        catch (err) { if (err.name !== 'AbortError') throw err; }
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      }
    } catch (err) {
      alert('이미지를 만들지 못했어요. 화면 캡처나 "인쇄 · PDF 저장"을 이용해 주세요.');
    } finally { b.disabled = false; b.textContent = label; }
  });

  /* ── 추천 코스: prices.js의 presets. 카드에 현재 도착일 기준 1인 예상 금액을 보여 주고, 누르면 그대로 채움 ── */
  function presetState(p) {
    const golf = {};
    for (let i = 1; i <= p.nights; i++) golf[i] = (p.golf && p.golf[i] && findGolf(p.golf[i])) ? p.golf[i] : '';
    const st = findStay(p.stay);
    return { nights: p.nights, golfers: p.golfers, guests: p.guests || 0, stay: st ? st.name : '', open: st ? st.group.group : null,
             roomsAuto: true, clsAuto: true, golf, holes: {}, active: 1 };
  }
  function renderPresets() {
    const P = D.presets || [];
    $('presets-panel').hidden = !P.length;
    if (!P.length) return;
    const saved = { ...S };
    $('presets').innerHTML = P.map((p, i) => {
      Object.assign(S, presetState(p)); autoFill();
      const rounds = Object.values(S.golf).filter(Boolean).length;
      if (!hasArr()) return `<button type="button" class="card preset" data-preset="${i}"><b>${esc(p.title)}</b><span>${esc(p.desc || '')}</span>`
        + `<span class="pp">${total()}명 · 골프 ${rounds}회 · 도착일을 고르면 1인 금액이 나와요</span></button>`;
      let sum = 0, ask = 0;
      build().days.forEach(d => d.rows.forEach(([, , q, pr, a]) => { if (a) ask++; else sum += q * pr; }));
      const t = Math.max(1, total());
      return `<button type="button" class="card preset" data-preset="${i}"><b>${esc(p.title)}</b><span>${esc(p.desc || '')}</span>`
        + `<span class="pp">${t}명 · 1인 약 <strong>₩ ${fmt(Math.round(won(sum) / t))}</strong>${ask ? ' · 일부 요금 확인 필요' : ''}</span></button>`;
    }).join('');
    Object.assign(S, saved);
  }

  /* ── 견적 링크 공유: 고른 내용을 주소(#q=...)에 담아 일행에게 보냄 ── */
  const OPTS = ['pick', 'golfcar', 'send', 'full'];
  function shareUrl() {
    const p = new URLSearchParams();
    if (hasArr()) p.set('a', arrival());
    p.set('n', S.nights); p.set('g', S.golfers); p.set('c', S.guests);
    p.set('s', S.stay || '-');
    if (!S.roomsAuto) p.set('r', S.rooms);
    p.set('ap', S.ap);
    if (!S.clsAuto) p.set('cl', S.cls);
    p.set('gm', S.gmode);
    const gf = [];
    for (let i = 1; i <= S.nights; i++) gf.push(`${i}:${S.golf[i] || ''}${S.holes[i] === 27 ? ':27' : ''}`);
    p.set('gf', gf.join('|'));
    p.set('o', OPTS.map(id => $(id).checked ? 1 : 0).join(''));
    return location.href.split('#')[0] + '#q=' + encodeURIComponent(p.toString());
  }
  function loadFromHash() {
    const m = location.hash.match(/^#q=(.+)$/);
    if (!m) return;
    track('open_quote_link'); FUNNEL.fromLink = true;
    try {
      const p = new URLSearchParams(decodeURIComponent(m[1]));
      const num = (k, [lo, hi], d) => p.has(k) && Number.isFinite(Number(p.get(k))) ? Math.min(hi, Math.max(lo, Number(p.get(k)))) : d;
      if (/^\d{4}-\d{2}-\d{2}$/.test(p.get('a') || '')) $('arr').value = p.get('a');
      S.nights = num('n', LIMITS.nights, S.nights);
      S.golfers = num('g', LIMITS.golfers, S.golfers);
      S.guests = num('c', LIMITS.guests, S.guests);
      const st = findStay(p.get('s'));
      S.stay = st ? st.name : ''; S.open = st ? st.group.group : null;
      if (p.has('r')) { S.rooms = num('r', LIMITS.rooms, S.rooms); S.roomsAuto = false; }
      if (['수완나품', '돈므앙'].includes(p.get('ap'))) S.ap = p.get('ap');
      if (D.cars[p.get('cl')]) { S.cls = p.get('cl'); S.clsAuto = false; }
      if (['12h', 'rt'].includes(p.get('gm'))) S.gmode = p.get('gm');
      S.golf = {}; S.holes = {};
      (p.get('gf') || '').split('|').forEach(x => {
        const [k, v, h] = x.split(':'), i = Number(k);
        if (!(i >= 1 && i <= S.nights)) return;
        S.golf[i] = v && findGolf(v) ? v : '';
        if (h === '27') S.holes[i] = 27;
      });
      const o = p.get('o') || '';
      OPTS.forEach((id, j) => { if (o[j] === '0' || o[j] === '1') $(id).checked = o[j] === '1'; });
    } catch (err) { /* 주소가 깨졌으면 기본 예시로 */ }
  }
  $('mapBtn').addEventListener('click', () => track('open_golf_map'));
  $('shareBtn').addEventListener('click', () => {
    track('share', { method: 'quote_link' });
    const u = shareUrl();
    try { navigator.clipboard.writeText(u).catch(() => fallbackCopy(u)); } catch (err) { fallbackCopy(u); }
    try { history.replaceState(null, '', u); } catch (err) { /* 일부 환경에서는 주소 표시만 못 바꿈 */ }
    const b = $('shareBtn'), t0 = b.textContent;
    b.textContent = '링크를 복사했어요 · 카톡에 붙여넣기 하세요';
    setTimeout(() => { b.textContent = t0; }, 2200);
  });

  function render() { autoFill(); renderInputs(); renderQuote(); renderSheet(); renderPresets(); }

  /* ── 이벤트 ── */
  const LIMITS = { nights: [2, 7], golfers: [1, 12], guests: [0, 8], rooms: [1, 8] };
  document.addEventListener('click', e => {
    const pr = e.target.closest('[data-preset]');
    if (pr) {
      Object.assign(S, presetState(D.presets[Number(pr.dataset.preset)]));
      render();
      $('step-date').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const s = e.target.closest('[data-k]');
    if (s) {
      const k = s.dataset.k, [lo, hi] = LIMITS[k];
      S[k] = Math.min(hi, Math.max(lo, S[k] + Number(s.dataset.d)));
      if (k === 'rooms') S.roomsAuto = false;
      if (k === 'nights') {
        const last = (D.lastDayGolfNights || []).includes(S.nights) ? S.nights : S.nights - 1;
        for (let i = 1; i <= last; i++) if (!(i in S.golf)) S.golf[i] = D.recommendedGolf[(i - 1) % D.recommendedGolf.length];
      }
      render(); return;
    }
    const gp = e.target.closest('[data-group]');
    if (gp) {
      const g = STAYS.find(x => x.group === gp.dataset.group);
      S.open = g ? g.group : null;
      if (!g) S.stay = '';
      else if (!g.items.some(it => it.name === S.stay)) {
        S.stay = g.type === 'villa' ? (g.items.find(v => v.bedrooms * D.perBedroom >= total()) || g.items.at(-1)).name : g.items[0].name;
      }
      render(); return;
    }
    const st = e.target.closest('[data-stay]'); if (st) { S.stay = st.dataset.stay; render(); return; }
    const co = e.target.closest('[data-course]');
    if (co) {
      S.golf[S.active] = co.dataset.course;
      if (S.active === S.nights) $('full').checked = true;
      S.active = S.active >= S.nights ? 1 : S.active + 1;
      render(); return;
    }
    const hh = e.target.closest('[data-hday]');
    if (hh) { const i = Number(hh.dataset.hday); S.holes[i] = Number(hh.dataset.h); S.active = i; render(); return; }
    const day = e.target.closest('[data-act]');
    if (day && e.target.tagName !== 'SELECT' && !e.target.closest('.holes')) { S.active = Number(day.dataset.act); render(); return; }
    const gm = e.target.closest('[data-gmode]'); if (gm) { S.gmode = gm.dataset.gmode; render(); return; }
    const ap = e.target.closest('[data-ap]'); if (ap) { S.ap = ap.dataset.ap; render(); return; }
    const c = e.target.closest('[data-cls]'); if (c) { S.cls = c.dataset.cls; S.clsAuto = false; render(); }
  });
  document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.day && S.active !== Number(e.target.dataset.day)) { S.active = Number(e.target.dataset.day); document.querySelectorAll('.day').forEach(d => d.classList.toggle('on', d.dataset.act === e.target.dataset.day)); } });
  document.addEventListener('change', e => {
    if (e.target.dataset.day) {
      const i = Number(e.target.dataset.day);
      S.golf[i] = e.target.value; S.active = i;
      if (i === S.nights && e.target.value) $('full').checked = true;
      render();
    } else if (['arr', 'pick', 'golfcar', 'send', 'full'].includes(e.target.id)) {
      if (e.target.id === 'arr' && e.target.value && !FUNNEL.arrPicked) { FUNNEL.arrPicked = true; ev('select_arrival', { from_link: FUNNEL.fromLink ? 1 : 0 }); }
      render();
    }
  });

  /* ── 예약 문의: 견적 내용을 복사해 카카오톡으로 보내게 함 ── */
  // 버튼을 누르면 견적 내용을 복사하고, 같은 클릭으로 카카오톡 채널 채팅창을 새 창으로 엶
  function inquiryText() {
    const { days, sum, krw, asks, per } = renderQuote(), arr = arrival();
    const txt = ['[수박투어 예약 문의]', `이름: ${$('nm').value || '-'} / 연락처: ${$('ct').value || '-'}`,
      hasArr() ? `일정: ${short(arr)} ~ ${short(addDay(arr, S.nights))} (${pLabel()}) / 골프 ${S.golfers}명 + 동반 ${S.guests}명`
        : `일정: 도착일 미정 (${pLabel()}) / 골프 ${S.golfers}명 + 동반 ${S.guests}명`,
      ...(!hasArr() ? [...Object.entries(S.golf).filter(([k, v]) => v && Number(k) <= S.nights).sort((a, b) => a[0] - b[0]).map(([k, v]) => `- ${Number(k) + 1}일차 ${v}`),
        `숙소: ${S.stay || '없음'}`, '금액: 도착일이 정해지면 그 날짜 요금으로 안내 부탁드립니다',
        `티오프 희망: ${$('tee').value}`, `요청사항: ${$('memo').value || '-'}`] : []),
    ].concat(!hasArr() ? [] : [
      ...days.flatMap(d => [`■ ${short(d.d)}`, ...d.rows.map(([k, n, q, p, ask]) => ask ? `- ${k} | ${n} × ${q} = 요금 확인 필요` : `- ${k} | ${n} × ${q} = ${fmt(q * p)}바트`)]),
      `예상 합계: ${fmt(sum)}바트 (약 ${fmt(krw)}원)${asks ? ` · 요금 확인 필요 ${asks}건 제외` : ''}`,
      per.split ? `1인: 골프 약 ${fmt(per.gK)}원 / 동반 약 ${fmt(per.cK)}원` : `1인: 약 ${fmt(per.gK)}원`,
      `티오프 희망: ${$('tee').value}`, `요청사항: ${$('memo').value || '-'}`]).join('\n');
    return txt;
  }
  let lastSent = 0;
  function copyInquiry(e) {
    // 2026-12-13: 도착일·이름·연락처가 없어도 카톡은 바로 열림 (문의 문턱 낮추기).
    // 메일 자동 전송은 이름·연락처가 있을 때만 (없으면 사장님이 답할 곳이 카톡뿐)
    const named = !!($('nm').value.trim() && $('ct').value.trim());
    $('reqwarn').hidden = true;
    track('generate_lead', { nights: S.nights, stay: S.stay, has_date: hasArr() ? 1 : 0, has_contact: named ? 1 : 0 });
    const txt = inquiryText(), now = Date.now();
    $('sentmsg').textContent = '';
    // 스팸 방지: 숨은 칸(hp)이 채워졌으면 로봇으로 보고 보내지 않음, 60초 안에 다시 누르면 중복 전송 안 함
    if (D.inquiryUrl && named && !$('hp').value) {
      if (now - lastSent > 60000) { lastSent = now; sendInquiry(txt); }
      else $('sentmsg').textContent = '방금 보낸 문의가 있어서 다시 보내지 않았어요. ';
    }
    try { navigator.clipboard.writeText(txt).catch(() => fallbackCopy(txt)); } catch (err) { fallbackCopy(txt); }
    $('done').hidden = false;
  }
  // 구글 시트 웹 앱으로 전송 (text/plain으로 보내야 브라우저 사전 확인 없이 바로 전송됨)
  function sendInquiry(txt) {
    const { days, sum, krw } = renderQuote(), arr = arrival(), stay = findStay(S.stay);
    const golf = Object.entries(S.golf).filter(([k, v]) => v && Number(k) <= S.nights).sort((a, b) => a[0] - b[0])
      .map(([k, v]) => { const dd = addDay(arr, Number(k)), gg = rateOn(findGolf(v), dd); return `${hasArr() ? md(dd) : `${Number(k) + 1}일차`} ${golfName(gg, is27(Number(k), gg))}`; }).join(', ');
    const body = { name: $('nm').value.trim(), contact: $('ct').value.trim(), start: hasArr() ? arr : '도착일 미정', end: hasArr() ? addDay(arr, S.nights) : '', nights: S.nights,
      golfers: S.golfers, guests: S.guests, stay: stay ? stay.name + (stay.group.type === 'room' ? ` ${S.rooms}실` : '') : '없음',
      golf, car: `${S.cls} · ${S.ap}`, totalThb: hasArr() ? sum : '', totalKrw: hasArr() ? krw : '', memo: `[티오프 ${$('tee').value}] ${$('memo').value.trim()}`.trim(), text: txt };
    $('sentmsg').textContent = '수박투어에 문의가 전송됐어요. 골프장·숙소 예약 가능 여부를 확인한 뒤 확정 견적을 보내 드릴게요. ';
    try {
      fetch(D.inquiryUrl, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
        .catch(() => { $('sentmsg').textContent = '자동 전송이 안 됐어요. 카카오톡으로 보내 주세요. '; });
    } catch (err) { $('sentmsg').textContent = '자동 전송이 안 됐어요. 카카오톡으로 보내 주세요. '; }
  }
  function fallbackCopy(txt) {   // 클립보드가 막힌 곳에서는 요청사항 칸에 넣고 선택해 둠
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove();
  }
  $('kakaoBtn').addEventListener('click', copyInquiry);   // 기본 동작(채널 링크 열기)은 그대로
  // 2026-12-18: 금액 바로 아래 '이 견적 그대로 카톡으로 보내기' (이름·연락처 없이 복사 + 채널 열기)
  if ($('qkakao')) $('qkakao').addEventListener('click', e => { copyInquiry(e); $('qkdone').hidden = false; });
  $('req').addEventListener('submit', e => { e.preventDefault(); $('kakaoBtn').click(); });

  /* ── 고정 문구 ── */
  const C = D.contact || {};
  if ($('st-golf')) $('st-golf').textContent = `${D.golf.length}곳`;   // 홈 화면에만 있음
  if ($('st-stay')) $('st-stay').textContent = `${STAYS.length}곳`;
  $('li-excl').textContent = `불포함: ${D.excluded}`;
  if (D.kakaoUrl) { $('kakaoBtn').href = D.kakaoUrl; $('kakaolink').href = D.kakaoUrl; if ($('qkakao')) $('qkakao').href = D.kakaoUrl; }
  const tel = n => `<a href="tel:${String(n).replace(/[^0-9+]/g, '')}"><b>${n}</b></a>`;
  $('contact').innerHTML = `카카오톡 채널 <a href="${D.kakaoUrl}" target="_blank" rel="noopener" data-kakao="contact_line"><b>수박투어</b></a> · 카카오톡 ID <b>${D.kakaoId}</b> · 한국 ${C.korea ? tel(C.korea) : ''} · 태국 ${C.thailand ? tel(C.thailand) : ''}`;
  $('foot').innerHTML = `<b>수박투어</b> · 태국 파타야 골프 전문 여행사 · 사업자번호 ${C.bizNo || ''}<br>한국 ${C.korea || ''} · 태국 ${C.thailand || ''} · 카카오톡 ${D.kakaoId}`;
  /* ── 환율: 구글 시트 '환율' 탭의 '홈페이지 적용 환율'(Apps Script 주소?type=rate)을 받아 씀.
        연결이 안 되면 prices.js의 rate 그대로 (그래서 처음 화면은 항상 바로 계산됨) ── */
  D.rateNote = D.liveRate ? '기본 환율' : '고정 환율';
  function loadLiveRate() {
    if (!D.liveRate || !D.inquiryUrl || !window.fetch) return;
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 8000);
    fetch(D.inquiryUrl + (D.inquiryUrl.includes('?') ? '&' : '?') + 'type=rate', ctl ? { signal: ctl.signal } : {})
      .then(r => r.json())
      .then(j => {
        const r = Number(j && j.rate);
        if (j && j.ok && r >= 20 && r <= 80) {   // 엉뚱한 값이면 무시
          D.rate = r;
          D.rateNote = `${j.mode === 'live' ? '실시간' : '고정'} · ${j.updated} 기준`;
          render();
        }
      })
      .catch(() => { /* 배포 전이거나 연결 실패: 기본 환율 유지 */ })
      .finally(() => clearTimeout(timer));
  }

  /* 2026-12-13 문의 늘리기: 카톡·전화 누른 곳 기록, 도착일 안내 띠 버튼, 아래 띠 '카톡 문의' */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a'); if (!a) return;
    if (a.dataset.kakao) ev('kakao_click', { place: a.dataset.kakao, has_date: hasArr() ? 1 : 0 });
    else if (/^tel:/.test(a.getAttribute('href') || '')) ev('phone_click', { place: 'quote' });
  });
  $('kakaoBtn').dataset.kakao = 'inquiry'; if ($('qkakao')) $('qkakao').dataset.kakao = 'quote_box'; $('kakaolink').dataset.kakao = 'inquiry_retry';
  if ($('barkakao')) $('barkakao').addEventListener('click', () => ev('bar_inquiry_click', { has_date: hasArr() ? 1 : 0 }));
  if ($('arrhintbtn')) $('arrhintbtn').addEventListener('click', () => {
    ev('arrival_hint_click', { from_link: FUNNEL.fromLink ? 1 : 0 });
    const el = $('arr'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus();
    try { if (el.showPicker) el.showPicker(); } catch (err) { /* 달력 자동 열기를 막는 브라우저도 있음 */ }
  });
  loadFromHash();   // 공유 링크(#q=...)로 열었으면 그 견적으로 채움
  if (FUNNEL.fromLink && $('arrhinttx')) $('arrhinttx').textContent = '블로그에서 고른 일정이 들어 있어요. 태국 도착일만 고르면 금액이 바로 나옵니다.';
  render();
  loadLiveRate();
})();
