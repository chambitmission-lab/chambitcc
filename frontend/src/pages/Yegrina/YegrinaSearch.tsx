// 글 찾기 칸 — 치는 글자는 이 안에만 두고, 멈춘 낱말만 밖으로 알린다(글자마다 펼친 글을 다시 그리지 않게)
import { useEffect, useRef, useState } from 'react'

const SEARCH_DELAY_MS = 350

interface YegrinaSearchProps {
  ko: boolean
  /** 앞뒤 공백을 뺀 낱말. 다 지우면 곧바로 빈 글자 */
  onSearch: (q: string) => void
}

const YegrinaSearch = ({ ko, onSearch }: YegrinaSearchProps) => {
  const [word, setWord] = useState('')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const label = ko ? '글 찾기' : 'Find a post'
  return (
    <input
      type="search"
      value={word}
      maxLength={50}
      onChange={(e) => {
        const q = e.target.value.trim()
        setWord(e.target.value)
        window.clearTimeout(timer.current)
        if (q) timer.current = window.setTimeout(() => onSearch(q), SEARCH_DELAY_MS)
        else onSearch('')
      }}
      placeholder={label}
      aria-label={label}
    />
  )
}

export default YegrinaSearch
