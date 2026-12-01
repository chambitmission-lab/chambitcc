import { useEffect, useRef, useState } from 'react'

/**
 * 겨울 밤 묵상 장면(verse-scene-winter-dark.webp)의 모닥불 위에 얹는 "타는 불" 레이어.
 *
 * 그림 속 불은 멈춰 있으므로 그 자리에 불꽃 혀·떨어져 오르는 불꽃 끝·불티·빛 일렁임을
 * 겹쳐 장작불이 타는 것처럼 보이게 한다. 좌표는 전부 삽화 원본 픽셀(1964×640) 기준이고
 * viewBox 가 모닥불 둘레(1420,340 ~ 1680,600)를 그대로 가리킨다 — 삽화를 다시 구워
 * 모닥불 위치가 바뀌면 이 viewBox 와 meditation-content.css 의 .mvf-svg 위치(%)를 함께 고친다.
 *
 * 보이는 조건(다크·겨울·삽화 도착)과 움직임은 CSS 가 맡는다(meditation-content.css "모닥불").
 * 장식이라 aria-hidden, 움직임 줄이기 설정에서는 통째로 숨는다.
 */
export default function VerseSceneFire() {
  const ref = useRef<HTMLDivElement>(null)
  // 화면 밖에서는 멈춘다 — SVG 변형 애니메이션은 메인 스레드에서 돌아, 피드를 내려 읽는 동안
  // 안 보이는 불꽃이 매 프레임 스타일 계산을 먹지 않게 한다. 라이트 테마(display:none)에서는
  // 교차가 잡히지 않아 멈춘 채로 남는다.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className="meditation-verse-fire" data-paused={inView ? undefined : ''} aria-hidden>
      <div className="mvf-scene">
        <svg className="mvf-svg" viewBox="1420 340 260 260" preserveAspectRatio="none">
          <defs>
            <radialGradient id="mvf-glow-g">
              <stop offset="0" stopColor="#ffb45e" stopOpacity="0.5" />
              <stop offset="0.45" stopColor="#ff8a3c" stopOpacity="0.2" />
              <stop offset="1" stopColor="#ff7a30" stopOpacity="0" />
            </radialGradient>
            {/* 아래(장작)로 갈수록 투명 — 불꽃 밑동이 앞쪽 장작을 덮지 않게 */}
            <linearGradient id="mvf-outer-g" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffb347" stopOpacity="0" />
              <stop offset="0.16" stopColor="#ffa23a" stopOpacity="0.9" />
              <stop offset="0.7" stopColor="#ff7a24" stopOpacity="0.85" />
              <stop offset="1" stopColor="#f2551a" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="mvf-mid-g" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffe08a" stopOpacity="0" />
              <stop offset="0.18" stopColor="#ffd876" stopOpacity="0.95" />
              <stop offset="1" stopColor="#ffab3d" stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id="mvf-core-g" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#fff6d6" stopOpacity="0" />
              <stop offset="0.25" stopColor="#fff6d6" stopOpacity="0.95" />
              <stop offset="1" stopColor="#ffe59a" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* 눈밭·어린양에 번지는 불빛 */}
          <circle className="mvf-glow" cx="1548" cy="512" r="128" fill="url(#mvf-glow-g)" />

          {/* 떨어져 올라가는 불꽃 끝 */}
          <path className="mvf-lick mvf-lick-1" fill="#ff9a3a"
            d="M1543 452 C1540 444 1545 438 1548 428 C1552 438 1556 444 1553 452 C1551 456 1545 456 1543 452 Z" />
          <path className="mvf-lick mvf-lick-2" fill="#ffb24a"
            d="M1560 462 C1558 456 1561 452 1563 445 C1566 452 1569 456 1567 462 C1565 465 1561 465 1560 462 Z" />

          {/* 바깥 불꽃 — 혀 세 가닥이 서로 다른 박자로 흔들린다 */}
          <path className="mvf-tongue mvf-t-left" fill="url(#mvf-outer-g)"
            d="M1510 524 C1502 506 1512 492 1518 480 C1522 472 1522 466 1524 458 C1532 470 1540 484 1544 498 C1547 510 1545 518 1542 524 Z" />
          <path className="mvf-tongue mvf-t-right" fill="url(#mvf-outer-g)"
            d="M1554 526 C1550 512 1556 498 1562 488 C1567 480 1570 474 1572 466 C1580 478 1590 492 1590 508 C1590 516 1587 522 1584 526 Z" />
          <path className="mvf-tongue mvf-t-main" fill="url(#mvf-outer-g)"
            d="M1522 525 C1512 502 1524 482 1534 466 C1541 455 1547 444 1550 430 C1556 446 1565 458 1571 472 C1580 492 1582 510 1574 525 Z" />

          {/* 가운데 노란 불꽃 */}
          <path className="mvf-tongue mvf-t-mid" fill="url(#mvf-mid-g)"
            d="M1530 525 C1523 508 1531 492 1538 480 C1543 471 1547 463 1549 452 C1554 465 1560 474 1564 486 C1570 502 1570 514 1565 525 Z" />

          {/* 속불 */}
          <path className="mvf-tongue mvf-t-core" fill="url(#mvf-core-g)"
            d="M1537 525 C1533 514 1538 503 1542 495 C1545 489 1547 484 1548 477 C1552 486 1556 493 1558 502 C1561 512 1560 519 1557 525 Z" />

          {/* 불티 */}
          <circle className="mvf-spark mvf-spark-1" cx="1540" cy="470" r="3.4" />
          <circle className="mvf-spark mvf-spark-2" cx="1556" cy="462" r="2.8" />
          <circle className="mvf-spark mvf-spark-3" cx="1548" cy="476" r="3.8" />
          <circle className="mvf-spark mvf-spark-4" cx="1564" cy="480" r="3" />
          <circle className="mvf-spark mvf-spark-5" cx="1532" cy="484" r="2.6" />
        </svg>
      </div>
    </div>
  )
}
