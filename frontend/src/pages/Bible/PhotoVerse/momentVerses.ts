// 지금 어울리는 말씀 — 사진을 들여다보지 않고, 오늘의 날씨·절기·시간대로 말씀을 권한다.
// "첫눈 오는 날 사진을 올리면 눈에 대한 말씀이 먼저 올라와 있다"가 목표다.
// 규칙 기반(AI 아님) — 사진은 여전히 기기 밖으로 나가지 않는다.
//
// 본문은 개역개정 그대로(운영 성경 본문에서 떠 온 값). 고칠 때도 성경 화면의 본문과 대조할 것.
// 날씨는 "정보가 아니라 돌봄" — 기온·예보를 적지 않고, 말씀을 권하는 계기로만 쓴다.

import type { WeatherCondition } from '../../../hooks/useWeather'
import { computeAdventStart, computeEaster } from '../../../utils/churchCalendar'
import type { PickedVerse } from './recommendedVerses'

type GroupId =
  | 'snow' | 'rain' | 'thunder' | 'cloudy' | 'clearDay' | 'clearNight'
  | 'advent' | 'christmas' | 'yearEnd' | 'newYear' | 'holyWeek' | 'easter' | 'thanksgiving'
  | 'dawn' | 'morning' | 'evening' | 'night'
  | 'spring' | 'summer' | 'autumn' | 'winter'

