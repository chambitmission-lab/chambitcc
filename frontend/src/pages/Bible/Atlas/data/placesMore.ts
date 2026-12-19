import type { AtlasPlace } from '../atlasTypes'

// 지도여행 장소 — 2026-12 에 더한 여정들의 장소.
// (요셉 · 가나안 정복 · 포로와 귀환 · 예루살렘의 마지막 한 주 · 다메섹 · 일곱 교회)
//
// 좌표 규약은 placesOT.ts 와 같다 — 통용되는 비정 위치를 쓰고, 확정되지 않은 곳은
// modern/blurb 에 "추정·전승지"임을 밝힌다.
//
// ★'마지막 한 주' 장소만 좌표가 소수 넷째 자리다. 이 여정은 반경 3km 안에서
//   벌어지는 일이라 지도를 수백 배 확대해 보는데(AtlasJourney.minSpan), 다른
//   장소처럼 0.01도(약 1km)로 반올림하면 핀이 한 점에 뭉친다. 그래서 이 여정은
//   기존 'jerusalem'·'olivet'(1km 단위로 찍은 핀)을 쓰지 않고 따로 찍었다.

export const PLACES_MORE: Record<string, AtlasPlace> = {
  // ── 요셉의 길 ───────────────────────────────────────────────
  dothan: {
    id: 'dothan',
    name: '도단',
    modern: '팔레스타인 텔 도탄 유적',
    lat: 32.41,
    lng: 35.24,
    blurb:
      '세겜에서 북쪽으로 하룻길. 애굽으로 가는 대상(隊商)의 길목이라, 지나가던 상인들에게 사람을 팔 수 있었던 자리입니다.',
    events: [
      {
        text: '형들이 동생을 구덩이에 던지고, 지나가던 상인들에게 은 이십에 팔다',
        ref: { book: 1, chapter: 37, verse: 28, label: '창세기 37:28' },
      },
      {
        text: '엘리사를 잡으러 온 군대보다 더 많은 불말과 불병거가 산에 가득하다',
        ref: { book: 12, chapter: 6, verse: 17, label: '열왕기하 6:17' },
      },
    ],
    figures: ['요셉', '엘리사'],
  },

  // ── 가나안 정복의 길 ───────────────────────────────────────────
  shittim: {
    id: 'shittim',
    name: '싯딤',
    modern: '요르단 텔 엘함맘 일대(추정)',
    lat: 31.84,
    lng: 35.67,
    blurb:
      '요단강 동쪽, 여리고를 건너다보는 들판. 사십 년 광야 길의 마지막 진영이 여기 섰습니다.',
    events: [
      {
        text: '여호수아가 정탐꾼 두 사람을 가만히 보내 그 땅을 엿보게 하다',
        ref: { book: 6, chapter: 2, verse: 1, label: '여호수아 2:1' },
      },
    ],
    figures: ['여호수아', '라합'],
  },

  gilgal: {
    id: 'gilgal',
    name: '길갈',
    modern: '여리고 동쪽 평지(위치 추정)',
    lat: 31.85,
    lng: 35.52,
    blurb:
      '요단을 건너 처음 진을 친 곳. 강바닥에서 메고 나온 돌 열둘을 세워, 훗날 자녀들이 물을 때 들려줄 이야기를 남겼습니다.',
    events: [
      {
        text: '강 한가운데서 가져온 돌 열둘을 세워 기념으로 삼다',
        ref: { book: 6, chapter: 4, verse: 20, label: '여호수아 4:20' },
      },
      {
        text: '그 땅의 소산을 먹은 다음 날, 사십 년 내리던 만나가 그치다',
        ref: { book: 6, chapter: 5, verse: 12, label: '여호수아 5:12' },
      },
    ],
    figures: ['여호수아'],
  },

  ai: {
    id: 'ai',
    name: '아이',
    modern: '팔레스타인 엣텔 유적(추정)',
    lat: 31.92,
    lng: 35.26,
    blurb:
      '벧엘 동쪽의 작은 성. 여리고를 무너뜨린 직후, 이스라엘은 이 작은 성 앞에서 뜻밖에 무너집니다.',
    events: [
      {
        text: '한 사람이 감춘 것 때문에, 삼천 명이 작은 성 앞에서 도망치다',
        ref: { book: 6, chapter: 7, verse: 5, label: '여호수아 7:5' },
      },
    ],
    figures: ['여호수아'],
  },

  gibeon: {
    id: 'gibeon',
    name: '기브온',
    modern: '팔레스타인 엘지브',
    lat: 31.85,
    lng: 35.18,
    blurb:
      '예루살렘 북서쪽의 큰 성읍. 주민들이 먼 나라에서 온 것처럼 꾸며 화친을 맺었고, 이스라엘은 그 약속 때문에 이 성을 지키러 밤새 올라옵니다.',
    events: [
      {
        text: '"태양아 너는 기브온 위에 머무르라" — 해가 거의 종일토록 지지 않다',
        ref: { book: 6, chapter: 10, verse: 12, label: '여호수아 10:12' },
      },
      {
        text: '솔로몬이 꿈에 "내가 네게 무엇을 줄꼬" 하시는 음성을 듣고 지혜를 구하다',
        ref: { book: 11, chapter: 3, verse: 5, label: '열왕기상 3:5' },
      },
    ],
    figures: ['여호수아', '솔로몬'],
  },

  hazor: {
    id: 'hazor',
    name: '하솔',
    modern: '이스라엘 북부 텔 하조르',
    lat: 33.02,
    lng: 35.57,
    blurb:
      '갈릴리 북쪽, 가나안에서 가장 큰 성. 북방 왕들을 불러 모은 맹주였습니다.',
    events: [
      {
        text: '바닷가 모래같이 많은 연합군을 물가에서 치고, 그 모든 나라의 머리였던 성을 불사르다',
        ref: { book: 6, chapter: 11, verse: 10, label: '여호수아 11:10' },
      },
    ],
    figures: ['여호수아'],
  },

  shiloh: {
    id: 'shiloh',
    name: '실로',
    modern: '팔레스타인 키르벳 세일룬',
    lat: 32.06,
    lng: 35.29,
    blurb:
      '벧엘과 세겜 사이 산지의 성읍. 정복이 일단락된 뒤 회막이 이곳에 서고, 사무엘 때까지 이스라엘의 예배 중심이 됩니다.',
    events: [
      {
        text: '온 회중이 모여 회막을 세우고, 남은 땅을 제비 뽑아 나누다',
        ref: { book: 6, chapter: 18, verse: 1, label: '여호수아 18:1' },
      },
      {
        text: '한나가 통곡하며 기도하고, 훗날 어린 사무엘을 이곳에 맡기다',
        ref: { book: 9, chapter: 1, verse: 28, label: '사무엘상 1:28' },
      },
    ],
    figures: ['여호수아', '사무엘'],
  },

  // ── 포로와 귀환의 길 ───────────────────────────────────────────
  riblah: {
    id: 'riblah',
    name: '리블라',
    modern: '시리아 서부 리블레',
    lat: 34.46,
    lng: 36.55,
    blurb:
      '오론테스 강가의 군사 거점. 바벨론 왕 느부갓네살이 원정 본부로 삼았던 곳입니다.',
    events: [
      {
        text: '유다의 마지막 왕이 아들들의 죽음을 본 뒤 두 눈을 잃고, 놋 사슬에 묶여 끌려가다',
        ref: { book: 12, chapter: 25, verse: 7, label: '열왕기하 25:7' },
      },
    ],
    figures: ['시드기야'],
  },

  babylon: {
    id: 'babylon',
    name: '바벨론',
    modern: '이라크 바빌 유적(바그다드 남쪽)',
    lat: 32.54,
    lng: 44.42,
    blurb:
      '유프라테스 강가에 선 당대 세계의 수도. 옛 바벨탑의 땅 시날이 여기이고, 유다 백성이 칠십 년 포로로 살던 곳입니다.',
    events: [
      {
        text: '강변에 앉아 시온을 기억하며 울고, 수금을 버드나무에 걸어 두다',
        ref: { book: 19, chapter: 137, verse: 1, label: '시편 137:1' },
      },
      {
        text: '다니엘이 금령을 알고도 예루살렘 쪽 창을 열고 하루 세 번 기도하다',
        ref: { book: 27, chapter: 6, verse: 10, label: '다니엘 6:10' },
      },
      {
        text: '고레스 왕이 조서를 내려, 성전을 지으러 돌아가라 하다',
        ref: { book: 15, chapter: 1, verse: 3, label: '에스라 1:3' },
      },
    ],
    figures: ['다니엘', '에스겔', '에스라'],
  },

  susa: {
    id: 'susa',
    name: '수산',
    modern: '이란 남서부 슈시',
    lat: 32.19,
    lng: 48.26,
    blurb:
      '바사(페르시아) 제국의 겨울 궁이 있던 도시. 에스더가 왕후로, 느헤미야가 왕의 술 관원으로 살던 곳입니다.',
    events: [
      {
        text: '"네가 왕후의 자리를 얻은 것이 이 때를 위함이 아닌지 누가 알겠느냐"',
        ref: { book: 17, chapter: 4, verse: 14, label: '에스더 4:14' },
      },
      {
        text: '고향 성벽이 허물어진 채라는 말을 듣고, 왕의 술 관원이 앉아 울며 금식하다',
        ref: { book: 16, chapter: 1, verse: 4, label: '느헤미야 1:4' },
      },
    ],
    figures: ['에스더', '느헤미야'],
  },

  // ── 예루살렘의 마지막 한 주 (좌표는 전승지 기준, 크게 확대해 본다) ───────────────
  bethany: {
    id: 'bethany',
    name: '베다니',
    modern: '예루살렘 동쪽 알에이자리야',
    lat: 31.7714,
    lng: 35.2614,
    blurb:
      '감람산 너머, 예루살렘에서 3km 남짓한 마을. 마르다와 마리아와 나사로의 집이 있어, 예수님이 마지막 한 주 동안 밤마다 돌아와 머무신 곳입니다.',
    events: [
      {
        text: '죽은 지 나흘 된 사람을 무덤에서 불러내시다',
        ref: { book: 43, chapter: 11, verse: 43, label: '요한복음 11:43' },
      },
      {
        text: '마리아가 지극히 비싼 향유를 예수님의 발에 붓고 머리털로 닦다',
        ref: { book: 43, chapter: 12, verse: 3, label: '요한복음 12:3' },
      },
    ],
    figures: ['마리아', '마르다', '나사로'],
  },

  bethphage: {
    id: 'bethphage',
    name: '벳바게',
    modern: '감람산 동쪽 기슭(전승지)',
    lat: 31.7765,
    lng: 35.2505,
    blurb:
      '감람산 기슭의 작은 마을. 예루살렘 입성이 여기서 시작됩니다.',
    events: [
      {
        text: '제자 둘을 보내 매인 나귀와 나귀 새끼를 풀어 오게 하시다',
        ref: { book: 40, chapter: 21, verse: 2, label: '마태복음 21:2' },
      },
    ],
  },

  temple: {
    id: 'temple',
    name: '성전',
    modern: '예루살렘 구시가 성전산',
    lat: 31.778,
    lng: 35.2354,
    blurb:
      '헤롯이 사십육 년째 고쳐 짓고 있던 성전. 예수님은 마지막 한 주 동안 날마다 이 뜰에서 가르치셨습니다.',
    events: [
      {
        text: '장사하는 자들의 상을 엎으시며 "내 집은 기도하는 집이라" 하시다',
        ref: { book: 40, chapter: 21, verse: 13, label: '마태복음 21:13' },
      },
      {
        text: '가난한 과부가 넣은 두 렙돈을 보시고, 가장 많이 넣었다 하시다',
        ref: { book: 41, chapter: 12, verse: 43, label: '마가복음 12:43' },
      },
      {
        text: '숨지시는 순간, 휘장이 위에서 아래까지 찢어져 둘이 되다',
        ref: { book: 40, chapter: 27, verse: 51, label: '마태복음 27:51' },
      },
    ],
    figures: ['예수'],
  },

  'upper-room': {
    id: 'upper-room',
    name: '다락방',
    modern: '예루살렘 시온산(전승지)',
    lat: 31.7717,
    lng: 35.229,
    blurb:
      '유월절 식사를 위해 마련된 큰 다락방. 전승은 성 남서쪽 언덕을 가리킵니다.',
    events: [
      {
        text: '대야에 물을 떠 제자들의 발을 씻기시다',
        ref: { book: 43, chapter: 13, verse: 5, label: '요한복음 13:5' },
      },
      {
        text: '떡과 잔을 나누시며 "이것은 너희를 위하여 주는 내 몸이라" 하시다',
        ref: { book: 42, chapter: 22, verse: 19, label: '누가복음 22:19' },
      },
    ],
    figures: ['예수', '베드로'],
  },

  gethsemane: {
    id: 'gethsemane',
    name: '겟세마네',
    modern: '감람산 서쪽 기슭 올리브 동산',
    lat: 31.7794,
    lng: 35.2397,
    blurb:
      '기드론 골짜기 건너편의 올리브 동산. 이름은 "기름 짜는 틀"이라는 뜻입니다.',
    events: [
      {
        text: '"내 원대로 마시옵고 아버지의 원대로 되기를 원하나이다"',
        ref: { book: 42, chapter: 22, verse: 42, label: '누가복음 22:42' },
      },
      {
        text: '제자의 입맞춤을 신호로, 검과 몽치를 든 무리에게 잡히시다',
        ref: { book: 40, chapter: 26, verse: 49, label: '마태복음 26:49' },
      },
    ],
    figures: ['예수', '베드로'],
  },

  'caiaphas-house': {
    id: 'caiaphas-house',
    name: '대제사장의 집',
    modern: '예루살렘 시온산 동쪽 비탈(전승지)',
    lat: 31.7713,
    lng: 35.2318,
    blurb:
      '대제사장 가야바의 관저. 한밤중에 공회가 모여 예수님을 심문하고, 그 뜰에서는 베드로가 불을 쬐고 있었습니다.',
    events: [
      {
        text: '닭이 울자 주께서 돌이켜 보시고, 제자는 밖에 나가 심히 통곡하다',
        ref: { book: 42, chapter: 22, verse: 61, label: '누가복음 22:61' },
      },
    ],
    figures: ['베드로'],
  },

  praetorium: {
    id: 'praetorium',
    name: '관정',
    qualifier: '빌라도',
    modern: '예루살렘 성전 북서쪽 안토니아 요새(전승지)',
    lat: 31.7803,
    lng: 35.234,
    blurb:
      '로마 총독 빌라도가 재판하던 곳. 위치는 안토니아 요새와 헤롯 궁 두 전승이 있습니다.',
    events: [
      {
        text: '"나는 그에게서 아무 죄도 찾지 못하였노라" 하고도 무리에게 내주다',
        ref: { book: 43, chapter: 18, verse: 38, label: '요한복음 18:38' },
      },
      {
        text: '가시관을 씌우고 자색 옷을 입혀 희롱하다',
        ref: { book: 43, chapter: 19, verse: 2, label: '요한복음 19:2' },
      },
    ],
    figures: ['빌라도'],
  },

  golgotha: {
    id: 'golgotha',
    name: '골고다',
    modern: '예루살렘 구시가 성묘교회(전승지)',
    lat: 31.7785,
    lng: 35.2296,
    blurb:
      '"해골의 곳"이라는 뜻. 당시에는 성 밖이었던 처형장입니다.',
    events: [
      {
        text: '두 강도 사이에서 못 박히시고, "다 이루었다" 하신 뒤 숨지시다',
        ref: { book: 43, chapter: 19, verse: 30, label: '요한복음 19:30' },
      },
      {
        text: '한편 강도에게 "오늘 네가 나와 함께 낙원에 있으리라" 하시다',
        ref: { book: 42, chapter: 23, verse: 43, label: '누가복음 23:43' },
      },
    ],
    figures: ['예수'],
  },

  'empty-tomb': {
    id: 'empty-tomb',
    name: '빈 무덤',
    modern: '예루살렘 구시가 성묘교회 안(전승지)',
    lat: 31.7797,
    lng: 35.2287,
    blurb:
      '성경은 십자가에 못 박히신 곳에 동산이 있고, 그 동산에 새 무덤이 있었다고 말합니다(요 19:41). 실제로는 골고다 바로 곁이지만, 지도에서는 두 핀이 겹치지 않도록 조금 떼어 놓았습니다.',
    events: [
      {
        text: '안식 후 첫날 새벽, 돌이 굴려져 있고 "여기 계시지 않고 살아나셨느니라"는 말을 듣다',
        ref: { book: 42, chapter: 24, verse: 6, label: '누가복음 24:6' },
      },
      {
        text: '울고 있던 여인을 "마리아야" 하고 이름으로 부르시다',
        ref: { book: 43, chapter: 20, verse: 16, label: '요한복음 20:16' },
      },
    ],
    figures: ['예수', '막달라 마리아'],
  },

  // ── 다메섹으로 가는 길 ──────────────────────────────────────────
  damascus: {
    id: 'damascus',
    name: '다메섹',
    modern: '시리아 다마스쿠스',
    lat: 33.51,
    lng: 36.29,
    blurb:
      '예루살렘에서 북쪽으로 220km, 지금도 사람이 사는 가장 오래된 도시 가운데 하나. 사울은 이 성의 믿는 사람들을 잡으러 가다가 성문 앞에서 붙잡힙니다.',
    events: [
      {
        text: '길에서 하늘로부터 빛이 둘러 비추고 "네가 어찌하여 나를 박해하느냐" 하는 소리를 듣다',
        ref: { book: 44, chapter: 9, verse: 4, label: '사도행전 9:4' },
      },
      {
        text: '아나니아가 안수하자 눈에서 비늘 같은 것이 벗어지다',
        ref: { book: 44, chapter: 9, verse: 18, label: '사도행전 9:18' },
      },
      {
        text: '제자들이 밤에 그를 광주리에 담아 성벽에서 달아 내리다',
        ref: { book: 44, chapter: 9, verse: 25, label: '사도행전 9:25' },
      },
    ],
    figures: ['바울', '아나니아'],
  },

  // ── 일곱 교회로 가는 편지 ────────────────────────────────────────
  patmos: {
    id: 'patmos',
    name: '밧모',
    modern: '그리스 파트모스 섬',
    lat: 37.31,
    lng: 26.55,
    blurb:
      '에게해의 작은 바위섬. 로마가 죄수를 보내던 유배지였고, 늙은 사도 요한이 여기서 계시를 받습니다.',
    events: [
      {
        text: '"네가 보는 것을 두루마리에 써서 일곱 교회에 보내라"',
        ref: { book: 66, chapter: 1, verse: 11, label: '요한계시록 1:11' },
      },
    ],
    figures: ['요한'],
  },

  smyrna: {
    id: 'smyrna',
    name: '서머나',
    modern: '튀르키예 이즈미르',
    lat: 38.42,
    lng: 27.14,
    blurb:
      '에게해의 부유한 항구 도시. 그 안에서 교회는 가난했고 비방을 받았습니다. 일곱 교회 가운데 책망이 없는 두 곳 중 하나입니다.',
    events: [
      {
        text: '"네가 죽도록 충성하라 그리하면 내가 생명의 관을 네게 주리라"',
        ref: { book: 66, chapter: 2, verse: 10, label: '요한계시록 2:10' },
      },
    ],
  },

  pergamum: {
    id: 'pergamum',
    name: '버가모',
    modern: '튀르키예 베르가마',
    lat: 39.12,
    lng: 27.18,
    blurb:
      '아시아 속주의 옛 수도. 언덕 위에 제우스 대제단과 황제 신전이 서 있었습니다.',
    events: [
      {
        text: '"사탄의 권좌가 있는 데"에 살면서도 믿음을 저버리지 않았다 하시다',
        ref: { book: 66, chapter: 2, verse: 13, label: '요한계시록 2:13' },
      },
    ],
  },

  thyatira: {
    id: 'thyatira',
    name: '두아디라',
    modern: '튀르키예 아크히사르',
    lat: 38.92,
    lng: 27.84,
    blurb:
      '직조와 염색 조합으로 이름난 상업 도시. 빌립보에서 만난 자색 옷감 장수 루디아의 고향입니다.',
    events: [
      {
        text: '"네 나중 행위가 처음 것보다 많도다" 칭찬하시되, 거짓 가르침을 용납함을 책망하시다',
        ref: { book: 66, chapter: 2, verse: 19, label: '요한계시록 2:19' },
      },
    ],
    figures: ['루디아'],
  },

  sardis: {
    id: 'sardis',
    name: '사데',
    modern: '튀르키예 사르트 유적',
    lat: 38.49,
    lng: 28.04,
    blurb:
      '옛 리디아 왕국의 수도. 난공불락이라 믿고 잠든 사이 두 번이나 함락된 역사가 있습니다.',
    events: [
      {
        text: '"네가 살았다 하는 이름은 가졌으나 죽은 자로다 … 일깨어"',
        ref: { book: 66, chapter: 3, verse: 1, label: '요한계시록 3:1' },
      },
    ],
  },

  philadelphia: {
    id: 'philadelphia',
    name: '빌라델비아',
    modern: '튀르키예 알라셰히르',
    lat: 38.35,
    lng: 28.52,
    blurb:
      '지진이 잦던 작은 도시. 서머나와 함께 책망 없이 칭찬만 받은 교회입니다.',
    events: [
      {
        text: '"네 앞에 열린 문을 두었으되 능히 닫을 사람이 없으리라"',
        ref: { book: 66, chapter: 3, verse: 8, label: '요한계시록 3:8' },
      },
    ],
  },

  laodicea: {
    id: 'laodicea',
    name: '라오디게아',
    modern: '튀르키예 데니즐리 부근 유적',
    lat: 37.84,
    lng: 29.11,
    blurb:
      '금융과 모직, 안약으로 부유했던 도시. 물은 멀리서 끌어와 도착하면 미지근했습니다.',
    events: [
      {
        text: '"볼지어다 내가 문 밖에 서서 두드리노니"',
        ref: { book: 66, chapter: 3, verse: 20, label: '요한계시록 3:20' },
      },
    ],
  },
}
