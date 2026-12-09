// 기도제목 나누기 — 문구·선택지 표. 화면(index · WriteStep · ShareStep)이 같이 쓴다.
import type { PrayerEmotion } from '../../../../types/prayer'

export const MAX_LEN = 1000
export const TITLE_MAX = 100

/* 헤더 부제 — 열 때마다 바뀌는 한 줄. "이런 것도 기도해도 되나?"를 미리 풀어준다 */
export const SUBTITLES = {
  ko: [
    '혼자 들고 있지 않아도 괜찮아요',
    '짧아도 괜찮아요. 하나님은 다 아세요',
    '적는 순간, 이미 기도가 시작돼요',
    '어떤 마음이든 그대로 꺼내놓아도 돼요',
    '무거운 건 여기 내려놓고 가세요',
  ],
  en: [
    'You don’t have to carry it alone',
    'Short is fine — God knows the rest',
    'The moment you write, prayer has begun',
    'Bring your heart just as it is',
    'Set the heavy things down here',
  ],
}

/* 예시 문장 — "아, 이 정도로 써도 되네" 하게 만드는 것들 */
export const PLACEHOLDERS = {
  ko: [
    '예: 이번 주 면접이 있어요. 담대한 마음을 주시길…',
    '예: 아버지 수술이 잘 되도록 함께 기도해주세요',
    '예: 요즘 마음이 자꾸 조급해져요. 평안을 구합니다',
    '예: 아이가 새 학교에 잘 적응하게 해주세요',
    '예: 말로 다 못 해도 괜찮아요. 지금 마음 그대로면 돼요',
    '예: 무엇을 구해야 할지 모르겠어요. 그래도 함께해주세요',
  ],
  en: [
    'e.g., I have an interview this week. Praying for courage…',
    'e.g., Please pray for my father’s surgery to go well',
    'e.g., My heart keeps rushing lately. I’m asking for peace',
    'e.g., Help my child settle into the new school',
    'e.g., Words don’t have to be perfect — just as you are',
    'e.g., I don’t know what to ask. Please pray with me anyway',
  ],
}

/* 기도 씨앗 — 첫 문장이 안 떠오를 때 눌러서 시작하는 문장 머리 */
export const SEEDS = {
  ko: [
    '하나님, 요즘 ',
    '솔직히 말하면 ',
    '함께 기도해주세요. ',
    '감사하게도 ',
    '두렵지만 ',
    '가족을 위해 ',
    '지혜가 필요해요. ',
    '이 마음을 맡깁니다. ',
    '건강을 위해 ',
  ],
  en: [
    'God, lately ',
    'Honestly, ',
    'Please pray with me. ',
    'Gratefully, ',
    'I’m afraid, but ',
    'For my family, ',
    'I need wisdom. ',
    'I leave this with You. ',
    'For health, ',
  ],
}

/* 마음 타일 — 주간 기도 스토리용 감정 태그에 색과 한 줄 힌트를 입힌다 */
/* 화면에는 낱말만 보인다(아이콘 없음) — emoji 는 올리는 순간의 축포 입자에만 쓴다 */
export interface EmotionMeta {
  key: PrayerEmotion
  emoji: string
  label: string
  labelEn: string
  hue: string
  hint: string
  hintEn: string
}
export const EMOTIONS: EmotionMeta[] = [
  { key: 'anxious', emoji: '😟', label: '불안', labelEn: 'Anxious', hue: '#a06ff0', hint: '마음이 자꾸 두근거릴 때', hintEn: 'When your heart won’t settle' },
  { key: 'tired', emoji: '😮‍💨', label: '지침', labelEn: 'Weary', hue: '#7d8fa5', hint: '기댈 곳이 필요한 하루', hintEn: 'A day that needs a place to lean' },
  { key: 'sad', emoji: '😢', label: '슬픔', labelEn: 'Sad', hue: '#4593fc', hint: '눈물이 나도 괜찮아요', hintEn: 'Tears are welcome here' },
  { key: 'lonely', emoji: '🥺', label: '외로움', labelEn: 'Lonely', hue: '#8f7ff2', hint: '혼자라고 느껴지는 요즘', hintEn: 'When it feels like just you' },
  { key: 'angry', emoji: '😠', label: '분노', labelEn: 'Angry', hue: '#ef6f5e', hint: '삭이기 힘든 마음 그대로', hintEn: 'Bring it just as it burns' },
  { key: 'confused', emoji: '😵‍💫', label: '혼란', labelEn: 'Lost', hue: '#2fa8a0', hint: '길이 잘 안 보일 때', hintEn: 'When the road is hard to see' },
  { key: 'hopeful', emoji: '🌱', label: '소망', labelEn: 'Hopeful', hue: '#35b183', hint: '작은 빛을 붙들고 싶을 때', hintEn: 'Holding on to a small light' },
  { key: 'grateful', emoji: '🙏', label: '감사', labelEn: 'Grateful', hue: '#f2a13c', hint: '감사가 스며든 기도', hintEn: 'A prayer soaked in thanks' },
]