const VERSES: Record<GroupId, PickedVerse[]> = {
  snow: [
    { refLabel: '이사야 1:18', text: '여호와께서 말씀하시되 오라 우리가 서로 변론하자 너희의 죄가 주홍 같을지라도 눈과 같이 희어질 것이요 진홍 같이 붉을지라도 양털 같이 희게 되리라' },
    { refLabel: '시편 51:7', text: '우슬초로 나를 정결하게 하소서 내가 정하리이다 나의 죄를 씻어 주소서 내가 눈보다 희리이다' },
    { refLabel: '이사야 55:10-11', text: '이는 비와 눈이 하늘로부터 내려서 그리로 되돌아가지 아니하고 땅을 적셔서 소출이 나게 하며 싹이 나게 하여 파종하는 자에게는 종자를 주며 먹는 자에게는 양식을 줌과 같이 내 입에서 나가는 말도 이와 같이 헛되이 내게로 되돌아오지 아니하고 나의 기뻐하는 뜻을 이루며 내가 보낸 일에 형통함이니라' },
    { refLabel: '시편 147:16', text: '눈을 양털 같이 내리시며 서리를 재 같이 흩으시며' },
  ],
  rain: [
    { refLabel: '신명기 32:2', text: '내 교훈은 비처럼 내리고 내 말은 이슬처럼 맺히나니 연한 풀 위의 가는 비 같고 채소 위의 단비 같도다' },
    { refLabel: '호세아 6:3', text: '그러므로 우리가 여호와를 알자 힘써 여호와를 알자 그의 나타나심은 새벽 빛 같이 어김없나니 비와 같이, 땅을 적시는 늦은 비와 같이 우리에게 임하시리라 하니라' },
    { refLabel: '시편 72:6', text: '그는 벤 풀 위에 내리는 비 같이, 땅을 적시는 소낙비 같이 내리리니' },
    { refLabel: '에스겔 34:26', text: '내가 그들에게 복을 내리고 내 산 사방에 복을 내리며 때를 따라 소낙비를 내리되 복된 소낙비를 내리리라' },
  ],
  thunder: [
    { refLabel: '시편 46:1-3', text: '하나님은 우리의 피난처시요 힘이시니 환난 중에 만날 큰 도움이시라 그러므로 땅이 변하든지 산이 흔들려 바다 가운데에 빠지든지 바닷물이 솟아나고 뛰놀든지 그것이 넘침으로 산이 흔들릴지라도 우리는 두려워하지 아니하리로다 (셀라)' },
    { refLabel: '나훔 1:7', text: '여호와는 선하시며 환난 날에 산성이시라 그는 자기에게 피하는 자들을 아시느니라' },
    { refLabel: '시편 29:3-4', text: '여호와의 소리가 물 위에 있도다 영광의 하나님이 우렛소리를 내시니 여호와는 많은 물 위에 계시도다 여호와의 소리가 힘 있음이여 여호와의 소리가 위엄차도다' },
  ],
  cloudy: [
    { refLabel: '고린도후서 5:7', text: '이는 우리가 믿음으로 행하고 보는 것으로 행하지 아니함이로라' },
    { refLabel: '시편 36:5', text: '여호와여 주의 인자하심이 하늘에 있고 주의 진실하심이 공중에 사무쳤으며' },
    { refLabel: '시편 147:8', text: '그가 구름으로 하늘을 덮으시며 땅을 위하여 비를 준비하시며 산에 풀이 자라게 하시며' },
  ],
  clearDay: [
    { refLabel: '시편 19:1', text: '하늘이 하나님의 영광을 선포하고 궁창이 그의 손으로 하신 일을 나타내는도다' },
    { refLabel: '시편 118:24', text: '이 날은 여호와께서 정하신 것이라 이 날에 우리가 즐거워하고 기뻐하리로다' },
    { refLabel: '말라기 4:2', text: '내 이름을 경외하는 너희에게는 공의로운 해가 떠올라서 치료하는 광선을 비추리니 너희가 나가서 외양간에서 나온 송아지 같이 뛰리라' },
    { refLabel: '시편 113:3', text: '해 돋는 데에서부터 해 지는 데에까지 여호와의 이름이 찬양을 받으시리로다' },
  ],
  clearNight: [
    { refLabel: '시편 8:3-4', text: '주의 손가락으로 만드신 주의 하늘과 주께서 베풀어 두신 달과 별들을 내가 보오니 사람이 무엇이기에 주께서 그를 생각하시며 인자가 무엇이기에 주께서 그를 돌보시나이까' },
    { refLabel: '시편 147:4', text: '그가 별들의 수효를 세시고 그것들을 다 이름대로 부르시는도다' },
    { refLabel: '창세기 15:5', text: '그를 이끌고 밖으로 나가 이르시되 하늘을 우러러 뭇별을 셀 수 있나 보라 또 그에게 이르시되 네 자손이 이와 같으리라' },
  ],
  advent: [
    { refLabel: '이사야 9:6', text: '이는 한 아기가 우리에게 났고 한 아들을 우리에게 주신 바 되었는데 그의 어깨에는 정사를 메었고 그의 이름은 기묘자라, 모사라, 전능하신 하나님이라, 영존하시는 아버지라, 평강의 왕이라 할 것임이라' },
    { refLabel: '미가 5:2', text: '베들레헴 에브라다야 너는 유다 족속 중에 작을지라도 이스라엘을 다스릴 자가 네게서 내게로 나올 것이라 그의 근본은 상고에, 영원에 있느니라' },
    { refLabel: '이사야 7:14', text: '그러므로 주께서 친히 징조를 너희에게 주실 것이라 보라 처녀가 잉태하여 아들을 낳을 것이요 그의 이름을 임마누엘이라 하리라 하나님이 우리와 같이 계심이라' },
    { refLabel: '누가복음 1:78-79', text: '이는 우리 하나님의 긍휼로 인함이라 이로써 돋는 해가 위로부터 우리에게 임하여 어둠과 죽음의 그늘에 앉은 자에게 비치고 우리 발을 평강의 길로 인도하시리로다 하니라' },
  ],
  christmas: [
    { refLabel: '누가복음 2:10-11', text: '천사가 이르되 무서워하지 말라 보라 내가 온 백성에게 미칠 큰 기쁨의 좋은 소식을 너희에게 전하노라 오늘 다윗의 동네에 너희를 위하여 구주가 나셨으니 곧 그리스도 주시니라' },
    { refLabel: '누가복음 2:14', text: '지극히 높은 곳에서는 하나님께 영광이요 땅에서는 하나님이 기뻐하신 사람들 중에 평화로다 하니라' },
    { refLabel: '요한복음 1:14', text: '말씀이 육신이 되어 우리 가운데 거하시매 우리가 그의 영광을 보니 아버지의 독생자의 영광이요 은혜와 진리가 충만하더라' },
    { refLabel: '마태복음 1:23', text: '보라 처녀가 잉태하여 아들을 낳을 것이요 그의 이름은 임마누엘이라 하리라 하셨으니 이를 번역한즉 하나님이 우리와 함께 계시다 함이라' },
  ],
  yearEnd: [
    { refLabel: '시편 65:11', text: '주의 은택으로 한 해를 관 씌우시니 주의 길에는 기름 방울이 떨어지며' },
    { refLabel: '시편 90:12', text: '우리에게 우리 날 계수함을 가르치사 지혜로운 마음을 얻게 하소서' },
    { refLabel: '예레미야애가 3:22-23', text: '여호와의 인자와 긍휼이 무궁하시므로 우리가 진멸되지 아니함이니이다 이것들이 아침마다 새로우니 주의 성실하심이 크시도소이다' },
    { refLabel: '시편 103:2', text: '내 영혼아 여호와를 송축하며 그의 모든 은택을 잊지 말지어다' },
  ],
  newYear: [
    { refLabel: '이사야 43:18-19', text: '너희는 이전 일을 기억하지 말며 옛날 일을 생각하지 말라 보라 내가 새 일을 행하리니 이제 나타낼 것이라 너희가 그것을 알지 못하겠느냐 반드시 내가 광야에 길을 사막에 강을 내리니' },
    { refLabel: '고린도후서 5:17', text: '그런즉 누구든지 그리스도 안에 있으면 새로운 피조물이라 이전 것은 지나갔으니 보라 새 것이 되었도다' },
    { refLabel: '시편 37:5', text: '네 길을 여호와께 맡기라 그를 의지하면 그가 이루시고' },
    { refLabel: '잠언 16:3', text: '너의 행사를 여호와께 맡기라 그리하면 네가 경영하는 것이 이루어지리라' },
  ],
  holyWeek: [
    { refLabel: '이사야 53:5', text: '그가 찔림은 우리의 허물 때문이요 그가 상함은 우리의 죄악 때문이라 그가 징계를 받으므로 우리는 평화를 누리고 그가 채찍에 맞으므로 우리는 나음을 받았도다' },
    { refLabel: '로마서 5:8', text: '우리가 아직 죄인 되었을 때에 그리스도께서 우리를 위하여 죽으심으로 하나님께서 우리에 대한 자기의 사랑을 확증하셨느니라' },
    { refLabel: '요한복음 15:13', text: '사람이 친구를 위하여 자기 목숨을 버리면 이보다 더 큰 사랑이 없나니' },
  ],
  easter: [
    { refLabel: '마태복음 28:6', text: '그가 여기 계시지 않고 그가 말씀 하시던 대로 살아나셨느니라 와서 그가 누우셨던 곳을 보라' },
    { refLabel: '요한복음 11:25-26', text: '예수께서 이르시되 나는 부활이요 생명이니 나를 믿는 자는 죽어도 살겠고 무릇 살아서 나를 믿는 자는 영원히 죽지 아니하리니 이것을 네가 믿느냐' },
    { refLabel: '고린도전서 15:20', text: '그러나 이제 그리스도께서 죽은 자 가운데서 다시 살아나사 잠자는 자들의 첫 열매가 되셨도다' },
    { refLabel: '베드로전서 1:3', text: '우리 주 예수 그리스도의 아버지 하나님을 찬송하리로다 그의 많으신 긍휼대로 예수 그리스도를 죽은 자 가운데서 부활하게 하심으로 말미암아 우리를 거듭나게 하사 산 소망이 있게 하시며' },
  ],
  thanksgiving: [
    { refLabel: '시편 136:1', text: '여호와께 감사하라 그는 선하시며 그 인자하심이 영원함이로다' },
    { refLabel: '시편 100:4', text: '감사함으로 그의 문에 들어가며 찬송함으로 그의 궁정에 들어가서 그에게 감사하며 그의 이름을 송축할지어다' },
    { refLabel: '데살로니가전서 5:18', text: '범사에 감사하라 이것이 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라' },
  ],
  dawn: [
    { refLabel: '시편 5:3', text: '여호와여 아침에 주께서 나의 소리를 들으시리니 아침에 내가 주께 기도하고 바라리이다' },
    { refLabel: '시편 57:8', text: '내 영광아 깰지어다 비파야, 수금아, 깰지어다 내가 새벽을 깨우리로다' },
    { refLabel: '마가복음 1:35', text: '새벽 아직도 밝기 전에 예수께서 일어나 나가 한적한 곳으로 가사 거기서 기도하시더니' },
    { refLabel: '시편 130:6', text: '파수꾼이 아침을 기다림보다 내 영혼이 주를 더 기다리나니 참으로 파수꾼이 아침을 기다림보다 더하도다' },
  ],
  morning: [
    { refLabel: '예레미야애가 3:22-23', text: '여호와의 인자와 긍휼이 무궁하시므로 우리가 진멸되지 아니함이니이다 이것들이 아침마다 새로우니 주의 성실하심이 크시도소이다' },
    { refLabel: '시편 90:14', text: '아침에 주의 인자하심이 우리를 만족하게 하사 우리를 일생 동안 즐겁고 기쁘게 하소서' },
    { refLabel: '시편 143:8', text: '아침에 나로 하여금 주의 인자한 말씀을 듣게 하소서 내가 주를 의뢰함이니이다 내가 다닐 길을 알게 하소서 내가 내 영혼을 주께 드림이니이다' },
  ],
  evening: [
    { refLabel: '누가복음 24:29', text: '그들이 강권하여 이르되 우리와 함께 유하사이다 때가 저물어가고 날이 이미 기울었나이다 하니 이에 그들과 함께 유하러 들어가시니라' },
    { refLabel: '시편 141:2', text: '나의 기도가 주의 앞에 분향함과 같이 되며 나의 손 드는 것이 저녁 제사 같이 되게 하소서' },
    { refLabel: '시편 65:8', text: '땅 끝에 사는 자가 주의 징조를 두려워하나이다 주께서 아침 되는 것과 저녁 되는 것을 즐거워하게 하시며' },
  ],
  night: [
    { refLabel: '시편 4:8', text: '내가 평안히 눕고 자기도 하리니 나를 안전히 살게 하시는 이는 오직 여호와이시니이다' },
    { refLabel: '시편 121:3-4', text: '여호와께서 너를 실족하지 아니하게 하시며 너를 지키시는 이가 졸지 아니하시리로다 이스라엘을 지키시는 이는 졸지도 아니하시고 주무시지도 아니하시리로다' },
    { refLabel: '시편 42:8', text: '낮에는 여호와께서 그의 인자하심을 베푸시고 밤에는 그의 찬송이 내게 있어 생명의 하나님께 기도하리로다' },
    { refLabel: '시편 63:6', text: '내가 나의 침상에서 주를 기억하며 새벽에 주의 말씀을 작은 소리로 읊조릴 때에 하오리니' },
  ],
  spring: [
    { refLabel: '아가 2:11-12', text: '겨울도 지나고 비도 그쳤고 지면에는 꽃이 피고 새가 노래할 때가 이르렀는데 비둘기의 소리가 우리 땅에 들리는구나' },
    { refLabel: '이사야 35:1', text: '광야와 메마른 땅이 기뻐하며 사막이 백합화 같이 피어 즐거워하며' },
  ],
  summer: [
    { refLabel: '시편 1:3', text: '그는 시냇가에 심은 나무가 철을 따라 열매를 맺으며 그 잎사귀가 마르지 아니함 같으니 그가 하는 모든 일이 다 형통하리로다' },
    { refLabel: '예레미야 17:8', text: '그는 물 가에 심어진 나무가 그 뿌리를 강변에 뻗치고 더위가 올지라도 두려워하지 아니하며 그 잎이 청청하며 가무는 해에도 걱정이 없고 결실이 그치지 아니함 같으리라' },
    { refLabel: '시편 121:5-6', text: '여호와는 너를 지키시는 이시라 여호와께서 네 오른쪽에서 네 그늘이 되시나니 낮의 해가 너를 상하게 하지 아니하며 밤의 달도 너를 해치지 아니하리로다' },
  ],
  autumn: [
    { refLabel: '갈라디아서 6:9', text: '우리가 선을 행하되 낙심하지 말지니 포기하지 아니하면 때가 이르매 거두리라' },
    { refLabel: '시편 126:5-6', text: '눈물을 흘리며 씨를 뿌리는 자는 기쁨으로 거두리로다 울며 씨를 뿌리러 나가는 자는 반드시 기쁨으로 그 곡식 단을 가지고 돌아오리로다' },
    { refLabel: '시편 67:6', text: '땅이 그의 소산을 내어 주었으니 하나님 곧 우리 하나님이 우리에게 복을 주시리로다' },
  ],
  winter: [
    { refLabel: '창세기 8:22', text: '땅이 있을 동안에는 심음과 거둠과 추위와 더위와 여름과 겨울과 낮과 밤이 쉬지 아니하리라' },
    { refLabel: '시편 74:17', text: '주께서 땅의 경계를 정하시며 주께서 여름과 겨울을 만드셨나이다' },
    { refLabel: '이사야 40:8', text: '풀은 마르고 꽃은 시드나 우리 하나님의 말씀은 영원히 서리라 하라' },
  ],
}

