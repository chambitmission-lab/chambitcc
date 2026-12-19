import type { AtlasJourney } from '../atlasTypes'

// 성경 지도여행 — 2026-12 에 더한 여정 트랙.
//
// 규약은 journeys.ts 와 같다(stops 는 본문 순서, 되짚는 구간은 bow 부호를 뒤집는다).
// 화면에 서는 순서는 여기서 정하지 않는다 — journeys.ts 의 JOURNEY_ORDER 가 성경의
// 시간 순서대로 기존 여정 사이사이에 끼워 넣는다.

/** 되짚어 가는 구간의 곡선 휨 — journeys.ts 의 BACK 과 같은 값 */
const BACK = -0.16

export const JOSEPH: AtlasJourney = {
  id: 'joseph',
  group: 'ot',
  title: '요셉의 길',
  short: '요셉',
  subtitle: '팔려 간 길이 살리는 길이 되다',
  era: 'BC 1900–1800년경',
  scripture: '창세기 37–50장',
  color: '#ca8a04',
  hook: '형들의 손에 팔려 내려간 길. 이십여 년 뒤, 온 가족이 살려고 그 길을 따라 내려옵니다.',
  stops: [
    {
      place: 'hebron',
      title: '채색옷을 입고 나선 심부름',
      narration:
        '아버지가 유독 사랑한 아들. 형들의 안부를 보고 오라는 심부름을 받고 헤브론 골짜기를 떠납니다.',
      ref: { book: 1, chapter: 37, verse: 14, label: '창세기 37:14' },
    },
    {
      place: 'shechem',
      title: '들에서 헤매다',
      narration:
        '형들은 이미 자리를 옮긴 뒤였습니다. 들에서 헤매던 그에게 한 사람이 길을 일러 줍니다.',
      ref: { book: 1, chapter: 37, verse: 15, label: '창세기 37:15' },
    },
    {
      place: 'dothan',
      title: '은 이십에 팔리다',
      narration:
        '"꿈 꾸는 자가 오는도다." 형들은 옷을 벗겨 구덩이에 던지고, 지나가던 상인들에게 동생을 팝니다.',
      ref: { book: 1, chapter: 37, verse: 28, label: '창세기 37:28' },
    },
    {
      place: 'egypt',
      title: '종에서 죄수로, 죄수에서 총리로',
      narration:
        '보디발의 집에서, 또 감옥에서 십삼 년. 서른 살에 바로 앞에 서서 애굽 온 땅의 총리가 됩니다.',
      ref: { book: 1, chapter: 41, verse: 41, label: '창세기 41:41' },
    },
    {
      place: 'hebron',
      title: '"요셉이 지금까지 살아 있어"',
      narration:
        '양식을 사러 갔던 형들이 수레를 끌고 돌아옵니다. 야곱은 그 말을 듣고도 믿지 못해 어리둥절합니다.',
      ref: { book: 1, chapter: 45, verse: 26, label: '창세기 45:26' },
      bow: BACK,
    },
    {
      place: 'beersheba',
      title: '내려가기를 두려워하지 말라',
      narration:
        '약속의 땅을 떠나는 길목에서 제사를 드립니다. "내가 너와 함께 애굽으로 내려가겠고 반드시 너를 인도하여 다시 올라올 것이며."',
      ref: { book: 1, chapter: 46, verse: 3, label: '창세기 46:3' },
    },
    {
      place: 'rameses',
      title: '목을 안고 얼마 동안 울다',
      narration:
        '요셉이 수레를 갖추어 고센으로 마중 나옵니다. 이십이 년 만에 만난 아버지의 목을 안고 웁니다.',
      ref: { book: 1, chapter: 46, verse: 29, label: '창세기 46:29' },
    },
    {
      place: 'hebron',
      title: '선으로 바꾸사',
      narration:
        '야곱은 유언대로 막벨라 굴에 묻힙니다. 떨고 있는 형들에게 요셉이 말합니다. "하나님은 그것을 선으로 바꾸사."',
      ref: { book: 1, chapter: 50, verse: 20, label: '창세기 50:20' },
      bow: -0.3,
    },
  ],
}

