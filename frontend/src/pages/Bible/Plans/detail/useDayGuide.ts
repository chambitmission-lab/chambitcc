// 재생 화면의 '가사' — 그날 첫 본문 장의 오늘의 길잡이(이 장에서·눈여겨보기)와 열쇠말 첫 개.
// 둘 다 책별 lazy 청크라 읽는 책만 내려받는다(모듈 캐시가 있어 앞뒤로 넘겨도 다시 받지 않음).
import { useEffect, useState } from 'react'
import { loadBookBriefs, type ChapterBrief } from '../../data/chapterBriefs'
import { loadBookKeywords, type ChapterKeyword } from '../../data/chapterKeywords'

export interface DayGuide {
  key: string
  brief?: ChapterBrief
  labels: readonly [string, string, string]
  keyword?: ChapterKeyword
}

export const useDayGuide = (book?: number, chapter?: number): DayGuide | null => {
  const key = book && chapter ? `${book}:${chapter}` : ''
  const [guide, setGuide] = useState<DayGuide | null>(null)

  useEffect(() => {
    if (!book || !chapter) return
    let alive = true
    Promise.all([loadBookBriefs(book).catch(() => null), loadBookKeywords(book).catch(() => null)]).then(
      ([briefs, keywords]) => {
        if (!alive) return
        setGuide({
          key: `${book}:${chapter}`,
          brief: briefs?.briefs[chapter],
          labels: briefs?.labels ?? ['지금까지', '이 장에서', '눈여겨보기'],
          keyword: keywords?.[chapter]?.[0],
        })
      },
    )
    return () => {
      alive = false
    }
  }, [book, chapter])

  return guide && guide.key === key ? guide : null
}