export type MomentSky = 'snow' | 'rain' | 'thunder' | 'fog' | 'cloudy' | 'clear'
export type MomentFeast = 'advent' | 'christmas' | 'yearEnd' | 'newYear' | 'holyWeek' | 'easter' | 'thanksgiving'
export type MomentNature = 'spring' | 'summer' | 'autumn' | 'winter'
export type MomentHour = 'dawn' | 'morning' | 'day' | 'evening' | 'night'

export interface Moment {
  /** 가장 앞선 계기(눈·대림절·저녁…) — 쓰임새 구분용 */
  id: GroupId
  /** "눈 내리는 대림절 저녁" */
  labelKo: string
  /** "snowy Advent evening" */
  labelEn: string
  sky: MomentSky | null
  hour: MomentHour
  /** 계기가 앞선 순서대로 이어 붙인 말씀 — '다른 말씀'이 이 줄을 돈다 */
  verses: PickedVerse[]
  /** 오늘 먼저 권할 순번 — 가장 앞선 계기 안에서 날마다 돌아간다 */
  start: number
}

const DAY_MS = 86_400_000
/** 그 날짜(기기 시각)의 날 번호 — 날짜끼리 며칠 차이인지 잴 때 쓴다 */
const dayNo = (d: Date): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS)

const skyOf = (c: WeatherCondition | null): MomentSky | null => {
  if (!c) return null
  if (c === 'drizzle') return 'rain'
  return c
}