export const JOSHUA: AtlasJourney = {
  id: 'joshua',
  group: 'ot',
  title: '가나안 정복의 길',
  short: '여호수아',
  subtitle: '강을 건너, 약속을 밟다',
  era: 'BC 1400년경',
  scripture: '여호수아 1–24장',
  color: '#65a30d',
  hook: '모세는 강 건너에서 바라보기만 했습니다. 이제 여호수아가 그 강을 건넙니다.',
  stops: [
    {
      place: 'shittim',
      title: '강 건너를 엿보다',
      narration:
        '사십 년 광야 길의 마지막 진영. 여호수아가 정탐꾼 둘을 여리고로 보냅니다.',
      ref: { book: 6, chapter: 2, verse: 1, label: '여호수아 2:1' },
    },
    {
      place: 'gilgal',
      title: '마른 땅으로 건넌 강',
      narration:
        '넘치던 요단이 멈춰 서고, 백성은 마른 땅을 밟고 건넙니다. 강바닥의 돌 열둘을 세워 기념합니다.',
      ref: { book: 6, chapter: 4, verse: 20, label: '여호수아 4:20' },
    },
    {
      place: 'jericho',
      title: '외침에 무너진 성',
      narration:
        '엿새 동안 말없이 돌고, 이레째 일곱 번. 나팔 소리와 함성에 성벽이 무너져 내립니다.',
      ref: { book: 6, chapter: 6, verse: 20, label: '여호수아 6:20' },
    },
    {
      place: 'ai',
      title: '작은 성 앞에서 무너지다',
      narration:
        '한 사람이 감춘 전리품 때문에 삼천 명이 도망칩니다. 죄를 정리한 뒤에야 다시 올라가 성을 얻습니다.',
      ref: { book: 6, chapter: 7, verse: 5, label: '여호수아 7:5' },
    },
    {
      place: 'shechem',
      title: '두 산 사이에서 읽은 율법',
      narration:
        '에발 산에 제단을 쌓고, 온 백성이 두 산 앞에 갈라 서서 축복과 저주의 말씀을 빠짐없이 듣습니다.',
      ref: { book: 6, chapter: 8, verse: 33, label: '여호수아 8:33' },
    },
    {
      place: 'gibeon',
      title: '해가 멈춘 날',
      narration:
        '속아서 맺은 약속이지만 지키러 밤새 올라갑니다. "태양아 너는 기브온 위에 머무르라."',
      ref: { book: 6, chapter: 10, verse: 12, label: '여호수아 10:12' },
      bow: BACK,
    },
    {
      place: 'hazor',
      title: '북방의 맹주를 꺾다',
      narration:
        '바닷가 모래 같은 연합군과 수많은 병거. 메롬 물가에서 그들을 치고 하솔을 불사릅니다.',
      ref: { book: 6, chapter: 11, verse: 10, label: '여호수아 11:10' },
    },
    {
      place: 'hebron',
      title: '"이 산지를 내게 주소서"',
      narration:
        '여든다섯의 갈렙이, 사십오 년 전 정탐했던 바로 그 산지를 구합니다. 아낙 사람이 아직 사는 땅이었습니다.',
      ref: { book: 6, chapter: 14, verse: 12, label: '여호수아 14:12' },
    },
    {
      place: 'shiloh',
      title: '회막이 서다',
      narration:
        '온 회중이 실로에 모여 회막을 세우고, 아직 나누지 못한 땅을 제비 뽑아 나눕니다.',
      ref: { book: 6, chapter: 18, verse: 1, label: '여호수아 18:1' },
    },
    {
      place: 'shechem',
      title: '오직 나와 내 집은',
      narration:
        '늙은 여호수아가 백성을 마지막으로 모읍니다. "너희가 섬길 자를 오늘 택하라. 오직 나와 내 집은 여호와를 섬기겠노라."',
      ref: { book: 6, chapter: 24, verse: 15, label: '여호수아 24:15' },
      bow: BACK,
    },
  ],
}

