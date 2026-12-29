// 베타 문구표 — 소스에 적힌 "참빛교회"·"참비"·"우리 교회" 를 베타 이름으로 바꾼다.
//
// 소스 문구는 고치지 않는다. vite 플러그인(vite.config.ts 의 beta-wording)이 베타 빌드·dev 서버에서만
// 코드를 읽는 순간 이 표를 입힌다 → 교회 모드로 돌리면 원래 문구가 그대로 나온다.
// 그래서 ★화면의 글자가 소스에서 안 찾아지면 이 표를 볼 것.

import { BETA, IS_BETA } from './site.mjs'

const hasFinal = (word) => (word.charCodeAt(word.length - 1) - 0xac00) % 28 !== 0

// 받침 없는 이름(참빛교회) → 받침이 다를 수 있는 이름으로 바뀔 때 조사를 맞춘다
const JOSA = { 는: '은', 가: '이', 를: '을', 와: '과', 예요: '이에요', 여: '이여' }
const withJosa = (name, josa) => (josa ? name + (hasFinal(name) ? JOSA[josa] : josa) : name)
const JOSA_TAIL = '(예요|는|가|를|와|여)?(?![가-힣])'

const named = (pattern, name) => [
  // 조사가 붙은 꼴 먼저, 그다음 나머지("참빛교회에서"·"참빛교회의")
  [new RegExp(pattern + JOSA_TAIL, 'g'), (_m, josa) => withJosa(name, josa)],
  [new RegExp(pattern, 'g'), () => name],
]

/** 이름 — 모든 소스에 입힌다. 성경 본문의 "참빛이 비치니"·"참빛이신 예수님" 은 건드리지 않는다 */
const BRAND_RULES = [
  [/우리 교회가 함께 쓰는/g, '다 함께 쓰는'],
  [/예배로 함께하는 주일이에요/g, '한 주를 새로 여는 주일이에요'],
  [/참빛 성도 누구나/g, '누구나'],
  [/로그인한 참빛 성도들에게/g, '로그인한 사람들에게'],
  [/참빛 성도예요/g, '친구들이에요'],
  [/'참빛 성도'로/g, "'익명'으로"],
  [/참빛 성도/g, '익명'],
  [/참빛과 함께한 첫날/g, '함께한 첫날'],
  [/참빛교회에서 같은 거리면/g, '서울에서 같은 거리면'],
  ...named('(?:부천\\s*)?참빛교회', BETA.name),
  [/참빛(?!이신|이 |을 |은 |교회)/g, BETA.name],
  ...named('참비(?=예요|는|가|를|와|에게|한테|의|도|야|[^가-힣]|$)', BETA.bot),
  [/Anyone at Chambit can/g, 'Anyone can'],
  [/Everyone at Chambit can/g, 'Everyone can'],
  [/\bChambit Church\b/g, BETA.nameEn],
  [/\bCHAMBIT(?: CHURCH)?\b/g, BETA.nameEn.toUpperCase()],
  [/\bChambit\b/g, BETA.nameEn],
  [/\bChambi\b/g, BETA.botEn],
]