/** 추수감사주일 — 11월 셋째 주일 */
const thanksgivingSunday = (year: number): Date => {
  const first = new Date(year, 10, 1)
  return new Date(year, 10, 1 + ((7 - first.getDay()) % 7) + 14)
}

export const feastOf = (now: Date): MomentFeast | null => {
  const m = now.getMonth() + 1
  const d = now.getDate()
  const today = dayNo(now)
  if (m === 12 && (d === 24 || d === 25)) return 'christmas'
  if (m === 12 && d >= 26) return 'yearEnd'
  if (m === 1 && d <= 7) return 'newYear'
  const easter = dayNo(computeEaster(now.getFullYear()))
  if (today >= easter - 7 && today < easter) return 'holyWeek'
  if (today >= easter && today <= easter + 6) return 'easter'
  const thanks = dayNo(thanksgivingSunday(now.getFullYear()))
  if (today >= thanks - 6 && today <= thanks) return 'thanksgiving'
  if (m >= 11 && today >= dayNo(computeAdventStart(now.getFullYear()))) return 'advent'
  return null
}

const natureOf = (now: Date): MomentNature => {
  const m = now.getMonth() + 1
  if (m >= 3 && m <= 5) return 'spring'
  if (m >= 6 && m <= 8) return 'summer'
  if (m >= 9 && m <= 11) return 'autumn'
  return 'winter'
}

