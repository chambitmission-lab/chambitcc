import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { countMenuVisit } from '../../api/cmdk'
import { menuKeyFor } from '../command/menuVisitPaths'

/* "지금 참빛에서 많이 찾는" 순위의 재료 — 메뉴 화면에 들어설 때마다 한 번 센다.
   헤더·레일·홈 카드·⌘K·링크 어디로 들어오든 같다. 여기선 브라우저 바구니에 담기만 하고,
   서버로는 api/cmdk.ts 가 모아서 한 묶음으로 보낸다(이동마다 요청이 나가지 않는다).
   같은 메뉴 안에서 쿼리만 바뀌는 건(설교 고르기 등) 다시 세지 않는다. */
const MenuVisitTracker = () => {
  const { pathname, search } = useLocation()
  const last = useRef<string | null>(null)

  useEffect(() => {
    const key = menuKeyFor(pathname, search)
    if (key && key !== last.current) countMenuVisit({ key, kind: 'page', label: key })
    last.current = key
  }, [pathname, search])

  return null
}

export default MenuVisitTracker