/** 교회 공동체 말투 — 화면·사전에만 입힌다(성경 이야기 원고의 '교회'·'성도' 는 성경의 말이다) */
const SOFT_RULES = [
  // 한 자리에만 나오는 문장
  [/This week our church/g, 'This week we'],
  [/So far our church/g, 'So far we'],
  [/교회 사무실이나 관리자에게 말씀해 주시면/g, `${BETA.contact}으로 메일 주시면`],
  [/Let the church office or an administrator know and/g, `Email ${BETA.contact} and`],
  [/교회 안에서 이렇게 불러드릴게요/g, '이곳에서 이렇게 불러드릴게요'],
  [/지금까지 우리 교회는/g, '지금까지 우리는'],
  [/homeRailPlaceholderNews: '교회 소식'/g, "homeRailPlaceholderNews: '새 소식'"],
  [/\(예: 주차, 주보, 설교\)'/g, "(예: 라디오, 필사, 지도)'"],
  [/메뉴 · 설교 · 성구/g, '메뉴 · 성구'],
  [/메뉴·설교·성구/g, '메뉴·성구'],
  [/예배 시간·주차·성구·위로의 말씀/g, '성구·낱말 뜻·위로의 말씀'],
  [/words: \['예배 시간', '주차'\]/g, "words: ['불안할 때', '바리새인']"],
  [/목사님께 여쭤보고 오는 중… 농담이에요, 혼자 찾을게요\./g, '책장 맨 끝까지 다녀오는 중이에요.'],
  [/말씀 알람 · 함께한 기도 · 새 주보/g, '말씀 알람 · 함께한 기도'],
  [/'구역예배', '셀 모임'/g, "'말씀 나눔', '온라인 모임'"],
  [/김집사님 댁 · 교회 소예배실/g, '동네 카페 · 우리 집'],
  [/'셀·구역'/g, "'소모임'"],
  [/예: 3구역 사랑셀/g, '예: 수요일 말씀모임'],
  [/우리 교회에 오신 것을 환영해요/g, '함께하게 된 것을 환영해요'],
  [/교회 카드 벽에/g, '함께 보는 카드 벽에'],
  [/예\) 김○○ 집사님, 생일 축하해요/g, '예) 민지야, 생일 축하해'],
  [/예\) 주보 화면에서 사진이/g, '예) 말씀 카드 화면에서 사진이'],
  [/예\) 수요예배 설교도 다시 들을 수 있으면/g, '예) 라디오에 시편 채널도 있으면'],
  [/교회에서 온 답장/g, '운영자의 답장'],
  [/우리 교회 앱에 가입한 성도만/g, '가입한 친구만'],
  [/우리 교회 기준으로/g, '서울 기준으로'],
  [/우리 교회가 나눈/g, '우리가 나눈'],
  [/이번 주 우리 교회는/g, '이번 주 우리는'],
  [/이번 주 우리 교회/g, '이번 주 함께한 기록'],
  [/교회와 성도 사이의/g, `${withJosa(BETA.name, '와')} 회원 사이의`],
  [/우리 교회 (?=<b>|\$\{)/g, '오늘 '],
  [/우리 교회 성도/g, '친구'],
  [/교회 성도들/g, '친구들'],
  [/오늘 교회에서 /g, '오늘 '],
  [/교회의 누군가와/g, '누군가와'],
  [/교회에 새로 오신/g, '새로 오신'],
  [/교회 전체가/g, '모두가'],
  [/교회 전체/g, '모두'],
  [/교회 공지는/g, '공지는'],
  [/교회 일정/g, '정해진 일정'],
  [/이웃과 교회를 위한/g, '이웃을 위한'],
  [/받는 분 · 우리 교회/g, '받는 분 · 함께하는 친구들'],
  [/성도님/g, '회원님'],
  [/성도/g, '친구'],
  [/교인/g, '회원'],
  [/'Whole church'/g, "'Everyone'"],
]

const apply = (rules, text) => rules.reduce((out, [from, to]) => out.replace(from, to), text)

/** 이름만 바꾼다 — 공유 카드(functions)처럼 완성된 글에 쓴다 */
export const betaBrandText = (text) => (IS_BETA ? apply(BRAND_RULES, text) : text)

/** 소스 파일 하나에 입힐 문구 — 안 바꿀 파일이면 null */
export const betaSource = (path, code) => {
  const file = path.split('?')[0].replace(/\\/g, '/')
  if (!/\/src\/.*\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) return null
  if (/\/src\/pages\/Bible\/data\//.test(file)) return null
  // 문구가 아니라 자료·규칙인 파일 — 약관은 legal.ts 가 스스로 베타 글을 만든다
  if (/\/(content\/legal\/legal|eventPlace|noticeHighlights)\.ts$/.test(file)) return null
  const soft =
    /\/src\/locales\//.test(file) ||
    (/\/src\/(pages|components)\//.test(file) &&
      !/\/(Admin|dev|Story|Genealogy|Messiah|Parables|data)\//.test(file) &&
      !/(localGlossary|picked|catalog|posters)\.ts$/.test(file))
  const next = apply(soft ? [...BRAND_RULES, ...SOFT_RULES] : BRAND_RULES, code)
  return next === code ? null : next
}