export const EXILE: AtlasJourney = {
  id: 'exile',
  group: 'ot',
  title: '포로와 귀환의 길',
  short: '포로·귀환',
  subtitle: '끌려간 길, 그리고 돌아온 길',
  era: 'BC 586–445년경',
  scripture: '열왕기하 25장 · 에스라 · 느헤미야',
  color: '#7c3aed',
  hook: '성전이 불타고 왕이 끌려갑니다. 끝난 줄 알았던 이야기는 칠십 년 뒤 다시 이어집니다.',
  stops: [
    {
      place: 'jerusalem',
      title: '성벽이 뚫리다',
      narration:
        '일 년 반의 포위 끝에 성벽이 뚫립니다. 한 달 뒤 성전과 왕궁이 불타고, 백성은 사로잡혀 갑니다.',
      ref: { book: 12, chapter: 25, verse: 4, label: '열왕기하 25:4' },
    },
    {
      place: 'riblah',
      title: '왕이 마지막으로 본 것',
      narration:
        '도망치다 붙잡힌 시드기야가 이곳으로 끌려옵니다. 눈앞에서 아들들을 잃고, 두 눈마저 잃습니다.',
      ref: { book: 12, chapter: 25, verse: 7, label: '열왕기하 25:7' },
    },
    {
      place: 'babylon',
      title: '강가에 앉아 울다',
      narration:
        '"우리가 바벨론의 여러 강변 거기에 앉아서 시온을 기억하며 울었도다." 낯선 땅에서 칠십 년이 흐릅니다.',
      ref: { book: 19, chapter: 137, verse: 1, label: '시편 137:1' },
    },
    {
      place: 'jerusalem',
      title: '통곡과 함성이 섞이다',
      narration:
        '고레스의 조서로 첫 무리가 돌아옵니다. 성전 기초가 놓이던 날, 옛 성전을 본 노인들은 울고 젊은이들은 외칩니다.',
      ref: { book: 15, chapter: 3, verse: 12, label: '에스라 3:12' },
      bow: BACK,
    },
    {
      place: 'susa',
      title: '왕궁에서 들은 고향 소식',
      narration:
        '세월이 흘러도 성벽은 허물어진 채였습니다. 그 소식을 들은 왕의 술 관원 느헤미야가 앉아서 웁니다.',
      ref: { book: 16, chapter: 1, verse: 4, label: '느헤미야 1:4' },
    },
    {
      place: 'jerusalem',
      title: '오십이 일',
      narration:
        '한 손으로 일하고 한 손에 병기를 잡았습니다. 성벽은 오십이 일 만에 끝나고, 백성은 새벽부터 정오까지 율법을 듣습니다.',
      ref: { book: 16, chapter: 6, verse: 15, label: '느헤미야 6:15' },
      bow: BACK,
    },
  ],
}

