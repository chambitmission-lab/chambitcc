/** 배열에서 무작위 하나. 빈 배열이면 undefined. */
export const pickRandom = <T>(items: readonly T[]): T | undefined =>
  items.length ? items[Math.floor(Math.random() * items.length)] : undefined

/** Fisher–Yates 셔플. 원본은 건드리지 않고 새 배열을 돌려준다. */
export const shuffle = <T>(items: readonly T[]): T[] => {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * 시드 고정 난수(mulberry32) — 같은 seed 면 늘 같은 수열. 리렌더에도 자리·모양이 바뀌면 안 되는
 * 연출(빗줄기·나무·눈)과, 같은 판을 다시 만들 수 있어야 하는 게임에 쓴다.
 */
export const mulberry32 = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
