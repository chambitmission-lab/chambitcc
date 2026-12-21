// 성경 라디오(/bible/radio) 편성표 — 채널 · 이야기 묶음 · 장.
// 소리와 본문은 기존 오디오북(/bible/tts)·본문(/bible/chapter)을 그대로 쓰고, 여긴 "무엇을 어떤 순서로 트는가"만 안다.
// 장을 더할 땐 운영 서버에 낭독이 미리 만들어져 있는지 먼저 본다(backend/scripts/ops/prewarm_bible_tts.py --books …).
// 2026-12-21 1차 편성 77장은 모두 캐시 확인.
import { computeAdventStart } from '../../../utils/churchCalendar'

/** 취향을 배우는 갈래 — 넘기면 줄이고, 끝까지 들으면 늘린다 */
export type RadioKind = 'story' | 'psalm' | 'gospel' | 'paul'
export type ChannelId = 'today' | 'advent' | 'jesus' | 'story' | 'psalm' | 'paul'

export interface RadioTrack {
  /** "<책 번호>_<장>" — 쓰임새 사건 이름에도 쓴다 */
  key: string
  book: number
  chapter: number
  title: string
  /** "창세기 37장" */
  ref: string
  seriesId: string
  kind: RadioKind
}

export interface RadioSeries {
  id: string
  name: string
  kind: RadioKind
  channel: Exclude<ChannelId, 'today'>
  tracks: RadioTrack[]
}

const BOOK_NAMES: Record<number, string> = {1: '창세기', 2: '출애굽기', 7: '사사기', 8: '룻기', 9: '사무엘상', 19: '시편', 27: '다니엘', 32: '요나', 40: '마태복음', 41: '마가복음', 42: '누가복음', 43: '요한복음', 44: '사도행전', 45: '로마서', 46: '고린도전서', 50: '빌립보서'}

const series = (
  id: string,
  name: string,
  kind: RadioKind,
  channel: RadioSeries['channel'],
  rows: [book: number, chapter: number, title: string][],
): RadioSeries => ({
  id,
  name,
  kind,
  channel,
  tracks: rows.map(([book, chapter, title]) => ({
    key: book + '_' + chapter,
    book,
    chapter,
    title,
    ref: BOOK_NAMES[book] + ' ' + chapter + (book === 19 ? '편' : '장'),
    seriesId: id,
    kind,
  })),
})