export const PASSION: AtlasJourney = {
  id: 'passion',
  group: 'gospel',
  title: '예루살렘의 마지막 한 주',
  short: '마지막 한 주',
  subtitle: '이 모든 일이 반경 3km 안에서',
  era: 'AD 30년경',
  scripture: '마태복음 21–28장 · 요한복음 12–20장',
  color: '#be123c',
  minSpan: 0.6,
  hook: '복음서 분량의 삼분의 일이 이 한 주에 쓰였습니다. 걸어서 한 시간이면 닿는 좁은 땅입니다.',
  stops: [
    {
      place: 'bethany',
      title: '장례를 미리 준비한 향유',
      narration:
        '유월절 엿새 전. 마리아가 지극히 비싼 향유를 예수님의 발에 붓고, 집 안에 향기가 가득합니다.',
      ref: { book: 43, chapter: 12, verse: 3, label: '요한복음 12:3' },
    },
    {
      place: 'bethphage',
      title: '나귀를 타신 왕',
      narration:
        '군마가 아니라 나귀 새끼를 타십니다. 무리가 겉옷과 나뭇가지를 길에 펴고 "호산나"를 외칩니다.',
      ref: { book: 40, chapter: 21, verse: 7, label: '마태복음 21:7' },
    },
    {
      place: 'temple',
      title: '내 집은 기도하는 집',
      narration:
        '성전 뜰의 상을 엎으시고, 그 뜰에서 날마다 가르치십니다. 지도자들은 죽일 방도를 찾기 시작합니다.',
      ref: { book: 40, chapter: 21, verse: 13, label: '마태복음 21:13' },
    },
    {
      place: 'upper-room',
      title: '마지막 유월절 식사',
      narration:
        '제자들의 발을 씻기시고, 떡과 잔을 나누십니다. "이 잔은 내 피로 세우는 새 언약이니."',
      ref: { book: 42, chapter: 22, verse: 20, label: '누가복음 22:20' },
    },
    {
      place: 'gethsemane',
      title: '아버지의 원대로',
      narration:
        '땀이 핏방울같이 되도록 기도하십니다. 제자들은 잠들었고, 횃불을 든 무리가 다가옵니다.',
      ref: { book: 42, chapter: 22, verse: 42, label: '누가복음 22:42' },
    },
    {
      place: 'caiaphas-house',
      title: '한밤의 심문, 뜰의 부인',
      narration:
        '안에서는 공회가 사형을 정하고, 뜰에서는 베드로가 세 번 부인합니다. 닭이 웁니다.',
      ref: { book: 42, chapter: 22, verse: 61, label: '누가복음 22:61' },
    },
    {
      place: 'praetorium',
      title: '죄를 찾지 못하고도',
      narration:
        '빌라도는 죄를 찾지 못했다고 세 번 말합니다. 그러고도 무리의 소리에 밀려 십자가에 내줍니다.',
      ref: { book: 43, chapter: 19, verse: 16, label: '요한복음 19:16' },
    },
    {
      place: 'golgotha',
      title: '다 이루었다',
      narration:
        '제삼시에 못 박히시고, 제육시부터 온 땅에 어둠이 덮입니다. 제구시에 "다 이루었다" 하시고 숨지십니다.',
      ref: { book: 43, chapter: 19, verse: 30, label: '요한복음 19:30' },
    },
    {
      place: 'empty-tomb',
      title: '여기 계시지 않고',
      narration:
        '안식 후 첫날 새벽, 무덤을 막았던 돌이 굴려져 있습니다. "어찌하여 살아 있는 자를 죽은 자 가운데서 찾느냐."',
      ref: { book: 42, chapter: 24, verse: 5, label: '누가복음 24:5' },
    },
  ],
}

export const DAMASCUS_ROAD: AtlasJourney = {
  id: 'damascus-road',
  group: 'acts',
  title: '다메섹으로 가는 길',
  short: '다메섹',
  subtitle: '잡으러 가던 길에서 붙잡히다',
  era: 'AD 33–46년경',
  scripture: '사도행전 9–11장',
  color: '#57534e',
  hook: '교회를 없애려고 떠난 길이었습니다. 그 길 위에서 사울의 인생이 통째로 돌아섭니다.',
  stops: [
    {
      place: 'jerusalem',
      title: '살기가 등등하여',
      narration:
        '사울이 대제사장에게 공문을 청합니다. 다메섹의 믿는 사람을 남녀 없이 결박해 끌어오려는 것이었습니다.',
      ref: { book: 44, chapter: 9, verse: 1, label: '사도행전 9:1' },
    },
    {
      place: 'damascus',
      title: '빛에 엎드러지다',
      narration:
        '"나는 네가 박해하는 예수라." 사흘을 보지 못하다가, 아나니아의 손에 눈을 뜨고 세례를 받습니다.',
      ref: { book: 44, chapter: 9, verse: 5, label: '사도행전 9:5' },
    },
    {
      place: 'jerusalem',
      title: '아무도 믿어 주지 않을 때',
      narration:
        '돌아왔지만 제자들은 그를 두려워합니다. 바나바만이 그를 데리고 사도들에게 가서 대신 말해 줍니다.',
      ref: { book: 44, chapter: 9, verse: 27, label: '사도행전 9:27' },
      bow: BACK,
    },
    {
      place: 'caesarea',
      title: '다시 쫓기는 몸',
      narration:
        '이번에는 그를 죽이려는 사람들이 생깁니다. 형제들이 그를 항구로 데리고 내려갑니다.',
      ref: { book: 44, chapter: 9, verse: 30, label: '사도행전 9:30' },
    },
    {
      place: 'tarsus',
      title: '아무도 몰랐던 세월',
      narration:
        '고향으로 보내진 뒤, 사도행전은 십 년 가까이 그에 대해 침묵합니다.',
      ref: { book: 44, chapter: 11, verse: 25, label: '사도행전 11:25' },
      sea: true,
    },
    {
      place: 'antioch-syria',
      title: '비로소 그리스도인',
      narration:
        '바나바가 다소까지 찾아와 그를 데려옵니다. 둘이 일 년을 가르친 이 교회에서 "그리스도인"이라는 이름이 생깁니다.',
      ref: { book: 44, chapter: 11, verse: 26, label: '사도행전 11:26' },
    },
  ],
}

