import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './inkTrail.css'

/**
 * 성경 메뉴의 '지금 있는 곳' = 잉크 방울 (2026-12-16 확정, /#/dev/rail-menu E안).
 * PC 성경 레일(BibleSideRail)과 모바일 성경 도크(BibleBottomNav)가 함께 쓴다.
 *
 * - 컨테이너 안의 [aria-current="page"] 버튼에서 아이콘(.material-icons-outlined) 중심을 재서
 *   머리 방울 + 따라오는 알갱이 셋을 그 자리로 보낸다. 시차 덕에 잉크 줄기가 늘어났다 끊어지며 맺힌다.
 * - goo 필터(알갱이 녹여 붙이기 → 종이 결 가장자리 → 둘레 번짐) + 착지 때 눌림·번짐·튄 잔점.
 * - 화면마다 메뉴가 새로 마운트되므로 memoryKey 별로 직전 자리를 기억해 두었다가 거기서 흘러오게 한다.
 * - 컨테이너 = 이 컴포넌트의 부모 요소. ref 를 받지 않는 이유: 자식의 layout effect 가 부모 ref 가 붙기 전에
 *   돌아서, 첫 마운트에 방울이 안 그려졌다(메뉴를 한 번 바꿔야 나타남). 자기 래퍼의 parentElement 로 찾는다.
 * - 컨테이너는 position: relative 여야 하고, 버튼은 offsetParent 가 컨테이너가 되도록(버튼 자신만 relative) 둔다.
 * - 필터 id 는 인스턴스마다 달라야 한다 — 숨겨진(display:none) 쪽 필터를 참조하면 브라우저에 따라 안 그려진다.
 */

type Spot = { x: number; y: number; rowTop: number; rowH: number; /** 흘러가던 중에 화면이 바뀌어 끊긴 자리 */ flying?: boolean }
const lastSpot: Record<string, Spot> = {}

interface InkTrailProps {
  /** 지금 메뉴 키 — 바뀔 때 흘러간다 */
  activeKey: string
  /** 접힘 등 배치가 바뀌는 신호 — 바뀌면 흐르지 않고 제자리로 옮긴다 */
  layoutKey?: string | number | boolean
  memoryKey: string
  filterId: string
  /** 머리 방울 지름(px) — 알갱이는 비율로 줄어든다 */
  size?: number
  /** ul 안이면 'li' */
  as?: 'li' | 'div'
  /** 방울을 앉힐 아이콘을 버튼 안에서 찾는 선택자 */
  anchorSelector?: string
  /** 지금 줄 전체에 까는 면(예: 수채 붓자국)의 className — 방울 뒤에 깔리고 줄을 따라 옮겨 다시 칠해진다 */
  rowClassName?: string
}

