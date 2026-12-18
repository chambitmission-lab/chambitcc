// ⌘K 팔레트의 문지기 — 앱에 늘 떠 있는 건 이 얇은 컴포넌트뿐이다.
// 단축키(⌘K/Ctrl+K)와 `chambit:open-search` 만 듣다가, 처음 열 때 팔레트 본체(청크)를 받아 마운트한다.
// 예전엔 본체를 lazy 로 두고도 App 에서 바로 그려, 첫 진입마다 청크를 받고 닫힌 채로 훅(책 목록 조회 등)이 돌았다.
// 헤더 트리거에 마우스가 올라오면 commandEvents.preloadCommandPalette 가 미리 받아 두므로 여는 순간은 늦지 않다.
import { Suspense, lazy, useEffect, useState } from 'react'
import { OPEN_SEARCH_EVENT } from './commandEvents'

const CommandPalette = lazy(() => import('./CommandPalette'))

const CommandPaletteHost = () => {
  // 처음 연 순간의 검색어 — null 이면 아직 한 번도 안 열었다. 마운트된 뒤로는 본체가 직접 듣는다
  const [boot, setBoot] = useState<{ query?: string } | null>(null)

  useEffect(() => {
    if (boot) return
    const onKey = (e: KeyboardEvent) => {
      // 한글 입력 상태면 e.key 가 'ㅏ'로 들어오는 브라우저가 있어 물리 키(e.code)도 본다
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) {
        e.preventDefault()
        setBoot({})
      }
    }
    const onOpen = (e: Event) => setBoot({ query: (e as CustomEvent<{ query?: string } | undefined>).detail?.query })
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen)
    }
  }, [boot])

  if (!boot) return null
  return (
    <Suspense fallback={null}>
      <CommandPalette initialOpen initialQuery={boot.query} />
    </Suspense>
  )
}

export default CommandPaletteHost
