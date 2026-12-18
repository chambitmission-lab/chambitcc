import { useLayoutEffect, useRef, useState } from 'react'
import './inkTrail.css'

/**
 * 메뉴의 '지금 있는 곳' = 잉크 방울 (2026-12-16 확정, dev/rail-menu〔시안 화면은 2026-12-18 정리 — git 기록〕 E안).
 * PC 성경 레일(BibleSideRail)·모바일 성경 도크(BibleBottomNav)·PC 좌측 레일(DesktopNavRail)·홈 도크가 함께 쓴다.
 *
 * - 컨테이너 안의 [aria-current="page"] 버튼에서 아이콘 중심을 재서 그 자리에 방울을 맺는다.
 *   메뉴를 바꾸면 흘러가지 않고 새 자리에 바로 맺힌다.
 *   ★예전(12-16)엔 머리 방울 + 따라오는 알갱이 셋이 시차를 두고 흘러가 잉크 줄기가 늘어났다 끊어졌는데,
 *     화면이 바뀌는 순간(청크 해석·새 화면 렌더)과 필터 재계산이 겹쳐 흐름이 됐다 안 됐다 하고 버벅여
 *     12-17 에 네 곳 모두 제자리 맺힘으로 바꿨다. 그 뒤로 쓰이지 않던 흐름 코드(이어받기·음수 delay·착지 번짐)는 걷어 냈다
 *     — 되살리려면 git 기록(2026-12-17 이전 InkTrail.tsx)을 본다.
 * - goo 필터(녹여 붙이기 → 종이 결 가장자리 → 둘레 번짐) + 둘레에 번진 자국·튄 잔점.
 * - 컨테이너 = 이 컴포넌트의 부모 요소. ref 를 받지 않는 이유: 자식의 layout effect 가 부모 ref 가 붙기 전에
 *   돌아서, 첫 마운트에 방울이 안 그려졌다(메뉴를 한 번 바꿔야 나타남). 자기 래퍼의 parentElement 로 찾는다.
 * - 컨테이너는 position: relative 여야 하고, 버튼은 offsetParent 가 컨테이너가 되도록(버튼 자신만 relative) 둔다.
 * - 필터 id 는 인스턴스마다 달라야 한다 — 숨겨진(display:none) 쪽 필터를 참조하면 브라우저에 따라 안 그려진다.
 */

type Spot = { x: number; y: number; rowTop: number; rowH: number }

interface InkTrailProps {
  /** 지금 메뉴 키 — 바뀌면 자리를 다시 잰다 */
  activeKey: string
  /** 접힘 등 배치가 바뀌는 신호 — 바뀌면 자리를 다시 잰다 */
  layoutKey?: string | number | boolean
  filterId: string
  /** 방울 지름(px) */
  size?: number
  /** ul 안이면 'li' */
  as?: 'li' | 'div'
  /** 방울을 앉힐 아이콘을 버튼 안에서 찾는 선택자 */
  anchorSelector?: string
  /** 지금 줄 전체에 까는 면(예: 수채 붓자국)의 className — 방울 뒤에 깔린다 */
  rowClassName?: string
}

const sameSpot = (a: Spot | null, b: Spot | null) =>
  a === b || (!!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) <= 1.5 && a.rowTop === b.rowTop && a.rowH === b.rowH)

const InkTrail = ({ activeKey, layoutKey, filterId, size = 34, as = 'div', anchorSelector = '.material-icons-outlined', rowClassName }: InkTrailProps) => {
  const wrapRef = useRef<HTMLElement>(null)
  const [spot, setSpot] = useState<Spot | null>(null)

  useLayoutEffect(() => {
    const box = wrapRef.current?.parentElement
    if (!box) return
    const place = () => {
      const btn = box.querySelector<HTMLElement>('[aria-current="page"]')
      const icon = btn?.querySelector<HTMLElement>(anchorSelector)
      // 지금 메뉴가 없는 화면(레일에 없는 목적지)이면 방울을 거둔다
      const next: Spot | null =
        btn && icon
          ? {
              x: btn.offsetLeft + icon.offsetLeft + icon.offsetWidth / 2,
              y: btn.offsetTop + icon.offsetTop + icon.offsetHeight / 2,
              rowTop: btn.offsetTop,
              rowH: btn.offsetHeight,
            }
          : null
      setSpot((prev) => (sameSpot(prev, next) ? prev : next))
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(box)
    return () => ro.disconnect()
  }, [activeKey, layoutKey, anchorSelector])

  const k = size / 34
  // goo 필터(블러·노이즈·변위)는 걸린 상자 넓이만큼 계산된다. 예전엔 메뉴 전체(inset 0)에 걸어
  // PC 레일 두 개가 함께 움직일 때 CPU 4배 감속에서 프레임이 ~10ms → ~50ms 로 떨어졌다(2026-12-16 측정).
  // 방울 자리만 감싸는 필터 영역(userSpaceOnUse)으로 줄인다.
  // ★요소 자체를 그 상자로 옮기면 상자가 바뀌는 순간 방울이 튄다 — 요소는 그대로 두고 filter 영역만 바꾼다.
  const pad = size / 2 + 16 * k
  // 가운데에 고인 진한 잉크(지름 24k) — 머리 방울의 밝은 가장자리 위에 얹힌다
  const pool = 24 * k
  const Wrap = as

  return (
    <>
      <svg width="0" height="0" className="ink-defs" aria-hidden>
        <filter
          id={filterId}
          filterUnits="userSpaceOnUse"
          x={spot ? spot.x - pad : 0}
          y={spot ? spot.y - pad : 0}
          width={spot ? pad * 2 : 0}
          height={spot ? pad * 2 : 0}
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
            {rowClassName && <span className={rowClassName} style={{ top: spot.rowTop, height: spot.rowH }} />}
            {/* 종이로 퍼진 번짐 + 튄 잔점 — 필터 밖(옅은 면이 goo 문턱에 잘리지 않게) */}
            <span className="ink-splash" style={{ transform: 'translate(' + spot.x + 'px, ' + spot.y + 'px)' }}>
              <i className="ink-bleed" />
              <i className="ink-dot" style={{ left: 19 * k, top: -15 * k, width: 5, height: 5 }} />
              <i className="ink-dot" style={{ left: -21 * k, top: 12 * k, width: 4, height: 4 }} />
              <i className="ink-dot" style={{ left: 22 * k, top: 9 * k, width: 3, height: 3 }} />
            </span>
            <span className="ink-goo" style={{ filter: 'url(#' + filterId + ')' }}>
              <span className="ink-blob" style={{ width: size, height: size, transform: 'translate(' + (spot.x - size / 2) + 'px, ' + (spot.y - size / 2) + 'px)' }}>
                <span className="ink-blob-body" />
              </span>
              <span className="ink-blob" style={{ width: pool, height: pool, transform: 'translate(' + (spot.x - pool / 2) + 'px, ' + (spot.y - pool / 2) + 'px)' }} />
            </span>
          </>
        )}
      </Wrap>
    </>
  )
}

export default InkTrail
