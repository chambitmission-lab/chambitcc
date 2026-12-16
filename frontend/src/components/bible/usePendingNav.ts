import { useCallback, useEffect, useState } from 'react'

/**
 * 메뉴를 누른 즉시 '지금 메뉴' 표시(잉크 방울)를 먼저 옮기기 위한 낙관적 활성 키.
 *
 * 라우터(v7)는 화면 전환을 startTransition 으로 돌려, 새 화면이 다 그려질 때까지 이전 화면이 그대로 남는다.
 * 예전엔 active 가 새 화면이 마운트된 뒤에야 바뀌어, 누른 뒤 (새 화면 렌더 시간 + 2프레임)이 지나서야
 * 잉크가 움직이기 시작했다 — "눌렀는데 굼뜨다"의 정체. 누른 키를 먼저 보여 주고, 실제 active 가 바뀌면 물러난다.
 */
export function usePendingNav<K extends string>(active: K) {
  const [pending, setPending] = useState<{ key: K; from: K } | null>(null)
  // 실제 메뉴가 바뀌었으면(도착했든, 뒤로가기로 딴 데 갔든) 낙관 표시는 끝 — 렌더 중 초기화(effect 왕복 없음)
  if (pending && pending.from !== active) setPending(null)
  // 이동이 막히거나 취소돼 끝내 안 바뀌는 경우 — 제자리로 되돌린다
  useEffect(() => {
    if (!pending) return
    const id = setTimeout(() => setPending(null), 4000)
    return () => clearTimeout(id)
  }, [pending])
  const begin = useCallback((key: K) => setPending({ key, from: active }), [active])
  const shown = pending && pending.from === active ? pending.key : active
  return [shown, begin] as const
}
