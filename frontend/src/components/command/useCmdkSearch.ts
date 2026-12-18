// ⌘K 검색 소스 — 성구 표기·책 이름·본문 낱말·설교·성경 사전. 팔레트가 열려 있는 동안만 묻는다.
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { searchBible } from '../../api/bible'
import { searchSermons } from '../../api/sermon'
import { useBibleBooks } from '../../hooks/useBible'
import { cmdkKeys } from '../../hooks/queryKeys'
import { loadGlossary } from '../../pages/Bible/data/bibleGlossary'
import { matchBibleBooks, parseBibleReference } from '../../pages/Sermon/utils/sermonMeta'

export const useCmdkSearch = (open: boolean, debounced: string, ko: boolean) => {
  // 성경 사전(인물·지명·용어 460여 개) — 한국어 전용, 팔레트를 처음 열 때 청크를 한 번 내려받는다
  const [glossaryReady, setGlossaryReady] = useState(false)
  useEffect(() => {
    if (!open || !ko || glossaryReady) return
    let alive = true
    loadGlossary().then(() => { if (alive) setGlossaryReady(true) }).catch(() => {})
    return () => { alive = false }
  }, [open, ko, glossaryReady])

  const ref = useMemo(() => {
    const p = parseBibleReference(debounced)
    return p && p.bookNumber ? p : null
  }, [debounced])

  // "창세기" / "창세기 1"처럼 장·절 표기가 없어도 책을 바로 펼칠 수 있게 한다
  const bookHits = useMemo(() => (ref ? [] : matchBibleBooks(debounced)), [debounced, ref])
  const textSearchable = debounced.length >= 2 && !ref
  // 키워드 검색 응답의 절 객체엔 책 이름이 없다(book_number만) → 책 목록(24h 캐시, 성경 페이지와 공유)으로 복원
  const { data: books } = useBibleBooks()
  const bookName = useMemo(() => {
    const m = new Map<number, string>()
    ;(books ?? []).forEach((b) => m.set(b.book_number, ko ? b.book_name_ko : b.book_name_en || b.book_name_ko))
    return m
  }, [books, ko])
  const { data: verses, isFetching: versesLoading } = useQuery({
    queryKey: cmdkKeys.bible(debounced),
    queryFn: () => searchBible(debounced, { limit: 4 }),
    enabled: open && textSearchable,
    staleTime: 1000 * 60 * 5,
    // 검색어마다 생기는 항목이라 전역 gcTime(7일) 대신 짧게 — persist 도 main.tsx 에서 제외
    gcTime: 1000 * 60 * 5,
    retry: false,
  })
  const { data: sermons, isFetching: sermonsLoading } = useQuery({
    queryKey: cmdkKeys.sermon(debounced),
    queryFn: () => searchSermons(debounced, 4),
    enabled: open && debounced.length >= 2,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 5,
    retry: false,
  })

  return { ref, bookHits, verses, sermons, bookName, glossaryReady, loading: versesLoading || sermonsLoading }
}
