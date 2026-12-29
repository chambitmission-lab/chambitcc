// 말씀 뽑기 — 엎어 놓은 카드 가운데 한 장을 골라 오늘의 말씀을 받는다.
// 교회에서 익숙한 '말씀 카드 뽑기'(송구영신 예배의 새해 말씀 뽑기)를 화면으로 옮긴 것.
// 무엇을 만들지 정하지 못한 사람에게 "말씀이 먼저 온다"는 출발점을 준다.
//
// · 하루 한 장 — 마음에 들 때까지 다시 뽑으면 뽑기가 아니라 고르기가 된다. 뽑은 말씀은 그날 내내 남는다.
// · 12월 31일~1월 31일에는 '새해 말씀 뽑기' — 한 해에 한 장, 그 기간 내내 같은 말씀이 남는다.
// · 본문은 하드코딩하지 않고 앱 성경(장 캐시)에서 읽는다 — 자구가 성경 화면과 어긋나지 않는다.
//   불러오지 못하면 애송 성구(recommendedVerses.ts)에서 대신 뽑는다.

import type { QueryClient } from '@tanstack/react-query'
import { getBibleChapter } from '../../../api/bible'
import { bibleKeys } from '../../../hooks/queryKeys'
import { KST_OFFSET_MS } from '../../../utils/kstTime'
import { getNaturalSeason } from '../../../utils/naturalSeason'
import type { NaturalSeason } from '../../../utils/naturalSeason'
import { pickRandom } from '../../../utils/random'
import { safeStorage } from '../../../utils/safeStorage'
import { parseBibleReference } from '../../Sermon/utils/sermonMeta'
import { BACKGROUNDS } from './canvas/backgrounds'
import { RECOMMENDED } from './recommendedVerses'
import type { PickedVerse } from './recommendedVerses'

/** 뽑기 통에 든 말씀 — 약속·위로·동행의 말씀. 카드 한 장에 담기는 길이(1~3절)만 */
export const DRAW_POOL: string[] = [
  '창세기 28:15',
  '출애굽기 14:14',
  '민수기 6:24-26',
  '신명기 31:8',
  '여호수아 1:9',
  '사무엘상 16:7',
  '욥기 23:10',
  '시편 16:8',
  '시편 18:1-2',
  '시편 23:1',
  '시편 27:1',
  '시편 34:8',
  '시편 37:4-5',
  '시편 46:1',
  '시편 51:10',
  '시편 55:22',
  '시편 62:5-6',
  '시편 73:28',
  '시편 91:2',
  '시편 103:2',
  '시편 119:105',
  '시편 121:1-2',
  '시편 126:5',
  '잠언 3:5-6',
  '잠언 16:3',
  '잠언 16:9',
  '이사야 26:3',
  '이사야 40:31',
  '이사야 41:10',
  '이사야 43:19',
  '이사야 60:1',
  '예레미야 29:11',
  '예레미야 33:3',
  '예레미야애가 3:22-23',
  '미가 6:8',
  '하박국 3:18',
  '스바냐 3:17',
  '마태복음 5:16',
  '마태복음 6:33',
  '마태복음 7:7',
  '마태복음 11:28',
  '요한복음 14:27',
  '요한복음 15:5',
  '요한복음 16:33',
  '로마서 8:28',
  '로마서 12:12',
  '로마서 15:13',
  '고린도전서 13:13',
  '고린도전서 16:13-14',
  '고린도후서 5:17',
  '고린도후서 12:9',
  '갈라디아서 6:9',
  '에베소서 3:20',
  '빌립보서 1:6',
  '빌립보서 4:6-7',
  '빌립보서 4:13',
  '빌립보서 4:19',
  '골로새서 3:23',
  '데살로니가전서 5:16-18',
  '디모데후서 1:7',
  '히브리서 11:1',
  '야고보서 1:5',
  '베드로전서 5:7',
  '요한삼서 1:2',
]

/** 펼쳐 놓는 카드 수 — 어느 장을 골라도 확률은 같다. 고르는 손맛을 위한 장수 */
export const DRAW_CARD_COUNT = 7

export type DrawMode = 'day' | 'year'

export interface DrawPeriod {
  mode: DrawMode
  /** 저장 키 — 'd2026-12-04' 또는 'y2027' */
  key: string
  /** 새해 말씀이면 그 해 */
  year?: number
}

