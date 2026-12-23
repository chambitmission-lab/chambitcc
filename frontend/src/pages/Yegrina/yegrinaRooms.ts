// 글모음의 방 이름과 묶음 — 이름 값은 백엔드 schemas/yegrina.py 의 YegrinaRoom 과 같아야 한다
import type { YegrinaRoom } from '../../types/yegrina'

export const ROOM_LABELS: Record<YegrinaRoom, { ko: string; en: string }> = {
  today: { ko: '오늘방', en: 'Today' },
  yegeul: { ko: '예글방', en: 'Short writings' },
  meditation: { ko: '말씀 묵상방', en: 'Meditations' },
  word: { ko: '말씀방', en: 'The Word' },
  pastoral: { ko: '목회방', en: 'Pastoral notes' },
  mission: { ko: 'Mission Ground', en: 'Mission Ground' },
  prayer: { ko: '특별중보기도', en: 'Intercession' },
  info: { ko: '정보방', en: 'Notices' },
  hometown: { ko: '나의 살던 곳', en: 'Where I grew up' },
}

/** 글쓰기 창에서 고를 수 있는 방 전부 */
export const ROOMS = Object.keys(ROOM_LABELS) as YegrinaRoom[]

/** 글모음에 보이는 방 — '나의 살던 곳'은 가족소개에서 보여 준다 */
export const SHELVES: { ko: string; en: string; rooms: YegrinaRoom[] }[] = [
  { ko: '날마다 쓰는 글', en: 'Day by day', rooms: ['today', 'yegeul', 'meditation'] },
  { ko: '이어 쓰는 글', en: 'Series', rooms: ['word', 'pastoral'] },
  { ko: '소식과 기도', en: 'News and prayer', rooms: ['mission', 'prayer', 'info'] },
]

const DAY_ORDER: YegrinaRoom[] = ['yegeul', 'today', 'meditation', 'word', 'pastoral', 'mission', 'prayer', 'info', 'hometown']

/** 하루 안에서 읽는 차례 — 방 없는 사진 글이 맨 앞(-1), 짧은 글에서 긴 글로 */
export const roomRank = (room: YegrinaRoom | null): number => (room ? DAY_ORDER.indexOf(room) : -1)

/** 아직 사진첩이 하나도 없을 때 글쓰기 창에서 권하는 이름 */
export const ALBUM_IDEAS = ['이탈리아', '스위스', '터키', '그리스', '독일', '동유럽', '발칸', '남미', '아시아', '중국', '스페인', '미얀마']

export const isRoom = (value: string | null): value is YegrinaRoom => value !== null && value in ROOM_LABELS
