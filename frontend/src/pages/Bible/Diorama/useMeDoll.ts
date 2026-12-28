// 내 인형의 옷 색 — 예전에 골라 둔 색이 있으면 그대로 쓴다.
import { safeStorage } from '../../../utils/safeStorage'

const ME_ROBE_KEY = 'diorama-me-robe-v1'
const ROBES = ['#3182f6', '#e0655a', '#3fa37a', '#e2a93b', '#8b6fc9']

export const savedRobe = () => {
  const saved = safeStorage.get(ME_ROBE_KEY)
  return saved && ROBES.includes(saved) ? saved : ROBES[0]
}