/** 지금이 어느 뽑기인가 — 12/31~1/31(한국 시간)은 새해 말씀, 나머지는 하루 한 장 */
export const drawPeriod = (nowMs: number): DrawPeriod => {
  const d = new Date(nowMs + KST_OFFSET_MS)
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth() + 1
  const day = d.getUTCDate()
  if (m === 12 && day === 31) return { mode: 'year', key: `y${y + 1}`, year: y + 1 }
  if (m === 1) return { mode: 'year', key: `y${y}`, year: y }
  const pad = (n: number) => String(n).padStart(2, '0')
  return { mode: 'day', key: `d${y}-${pad(m)}-${pad(day)}` }
}

export interface DrawnVerse {
  key: string
  verse: PickedVerse
  bgId: string
}

// 뽑힌 카드는 지금 계절의 풍경을 입는다(DrawSeasonArt) — 그 말씀으로 카드를 만들 때도 계절에 어울리는 배경에서 시작한다
const SEASON_BG: Record<NaturalSeason, string[]> = {
  spring: ['rose', 'lavender'],
  summer: ['sea', 'sage'],
  autumn: ['sunset', 'bokeh'],
  winter: ['midnight', 'dawn'],
}
export const seasonBgIds = () => SEASON_BG[getNaturalSeason(new Date())].filter((id) => BACKGROUNDS.some((b) => b.id === id))

const STORAGE_KEY = 'chambit.photoVerse.draw.v1'

/** 이 기간에 이미 뽑은 말씀 — 없거나 지난 기간 것이면 null */
export const loadDrawn = (period: DrawPeriod): DrawnVerse | null => {
  const d = safeStorage.getJson(STORAGE_KEY) as Partial<DrawnVerse> | null | undefined
  if (!d || typeof d !== 'object' || d.key !== period.key) return null
  if (!d.verse || typeof d.verse.text !== 'string' || typeof d.verse.refLabel !== 'string') return null
  if (!d.verse.text || !d.verse.refLabel) return null
  // 계절 카드가 생기기 전에 뽑아 둔 배경이면 지금 계절 것으로 맞춘다
  const ids = seasonBgIds()
  const bgId = typeof d.bgId === 'string' && ids.includes(d.bgId) ? d.bgId : (ids[0] ?? BACKGROUNDS[0].id)
  return { key: period.key, verse: d.verse, bgId }
}

export const saveDrawn = (d: DrawnVerse) => {
  safeStorage.setJson(STORAGE_KEY, d)
}

/** 뽑힌 성구를 앱 성경에서 읽어 카드에 올릴 말씀으로 — 성경 화면과 같은 장 캐시 칸을 쓴다 */
const fetchPoolVerse = async (qc: QueryClient, ref: string): Promise<PickedVerse> => {
  const parsed = parseBibleReference(ref)
  if (!parsed || parsed.bookNumber == null || parsed.verse == null) throw new Error('bad ref')
  const { bookNumber, chapter } = parsed
  const from = parsed.verse
  const to = parsed.verseEnd ?? from
  const data = await qc.fetchQuery({
    queryKey: bibleKeys.chapter(bookNumber, chapter),
    queryFn: () => getBibleChapter(bookNumber, chapter),
    staleTime: Infinity,
  })
  const verses = data.verses.filter((v) => v.verse >= from && v.verse <= to && v.merged_into == null && v.text?.trim())
  if (!verses.length) throw new Error('empty')
  const book = verses[0].book_name_ko || data.book_name_ko || parsed.book
  const a = verses[0].verse
  const b = verses[verses.length - 1].verse
  return {
    text: verses.map((v) => v.text.trim()).join(' '),
    refLabel: `${book} ${chapter}:${a === b ? a : `${a}-${b}`}`,
    parts: verses.map((v) => ({ verse: v.verse, text: v.text.trim() })),
  }
}

/** 한 장 뽑기 — 말씀과 그 말씀이 놓일 감성 배경. 성경을 못 읽으면 애송 성구에서 뽑는다 */
export const drawVerse = async (qc: QueryClient, period: DrawPeriod): Promise<DrawnVerse> => {
  const bgId = pickRandom(seasonBgIds()) ?? BACKGROUNDS[0].id
  let verse: PickedVerse
  try {
    verse = await fetchPoolVerse(qc, pickRandom(DRAW_POOL) ?? DRAW_POOL[0])
  } catch {
    verse = pickRandom(RECOMMENDED) ?? RECOMMENDED[0]
  }
  return { key: period.key, verse, bgId }
}