export const RADIO_SERIES: RadioSeries[] = [
  series('advent', '성탄 이야기', 'gospel', 'advent', [
    [42, 1, '약속된 아기'],
    [40, 1, '임마누엘'],
    [42, 2, '베들레헴의 밤'],
    [40, 2, '별을 따라온 박사들'],
    [43, 1, '말씀이 육신이 되어'],
  ]),
  series('jesus', '예수님의 생애', 'gospel', 'jesus', [
    [40, 3, '요단강의 세례'],
    [40, 4, '광야의 시험'],
    [43, 2, '가나의 혼인 잔치'],
    [40, 5, '산 위의 말씀 첫째'],
    [40, 6, '산 위의 말씀 둘째'],
    [40, 7, '산 위의 말씀 셋째'],
    [41, 4, '씨 뿌리는 비유와 잔잔해진 바다'],
    [40, 14, '오병이어와 물 위를 걸으심'],
    [42, 15, '잃은 양과 돌아온 아들'],
    [43, 11, '나사로야 나오라'],
    [42, 19, '삭개오와 예루살렘 입성'],
    [43, 13, '제자들의 발을 씻기심'],
    [40, 26, '마지막 만찬과 겟세마네'],
    [40, 27, '십자가'],
    [40, 28, '부활의 아침'],
    [43, 20, '빈 무덤과 도마'],
    [43, 21, '디베랴 바닷가의 아침'],
    [44, 1, '하늘로 오르심'],
  ]),
  series('joseph', '요셉 이야기', 'story', 'story', [
    [1, 37, '꿈꾸는 소년 요셉'],
    [1, 39, '보디발의 집과 감옥'],
    [1, 40, '감옥에서 풀어 준 꿈'],
    [1, 41, '바로의 꿈과 총리 요셉'],
    [1, 42, '형들이 애굽에 오다'],
    [1, 43, '베냐민과 함께 다시'],
    [1, 44, '은잔'],
    [1, 45, '내가 요셉이라'],
  ]),
  series('moses', '모세 이야기', 'story', 'story', [
    [2, 1, '애굽의 고된 날들'],
    [2, 2, '갈대 상자의 아기'],
    [2, 3, '불붙은 떨기나무'],
    [2, 12, '유월절 밤'],
    [2, 14, '홍해가 갈라지다'],
  ]),
  series('samson', '삼손 이야기', 'story', 'story', [
    [7, 13, '삼손의 출생'],
    [7, 14, '사자와 수수께끼'],
    [7, 15, '나귀 턱뼈'],
    [7, 16, '삼손의 마지막 기도'],
  ]),
  series('david', '다윗 이야기', 'story', 'story', [
    [9, 16, '기름 부음 받은 목동'],
    [9, 17, '다윗과 골리앗'],
  ]),
  series('daniel', '다니엘 이야기', 'story', 'story', [
    [27, 3, '풀무불 속의 세 친구'],
    [27, 6, '사자 굴의 다니엘'],
  ]),
  series('jonah', '요나 이야기', 'story', 'story', [
    [32, 1, '도망치는 선지자'],
    [32, 2, '물고기 배 속의 기도'],
    [32, 3, '니느웨의 회개'],
    [32, 4, '박넝쿨'],
  ]),
  series('ruth', '룻 이야기', 'story', 'story', [
    [8, 1, '어머니의 하나님이 나의 하나님'],
    [8, 2, '보아스의 밭'],
    [8, 3, '타작마당'],
    [8, 4, '다윗으로 이어지는 족보'],
  ]),
  series('psalms', '시편', 'psalm', 'psalm', [
    [19, 1, '복 있는 사람'],
    [19, 8, '주의 이름이 온 땅에'],
    [19, 19, '하늘이 하나님의 영광을'],
    [19, 23, '여호와는 나의 목자시니'],
    [19, 27, '여호와는 나의 빛'],
    [19, 34, '여호와의 선하심을 맛보아'],
    [19, 42, '사슴이 시냇물을 찾듯'],
    [19, 46, '우리의 피난처'],
    [19, 51, '정한 마음을'],
    [19, 84, '주의 장막이 어찌 그리'],
    [19, 91, '지존자의 은밀한 곳'],
    [19, 100, '감사함으로 그 문에'],
    [19, 103, '내 영혼아 여호와를 송축하라'],
    [19, 121, '내가 산을 향하여'],
    [19, 139, '나를 살피시는 주'],
    [19, 150, '호흡이 있는 자마다'],
  ]),
  series('paul', '바울의 길', 'paul', 'paul', [
    [44, 9, '다메섹 가는 길'],
    [44, 13, '첫 선교 여행'],
    [44, 16, '빌립보 감옥의 찬송'],
    [44, 17, '아덴에서 전한 말씀'],
    [44, 27, '폭풍 속의 배'],
    [44, 28, '로마에 이르다'],
    [45, 8, '정죄함이 없나니'],
    [46, 13, '사랑은 오래 참고'],
    [50, 4, '항상 기뻐하라'],
  ]),
]

export const CHANNEL_NAMES: Record<ChannelId, string> = {
  today: '오늘의 추천',
  advent: '성탄 이야기',
  jesus: '예수님의 생애',
  story: '옛이야기',
  psalm: '시편',
  paul: '바울의 길',
}

export const KIND_LABEL: Record<RadioKind, string> = {
  story: '옛이야기',
  psalm: '시편',
  gospel: '예수님 이야기',
  paul: '바울 이야기',
}

/** 대림절 첫 주일 ~ 12월 31일 — 성탄 이야기 채널이 보이고, 오늘의 추천이 성탄 이야기부터 튼다 */
export const isAdventSeason = (now: Date = new Date()): boolean => {
  const year = now.getFullYear()
  return now >= computeAdventStart(year) && now < new Date(year + 1, 0, 1)
}

export const visibleChannels = (advent: boolean): ChannelId[] =>
  advent ? ['today', 'advent', 'jesus', 'story', 'psalm', 'paul'] : ['today', 'jesus', 'story', 'psalm', 'paul']