const hourOf = (now: Date): MomentHour => {
  const h = now.getHours()
  if (h >= 4 && h < 7) return 'dawn'
  if (h >= 7 && h < 11) return 'morning'
  if (h >= 11 && h < 17) return 'day'
  if (h >= 17 && h < 21) return 'evening'
  return 'night'
}

const SKY_KO: Record<MomentSky, string> = { snow: '눈 내리는', rain: '비 오는', thunder: '천둥 치는', fog: '안개 낀', cloudy: '흐린', clear: '맑은' }
const SKY_EN: Record<MomentSky, string> = { snow: 'snowy', rain: 'rainy', thunder: 'stormy', fog: 'foggy', cloudy: 'cloudy', clear: 'clear' }
const FEAST_KO: Record<MomentFeast, string> = { advent: '대림절', christmas: '성탄절', yearEnd: '연말', newYear: '새해', holyWeek: '고난주간', easter: '부활절', thanksgiving: '추수감사절' }
const FEAST_EN: Record<MomentFeast, string> = { advent: 'Advent', christmas: 'Christmas', yearEnd: 'year-end', newYear: 'New Year', holyWeek: 'Holy Week', easter: 'Easter', thanksgiving: 'Thanksgiving' }
const NATURE_KO: Record<MomentNature, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }
const NATURE_EN: Record<MomentNature, string> = { spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter' }
const HOUR_KO: Record<MomentHour, string> = { dawn: '새벽', morning: '아침', day: '낮', evening: '저녁', night: '밤' }
const HOUR_EN: Record<MomentHour, string> = { dawn: 'dawn', morning: 'morning', day: 'day', evening: 'evening', night: 'night' }

/** 눈·비·천둥보다도 앞서는 날 — 이날은 날씨보다 그날의 말씀이 먼저다 */
const STRONG_FEASTS: MomentFeast[] = ['christmas', 'holyWeek', 'easter']

/**
 * 지금 이 순간의 계기와 말씀.
 * 앞서는 순서: (성탄·고난주간·부활절) → 눈·비·천둥 → 그 밖의 절기 → 시간대(맑은 하늘이면 해·별) → 흐림 → 계절.
 * 날씨를 못 받았으면(condition null) 절기·시간대·계절만으로 고른다.
 */
export const pickMoment = (now: Date, condition: WeatherCondition | null): Moment => {
  const sky = skyOf(condition)
  const feast = feastOf(now)
  const nature = natureOf(now)
  const hour = hourOf(now)

  const order: GroupId[] = []
  const strong = feast !== null && STRONG_FEASTS.includes(feast)
  if (feast && strong) order.push(feast)
  if (sky === 'snow' || sky === 'rain' || sky === 'thunder') order.push(sky)
  if (feast && !strong) order.push(feast)
  if (hour === 'dawn' || hour === 'morning' || hour === 'evening') order.push(hour)
  if (hour === 'day' && sky === 'clear') order.push('clearDay')
  if (hour === 'night') {
    if (sky === 'clear') order.push('clearNight')
    order.push('night')
  }
  if (sky === 'cloudy' || sky === 'fog') order.push('cloudy')
  order.push(nature)

  const seen = new Set<string>()
  const verses: PickedVerse[] = []
  for (const id of order) {
    for (const v of VERSES[id]) {
      if (seen.has(v.refLabel)) continue
      seen.add(v.refLabel)
      verses.push(v)
    }
  }

  const season = feast ? FEAST_KO[feast] : NATURE_KO[nature]
  const seasonEn = feast ? FEAST_EN[feast] : NATURE_EN[nature]
  return {
    id: order[0],
    labelKo: [sky ? SKY_KO[sky] : '', season, HOUR_KO[hour]].filter(Boolean).join(' '),
    labelEn: [sky ? SKY_EN[sky] : '', seasonEn, HOUR_EN[hour]].filter(Boolean).join(' '),
    sky,
    hour,
    verses,
    start: dayNo(now) % VERSES[order[0]].length,
  }
}

/** 모든 묶음 — 본문 점검·테스트용 */
export const MOMENT_GROUPS: Readonly<Record<string, readonly PickedVerse[]>> = VERSES
