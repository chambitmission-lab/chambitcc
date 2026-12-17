/* 쌓인 눈 기억 — 레일이 잠깐 내려갔다 다시 떠도(삽화 없는 화면 → 돌아옴) 이어서 보이게,
 * 그리고 눈이 그친 뒤 남은 눈을 천천히 녹이는 연출(thaw)이 이어받게 적어 둔다.
 * 엔진(railWeatherScene)은 궂은 날에만 받는 지연 청크라, 맑은 날에도 "남은 눈이 있나"를
 * 물어볼 수 있도록 이 작은 파일로 떼어 두었다. 메모리에만 둔다(새로고침하면 사라진다). */

export interface SnowMemory {
  ridges: Float32Array[]
  roof: number
  mbox: number
  at: number
}

const SNOW_MEMORY_MS = 1000 * 60 * 60 * 6
/* 이보다 얇으면 그려지지 않는다 — 남은 눈이 없는 것으로 친다 */
const SNOW_LEFT_MIN = 0.1

let memory: SnowMemory | null = null

export const readSnowMemory = (): SnowMemory | null =>
  memory && Date.now() - memory.at < SNOW_MEMORY_MS ? memory : null

export const saveSnowMemory = (m: Omit<SnowMemory, 'at'>) => {
  memory = { ...m, at: Date.now() }
}

export const clearSnowMemory = () => {
  memory = null
}

export const hasSnowLeft = (): boolean => {
  // 기억은 실제 눈 장면만 남긴다(잔설 장면은 남기지 않는다) — 잔설만 남았으면 thaw 가 곧바로 끝나고 잔설로 넘어간다
  const m = readSnowMemory()
  if (!m) return false
  let max = Math.max(m.roof, m.mbox)
  for (const d of m.ridges) for (let x = 0; x < d.length; x++) if (d[x] > max) max = d[x]
  return max > SNOW_LEFT_MIN
}

/* 겨울 잔설(2026-12-17 B안) — 12~2월에는 눈이 오지 않는 날에도 능선·지붕에 옅은 눈을 깔아 둔다.
 * 맑은 겨울날이 "빈 가지 + 낙엽 몇 장"뿐이라 가을처럼 보인다는 피드백.
 * 12월 첫 주에 서서히 들고 2월 마지막 주에 서서히 걷힌다. 0 이면 잔설 없음 */
export const WINTER_REST = 0.42
export const winterRestLevel = (date: Date): number => {
  const m = date.getMonth(), day = date.getDate()
  let k = 0
  if (m === 11) k = Math.min(1, day / 8)
  else if (m === 0) k = 1
  else if (m === 1) k = Math.min(1, Math.max(0, (29 - day) / 8))
  return Math.round(WINTER_REST * k * 100) / 100
}
