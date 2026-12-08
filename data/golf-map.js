/* 골프장 이동 시간 지도 데이터 (map.html 이 읽음)
   - 시간이 바뀌면 time(보이는 글자)과 max(가장 긴 분, 색 결정)만 고치면 됩니다.
     색: max 30 이하 = 초록(가까움), 45 이하 = 주황(보통), 그 위 = 빨강(멂)
   - courses 는 견적 계산기(prices.js) 골프장 이름에서 ' 18홀'을 뗀 것과 똑같이 적어야 합니다.
     (tools\지도-점검.ps1 이 빠진 곳을 알려 줌)
   - source: 사장님 / 공식 블로그 / 검색  (공개 전 사장님 확인용, 화면엔 안 나옴)
   - 좌표: OpenStreetMap 장소 검색, 피닉스·방프라·이스턴 스타는 where2golf (2026-12-05)
   - side: 지도 이름표를 점의 어느 쪽에 붙일지 (left/right/top/bottom, 이름표끼리 겹치지 않게)
   - 요금은 이 파일에 넣지 않습니다. */
window.SUBAK_MAP = {
  center: { name: '파타야 시내', lat: 12.9347, lng: 100.8835 },
  note: '승용차 기준, 출퇴근 시간과 숙소 위치에 따라 달라집니다.',
  points: [
    { name: '파타야 CC', courses: ['파타야 CC'], lat: 12.9181, lng: 101.0491, dir: '동쪽 · 방라뭉', side: 'right', time: '약 30분', max: 30, photo: 'images/golf/pattaya-cc.jpg', source: '사장님' },
    { name: '시암 CC (4코스)', courses: ['시암 올드', '시암 플랜테이션', '시암 롤링힐스', '시암 워터사이드'], lat: 12.9108, lng: 100.9850, dir: '동쪽 · 마프라찬 호수', side: 'bottom', time: '30분 이내', max: 30, photo: 'images/golf/siam-old.jpg', source: '공식 블로그' },
    { name: '람차방', courses: ['람차방'], lat: 13.0309, lng: 101.0399, dir: '북쪽 · 파타야~시라차 사이', side: 'left', time: '약 40분', max: 40, photo: 'images/golf/laem-chabang.jpg', source: '사장님' },
    { name: '부라파', courses: ['부라파'], lat: 13.0441, lng: 101.0418, dir: '북쪽 · 시라차', side: 'right', time: '약 40분', max: 40, photo: 'images/golf/burapha.jpg', source: '사장님' },
    { name: '피닉스', courses: ['피닉스'], lat: 12.8192, lng: 100.9520, dir: '남동쪽 · 좀티엔 지나서', side: 'left', time: '약 30분', max: 30, photo: 'images/golf/phoenix.jpg', source: '사장님 (12-08 30분 확정)' },
    { name: '뿌딸루앙', courses: ['뿌딸루앙'], lat: 12.7068, lng: 100.9496, dir: '남쪽 · 사타힙 (해군 골프장)', side: 'left', time: '약 40분', max: 40, photo: 'images/golf/phutaluang.jpg', source: '사장님' },
    { name: '치찬', courses: ['치찬'], lat: 12.7741, lng: 100.9620, dir: '남동쪽 · 카오치짠 부처 절벽 옆', side: 'right', time: '약 40분', max: 40, photo: 'images/golf/chee-chan.jpg', source: '사장님' },
    { name: '헤르메스', courses: ['헤르메스'], lat: 12.9353, lng: 101.0507, dir: '동쪽 · 파타야 CC 근처', side: 'top', time: '약 30분', max: 30, photo: 'images/golf/hermes.jpg', source: '사장님' },
    { name: '라용 반창 (3곳)', courses: ['실키오크', '그린밸리', '세인트 앤드류'], lat: 12.8070, lng: 101.0738, dir: '남동쪽 · 라용 반창, 한 단지', side: 'right', time: '약 40분', max: 40, photo: 'images/golf/st-andrews.jpg', source: '사장님' },
    { name: '이스턴 스타', courses: ['이스턴 스타'], lat: 12.7027, lng: 101.0408, dir: '남동쪽 · 라용 반창, 우타파오 공항 지나서', side: 'right', time: '약 40분', max: 40, photo: 'images/golf/eastern-star.jpg', source: '사장님' },
    { name: '방프라', courses: ['방프라'], lat: 13.2246, lng: 100.9681, dir: '북쪽 · 시라차 방프라', side: 'left', time: '약 50분', max: 50, photo: 'images/golf/bangpra.jpg', source: '사장님' },
    { name: '파타나', courses: ['파타나'], lat: 13.0897, lng: 101.1447, dir: '북동쪽 · 시라차 카오칸송', side: 'left', time: '약 45분', max: 45, photo: 'images/golf/pattana.jpg', source: '사장님' },
    { name: '카오키여우', courses: ['카오키여우'], lat: 13.2073, lng: 101.0336, dir: '북쪽 · 카오키여우 동물원 쪽', side: 'right', time: '약 50분', max: 50, photo: 'images/golf/khao-kheow.jpg', source: '사장님' },
    { name: '그린우드', courses: ['그린우드'], lat: 13.1608, lng: 101.2289, dir: '북동쪽 · 반븡', side: 'top', time: '약 50분', max: 50, photo: 'images/golf/greenwood.jpg', source: '사장님' },
    { name: '파타비아', courses: ['파타비아'], lat: 13.1407, lng: 101.2270, dir: '북동쪽 · 반븡 크롱끼우', side: 'right', time: '약 50분', max: 50, photo: 'images/golf/pattavia.jpg', source: '사장님' },
    { name: '트레저힐', courses: ['트레저힐'], lat: 13.1417, lng: 101.1918, dir: '북동쪽 · 반븡', side: 'left', time: '약 50분', max: 50, photo: '', source: '사장님' }
  ]
};