const InkTrail = ({
  activeKey,
  layoutKey,
  memoryKey,
  filterId,
  size = 34,
  as = 'div',
  anchorSelector = '.material-icons-outlined',
  rowClassName,
}: InkTrailProps) => {
  const wrapRef = useRef<HTMLElement>(null)
  const [spot, setSpot] = useState<(Spot & { anim: boolean; hop: number; far: boolean; from: { x: number; y: number } | null }) | null>(null)

  useLayoutEffect(() => {
    const box = wrapRef.current?.parentElement
    if (!box) return
    const place = (anim: boolean) => {
      const btn = box.querySelector<HTMLElement>('[aria-current="page"]')
      const icon = btn?.querySelector<HTMLElement>(anchorSelector)
      if (!btn || !icon) {
        // 지금 메뉴가 없는 화면(레일에 없는 목적지) — 방울을 거둔다. 자리는 기억해 두어 돌아올 때 거기서 흘러온다
        setSpot(null)
        return
      }
      const next = {
        x: btn.offsetLeft + icon.offsetLeft + icon.offsetWidth / 2,
        y: btn.offsetTop + icon.offsetTop + icon.offsetHeight / 2,
        rowTop: btn.offsetTop,
        rowH: btn.offsetHeight,
      }
      lastSpot[memoryKey] = next
      setSpot((prev) => {
        const dist = prev ? Math.hypot(next.x - prev.x, next.y - prev.y) : 0
        // 이미 그 자리에 와 있으면(누른 즉시 먼저 흘러가 도착한 뒤 새 화면이 마운트된 경우) 다시 떨어뜨리지 않는다
        const go = anim && (!prev || dist > 1.5)
        return {
          ...next,
          anim: go,
          hop: (prev?.hop ?? 0) + (go ? 1 : 0),
          // 멀리 건너뛰는지 — 바로 옆 칸(약 1.5칸 이내)만 잉크 줄기로 늘어나고, 그보다 멀면 한 방울로 미끄러진다
          far: dist > size * 2.3,
          // 흘러가는 동안만 출발점까지 필터 상자를 넓힌다(아래 gooBox)
          from: go && prev ? { x: prev.x, y: prev.y } : null,
        }
      })
    }
    let raf = 0
    const remembered = lastSpot[memoryKey]
    if (remembered && !spot) {
      setSpot({ ...remembered, anim: false, hop: 0, far: false, from: null })
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => place(true)) })
    } else {
      place(!!spot)
    }
    // ResizeObserver 는 observe 직후 한 번 바로 불린다 — 그 첫 호출이 place(false)로 제자리에 꽂아 버리면
    // 위의 '직전 화면 자리에서 흘러오기'(이중 rAF 뒤 place(true))가 시작도 전에 끝나 버린다. 첫 호출은 건너뛴다.
    let first = true
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false
        return
      }
      place(false)
    })
    ro.observe(box)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 메뉴·배치가 바뀔 때만 다시 잰다
  }, [activeKey, layoutKey])

  // 누른 즉시 잉크가 먼저 흘러가므로(usePendingNav) 흐르는 도중에 화면이 바뀌어 메뉴가 새로 마운트될 수 있다.
  // 떠나는 순간 머리 방울이 실제로 와 있던 자리를 적어 두면, 새 메뉴가 거기서 이어 흘러 끊김(순간 이동)이 없다.
  // (layout effect 정리는 DOM 이 떨어지기 전에 돌아 진행 중인 transition 값을 읽을 수 있다)
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    return () => {
      const target = lastSpot[memoryKey]
      const head = wrap?.querySelector<HTMLElement>('.ink-blob')
      if (!target || !head) return
      const tf = getComputedStyle(head).transform
      if (!tf || tf === 'none') return
      const m = new DOMMatrixReadOnly(tf)
      const x = m.m41 + head.offsetWidth / 2
      const y = m.m42 + head.offsetHeight / 2
      if (Math.hypot(x - target.x, y - target.y) > 1.5) lastSpot[memoryKey] = { ...target, x, y, flying: true }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 언마운트 때 한 번
  }, [])

  // 다 흘러간 뒤에는 필터 상자를 지금 자리 하나로 다시 좁힌다(가장 늦는 알갱이 0.72s + 여유)
  useEffect(() => {
    if (!spot?.from) return
    const id = setTimeout(() => setSpot((s) => (s ? { ...s, anim: false, from: null } : s)), 900)
    return () => clearTimeout(id)
  }, [spot?.hop, spot?.from])

  const k = size / 34
  // goo 필터(블러·노이즈·변위)는 걸린 상자 넓이만큼 매 프레임 다시 계산된다. 예전엔 메뉴 전체(inset 0)에 걸어
  // PC 레일 두 개가 함께 움직일 때 CPU 4배 감속에서 프레임이 ~10ms → ~50ms 로 떨어졌다(2026-12-16 측정).
  // 방울이 지나는 자리(지금 자리 + 흘러가는 동안의 출발점)만 감싸는 필터 영역(userSpaceOnUse)으로 줄인다.
  // ★요소 자체를 그 상자로 옮기면 상자가 바뀌는 순간 방울이 튄다 — 요소는 그대로 두고 filter 영역만 바꾼다.
  const pad = size / 2 + 16 * k
  const gooBox = spot
    ? (() => {
        const xs = [spot.x, spot.from?.x ?? spot.x]
        const ys = [spot.y, spot.from?.y ?? spot.y]
        const left = Math.min(...xs) - pad
        const top = Math.min(...ys) - pad
        return { left, top, width: Math.max(...xs) + pad - left, height: Math.max(...ys) + pad - top }
      })()
    : null
  // [지름, 따라오는 시간(s)] — 쉴 때는 전부 한 점에 겹쳐 하나로 보인다
  // 가까운 이동은 알갱이가 시차로 따라와 줄기가 생기지만, 먼 이동에서 같은 시차를 쓰면 줄기가 메뉴 여러 칸에 걸쳐
  // 길게 늘어져 산만했다(2026-12-16 피드백). 멀면 전부 같은 시간에 한 덩어리로 미끄러지고 착지만 똑같이 한다.
  const drops: [number, number][] = spot?.far
    ? [[size, 0.42], [24 * k, 0.42], [17 * k, 0.42], [11 * k, 0.42]]
    : [[size, 0.3], [24 * k, 0.44], [17 * k, 0.58], [11 * k, 0.72]]
  const Wrap = as

  return (
    <>
      <svg width="0" height="0" className="ink-defs" aria-hidden>
        <filter
          id={filterId}
          filterUnits="userSpaceOnUse"
          x={gooBox?.left ?? 0}
          y={gooBox?.top ?? 0}
          width={gooBox?.width ?? 0}
          height={gooBox?.height ?? 0}
        >
          <feGaussianBlur in="SourceGraphic" stdDeviation={4 * k} result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
          <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="goo" in2="n" scale={7 * k} xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feGaussianBlur in="rough" stdDeviation={3.5 * k} result="halo" />
          <feComponentTransfer in="halo" result="bleed">
            <feFuncA type="linear" slope="0.38" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="bleed" />
            <feMergeNode in="rough" />
          </feMerge>
        </filter>
      </svg>
      <Wrap ref={wrapRef as never} className="ink-trail" aria-hidden style={{ ['--ink-k' as string]: k }}>
        {spot && (
          <>
            {rowClassName && (
              <span
                key={'r' + spot.hop}
                className={rowClassName + (spot.hop ? ' is-repaint' : '')}
                style={{ top: spot.rowTop, height: spot.rowH }}
              />
            )}
          {/* 떨어진 자리에 종이로 퍼지는 번짐 + 튄 잔점 — 필터 밖(옅은 면이 goo 문턱에 잘리지 않게) */}
          {/* 새로 마운트돼 가만히 앉아 있는 방울(hop 0)은 번짐을 다시 피우지 않는다(is-still) — 화면이 바뀔 때마다 번짐이 깜빡였다.
              흐르다 끊긴 자리(flying)에는 번짐을 아예 두지 않는다 */}
          {!(spot.hop === 0 && spot.flying) && (
          <span key={'s' + spot.hop} className={spot.hop ? 'ink-splash' : 'ink-splash is-still'} style={{ transform: 'translate(' + spot.x + 'px, ' + spot.y + 'px)' }}>
            <i className="ink-bleed" />
            <i className="ink-dot" style={{ left: 19 * k, top: -15 * k, width: 5, height: 5 }} />
            <i className="ink-dot" style={{ left: -21 * k, top: 12 * k, width: 4, height: 4 }} />
            <i className="ink-dot" style={{ left: 22 * k, top: 9 * k, width: 3, height: 3 }} />
          </span>
          )}
          <span className="ink-goo" style={{ filter: 'url(#' + filterId + ')' }}>
            {drops.map(([d, dur], i) => (
              <span
                key={i}
                className="ink-blob"
                style={{
                  width: d,
                  height: d,
                  transform: 'translate(' + (spot.x - d / 2) + 'px, ' + (spot.y - d / 2) + 'px)',
                  transitionDuration: spot.anim ? dur + 's' : '0s',
                  transitionTimingFunction: spot.far ? 'cubic-bezier(0.45, 0, 0.2, 1)' : undefined,
                }}
              >
                {i === 0 && <span key={spot.hop} className={spot.hop ? 'ink-blob-body is-land' : 'ink-blob-body'} />}
              </span>
            ))}
          </span>
          </>
        )}
      </Wrap>
    </>
  )
}

export default InkTrail
