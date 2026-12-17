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

type Spot = { x: number; y: number; rowTop: number; rowH: number; /** 이어받은 흐름의 출발점에 잠깐 놓인 상태(번짐 없음) */ flying?: boolean }
const lastSpot: Record<string, Spot> = {}

/**
 * 지금 흘러가는 중인 이동 — 누른 즉시 잉크가 먼저 출발하므로(usePendingNav) 흐르는 도중에 화면이 바뀌어
 * 메뉴가 새로 마운트된다. 새 메뉴는 이 기록으로 같은 흐름을 '경과 시간만큼 건너뛴 채' 그대로 이어 그린다.
 * 예전(12-16)엔 떠날 때 머리 방울의 실제 위치만 적어 두고 새 메뉴가 거기서 2프레임 뒤 '새로 출발'했는데,
 * 모바일에서 잉크가 멈칫(속도 0에서 재가속)·흔들(알갱이가 머리 자리로 모였다 다시 늘어짐 + 눌림 애니메이션 재시작)
 * 하다가 가는 것으로 보였다(2026-12-17).
 */
type Flight = { from: { x: number; y: number }; to: { x: number; y: number }; far: boolean; t0: number }
const flights: Record<string, Flight> = {}
/** 한 번의 이동이 다 끝나는 시간(s) — 가장 늦는 알갱이 0.72s + 여유. 필터 상자를 다시 좁히는 때와 같다 */
const FLIGHT_S = 0.9
type SpotState = Spot & {
  anim: boolean
  hop: number
  far: boolean
  from: { x: number; y: number } | null
  /** 이어받은 흐름에서 이미 지나간 시간(s) — transition·착지 애니메이션을 그만큼 건너뛴다 */
  skip: number
  /** 출발점에 놓은 직후(같은 프레임, 그리기 전) 넘어갈 착지 상태 */
  pending?: SpotState
}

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
  /** 흘러가지 않고 늘 제자리에 바로 맺힌다(이동·착지·번짐·붓자국 다시 칠하기 애니메이션 없음) — 모바일 성경 도크·PC 성경 레일·PC 좌측 레일(2026-12-17).
      화면이 바뀌는 순간(청크 해석·새 화면 렌더)과 필터 재계산이 겹쳐 흐름이 됐다 안 됐다 하고 버벅였다 */
  still?: boolean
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
  still = false,
}: InkTrailProps) => {
  const wrapRef = useRef<HTMLElement>(null)
  const [spot, setSpot] = useState<SpotState | null>(null)
  // place 가 직전 상태를 순수하지 않은 기록(flights)과 함께 다루므로 updater 대신 ref 로 읽는다
  const spotRef = useRef<SpotState | null>(null)
  const put = (s: SpotState | null) => {
    spotRef.current = s
    setSpot(s)
  }

  useLayoutEffect(() => {
    const box = wrapRef.current?.parentElement
    if (!box) return
    const measure = (): Spot | null => {
      const btn = box.querySelector<HTMLElement>('[aria-current="page"]')
      const icon = btn?.querySelector<HTMLElement>(anchorSelector)
      if (!btn || !icon) return null
      return {
        x: btn.offsetLeft + icon.offsetLeft + icon.offsetWidth / 2,
        y: btn.offsetTop + icon.offsetTop + icon.offsetHeight / 2,
        rowTop: btn.offsetTop,
        rowH: btn.offsetHeight,
      }
    }
    const place = (anim: boolean) => {
      const next = measure()
      if (!next) {
        // 지금 메뉴가 없는 화면(레일에 없는 목적지) — 방울을 거둔다. 자리는 기억해 두어 돌아올 때 거기서 흘러온다
        delete flights[memoryKey]
        put(null)
        return
      }
      lastSpot[memoryKey] = next
      const prev = spotRef.current?.pending ?? spotRef.current
      const dist = prev ? Math.hypot(next.x - prev.x, next.y - prev.y) : 0
      // 이미 그 자리에 와 있으면(누른 즉시 먼저 흘러가 도착한 뒤 새 화면이 마운트된 경우) 다시 떨어뜨리지 않는다
      const go = anim && (!prev || dist > 1.5)
      // 자리도 줄도 그대로면 손대지 않는다 — 흐르는 중에 다시 재도(ResizeObserver) transition·착지 애니메이션이 끊기지 않게
      if (prev && dist <= 1.5 && prev.rowTop === next.rowTop && prev.rowH === next.rowH) return
      // 멀리 건너뛰는지 — 바로 옆 칸(약 1.5칸 이내)만 잉크 줄기로 늘어나고, 그보다 멀면 한 방울로 미끄러진다
      const far = dist > size * 2.3
      if (prev && dist > 1.5) {
        const f = flights[memoryKey]
        const midFlight = !!f && performance.now() - f.t0 < FLIGHT_S * 1000
        // 가만히 있던 자리에서 출발한 흐름만 새 메뉴가 이어받을 수 있다 —
        // 흐르는 도중 방향을 바꿨거나(출발점이 실제 위치와 다름) 애니메이션 없이 옮긴 경우는 기록을 지운다
        if (go && !midFlight) flights[memoryKey] = { from: { x: prev.x, y: prev.y }, to: { x: next.x, y: next.y }, far, t0: performance.now() }
        else delete flights[memoryKey]
      }
      put({
        ...next,
        anim: go,
        hop: (prev?.hop ?? 0) + (go ? 1 : 0),
        far,
        // 흘러가는 동안만 출발점까지 필터 상자를 넓힌다(아래 gooBox)
        from: go && prev ? { x: prev.x, y: prev.y } : null,
        skip: 0,
      })
    }
    let raf = 0
    const remembered = lastSpot[memoryKey]
    const flight = flights[memoryKey]
    const skip = flight ? (performance.now() - flight.t0) / 1000 : Infinity
    const target = !spot && flight && skip < FLIGHT_S ? measure() : null
    if (still) {
      place(false)
    } else if (flight && target && Math.hypot(target.x - flight.to.x, target.y - flight.to.y) <= 1.5) {
      // 직전 화면의 메뉴가 흘려보내던 잉크를 이어받는다 — 같은 출발점에 놓고(그리기 전), 아래 layout effect 가
      // 같은 transition 을 음수 delay(지나간 시간)로 걸어 곡선의 그 지점부터 그대로 이어지게 한다
      lastSpot[memoryKey] = target
      put({
        ...target,
        x: flight.from.x,
        y: flight.from.y,
        anim: false,
        hop: 0,
        far: flight.far,
        from: null,
        skip: 0,
        flying: true,
        pending: { ...target, anim: true, hop: 1, far: flight.far, from: flight.from, skip },
      })
    } else if (remembered && !spot) {
      put({ ...remembered, anim: false, hop: 0, far: false, from: null, skip: 0 })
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

  // 이어받은 흐름: 출발점에 놓인 스타일을 한 번 확정(강제 계산)한 뒤 곧바로 착지 상태로 넘긴다.
  // layout effect 안의 setState 는 그리기 전에 반영되므로 출발점에 멈춰 선 프레임은 화면에 나오지 않는다.
  const pending = spot?.pending
  useLayoutEffect(() => {
    if (!pending) return
    const head = wrapRef.current?.querySelector<HTMLElement>('.ink-blob')
    if (head) void getComputedStyle(head).transform
    put(pending)
  }, [pending])

  // 다 흘러간 뒤에는 필터 상자를 지금 자리 하나로 다시 좁힌다(가장 늦는 알갱이 0.72s + 여유).
  // skip 은 그대로 둔다 — 아직 도는 번짐 애니메이션의 delay 가 바뀌면 튄다
  const skipS = spot?.skip ?? 0
  useEffect(() => {
    if (!spot?.from) return
    const id = setTimeout(() => {
      const s = spotRef.current
      if (s && !s.pending) put({ ...s, anim: false, from: null })
    }, Math.max(0, FLIGHT_S - skipS) * 1000)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 이동(hop)마다 한 번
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
      <Wrap ref={wrapRef as never} className="ink-trail" aria-hidden style={{ ['--ink-k' as string]: k, ['--ink-skip' as string]: skipS + 's' }}>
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
              이어받은 흐름의 출발점(flying)에는 번짐을 아예 두지 않는다 */}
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
                  // 이어받은 흐름은 지나간 시간만큼 건너뛴 지점부터(음수 delay) — 이미 끝난 알갱이는 바로 제자리
                  transitionDelay: spot.anim && spot.skip ? -spot.skip + 's' : '0s',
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