export const SEVEN_CHURCHES: AtlasJourney = {
  id: 'seven-churches',
  group: 'letters',
  title: '일곱 교회로 가는 편지',
  short: '일곱 교회',
  subtitle: '유배지에서 띄운 일곱 통',
  era: 'AD 95년경',
  scripture: '요한계시록 1–3장',
  color: '#4f46e5',
  hook: '편지를 든 사람이 걸었을 길 그대로, 성경은 일곱 교회를 차례로 부릅니다.',
  stops: [
    {
      place: 'patmos',
      title: '유배지에서 들은 음성',
      narration:
        '늙은 사도 요한이 갇힌 섬. 주의 날에 나팔 소리 같은 큰 음성을 듣습니다. "써서 일곱 교회에 보내라."',
      ref: { book: 66, chapter: 1, verse: 9, label: '요한계시록 1:9' },
    },
    {
      place: 'ephesus',
      title: '처음 사랑을 버렸느니라',
      narration:
        '수고도 인내도 분별도 있었습니다. 그런데 한 가지, 처음 사랑을 버렸다고 하십니다.',
      ref: { book: 66, chapter: 2, verse: 4, label: '요한계시록 2:4' },
      sea: true,
    },
    {
      place: 'smyrna',
      title: '죽도록 충성하라',
      narration:
        '가난하지만 실상은 부요한 교회. 다가올 환난을 숨기지 않으시고, 생명의 관을 약속하십니다.',
      ref: { book: 66, chapter: 2, verse: 10, label: '요한계시록 2:10' },
    },
    {
      place: 'pergamum',
      title: '사탄의 권좌가 있는 곳',
      narration:
        '황제 숭배의 한복판에서 이름을 굳게 잡았습니다. 그러나 안으로 스며든 타협을 책망하십니다.',
      ref: { book: 66, chapter: 2, verse: 13, label: '요한계시록 2:13' },
    },
    {
      place: 'thyatira',
      title: '나중이 처음보다',
      narration:
        '사랑과 섬김이 갈수록 자란 교회. 다만 거짓 선지자를 그대로 둔 것을 지적하십니다.',
      ref: { book: 66, chapter: 2, verse: 19, label: '요한계시록 2:19' },
    },
    {
      place: 'sardis',
      title: '살았다 하나 죽은',
      narration:
        '평판은 살아 있었지만 실상은 달랐습니다. "일깨어 그 남은 바 죽게 된 것을 굳건하게 하라."',
      ref: { book: 66, chapter: 3, verse: 1, label: '요한계시록 3:1' },
    },
    {
      place: 'philadelphia',
      title: '닫을 수 없는 문',
      narration:
        '작은 능력으로 말씀을 지킨 교회. 책망 없이, 열린 문과 지키시겠다는 약속만 받습니다.',
      ref: { book: 66, chapter: 3, verse: 8, label: '요한계시록 3:8' },
    },
    {
      place: 'laodicea',
      title: '문 밖에 서서',
      narration:
        '부족한 것이 없다던 교회에 칭찬은 한 줄도 없습니다. 그래도 주님은 문 밖에서 두드리고 계십니다.',
      ref: { book: 66, chapter: 3, verse: 20, label: '요한계시록 3:20' },
    },
  ],
}

export const MORE_JOURNEYS: AtlasJourney[] = [
  JOSEPH,
  JOSHUA,
  EXILE,
  PASSION,
  DAMASCUS_ROAD,
  SEVEN_CHURCHES,
]
