// /visit 별똥별(HeroWalk) → 성탄 트리(xmas/HeroXmasTree) 신호.
// 별똥별이 실제로 떨어지기 시작한 순간(CSS 애니메이션 시작 — 라이트·움직임 줄이기면 display:none 이라 안 옴)을 알린다.
// 트리는 이 시각 + METEOR_IMPACT_MS(문 앞 충돌)에 맞춰 지지직 불이 들어온다.

/** 충돌까지 — desktop.css .visit-hero-meteor 의 --meteor-cycle 16s × 13.75% (+ --meteor-delay 0s) 와 짝 */
export const METEOR_IMPACT_MS = 2200

let lastStart: number | null = null
const listeners = new Set<(at: number) => void>()

export function markMeteorStart() {
  const at = performance.now()
  lastStart = at
  listeners.forEach((fn) => fn(at))
}

export const lastMeteorStart = () => lastStart

export function onMeteorStart(fn: (at: number) => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
