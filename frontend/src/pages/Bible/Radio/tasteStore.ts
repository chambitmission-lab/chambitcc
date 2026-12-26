// 성경 라디오 취향 보관 — 라디오 화면과 홈 배너가 같은 취향으로 첫 토막을 고르게 한곳에서 읽는다
import { safeStorage } from '../../../utils/safeStorage'
import { reviveTaste, type Taste } from './tuner'

// v2 — 편성이 장에서 장면 토막으로 바뀌어 묶음 안 자리(pos)가 달라졌다. 갈래 취향(like)만 v1 에서 물려받는다
export const TASTE_KEY = 'chambit:bible-radio-taste-v2'
const TASTE_KEY_V1 = 'chambit:bible-radio-taste-v1'
export const loadTaste = (): Taste => {
  const saved = safeStorage.getJson(TASTE_KEY)
  if (saved) return reviveTaste(saved)
  const old = safeStorage.getJson(TASTE_KEY_V1) as { like?: unknown } | undefined
  return reviveTaste(old && typeof old === 'object' ? { like: old.like } : null)
}
