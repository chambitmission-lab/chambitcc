import { useLayoutEffect, useRef, useState } from 'react'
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

const lastSpot: Record<string, { x: number; y: number }> = {}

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
}

const InkTrail = ({ activeKey, layoutKey, memoryKey, filterId, size = 34, as = 'div' }: InkTrailProps) => {
  const wrapRef = useRef<HTMLElement>(null)
  const [spot, setSpot] = useState<{ x: number; y: number; anim: boolean; hop: number } | null>(null)

  useLayoutEffect(() => {
    const box = wrapRef.current?.parentElement
    if (!box) return
    const place = (anim: boolean) => {
      const btn = box.querySelector<HTMLElement>('[aria-current="page"]')
      const icon = btn?.querySelector<HTMLElement>('.material-icons-outlined')
      if (!btn || !icon) return
      const next = {
        x: btn.offsetLeft + icon.offsetLeft + icon.offsetWidth / 2,
        y: btn.offsetTop + icon.offsetTop + icon.offsetHeight / 2,
      }
      lastSpot[memoryKey] = next
      setSpot((prev) => ({ ...next, anim, hop: (prev?.hop ?? 0) + (anim ? 1 : 0) }))
    }
    let raf = 0
    const remembered = lastSpot[memoryKey]
    if (remembered && !spot) {
      setSpot({ ...remembered, anim: false, hop: 0 })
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

  const k = size / 34
  // [지름, 따라오는 시간(s)] — 쉴 때는 전부 한 점에 겹쳐 하나로 보인다
  const drops: [number, number][] = [[size, 0.3], [24 * k, 0.44], [17 * k, 0.58], [11 * k, 0.72]]
  const Wrap = as

  return (
    <>
      <svg width="0" height="0" className="ink-defs" aria-hidden>
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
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
          {/* 떨어진 자리에 종이로 퍼지는 번짐 + 튄 잔점 — 필터 밖(옅은 면이 goo 문턱에 잘리지 않게) */}
          <span key={'s' + spot.hop} className="ink-splash" style={{ transform: 'translate(' + spot.x + 'px, ' + spot.y + 'px)' }}>
            <i className="ink-bleed" />
            <i className="ink-dot" style={{ left: 19 * k, top: -15 * k, width: 5, height: 5 }} />
            <i className="ink-dot" style={{ left: -21 * k, top: 12 * k, width: 4, height: 4 }} />
            <i className="ink-dot" style={{ left: 22 * k, top: 9 * k, width: 3, height: 3 }} />
          </span>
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
