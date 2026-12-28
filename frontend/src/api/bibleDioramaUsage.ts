// 성경 속 그 자리(/bible/diorama) — 쓰임새 횟수. 몇 번 열고, 시작하고, 끝까지 듣고, 한 절을 담아 갔는지만 센다.
// 누가 봤는지는 보내지 않는다. 못 보내도 화면에는 아무 일 없다.
import { API_V1 } from '../config/api'
import { request } from './utils/request'

export type DioramaEvent = 'open' | 'start' | 'act' | 'give' | 'end' | 'card' | 'note'

export const countDiorama = (scene: string, event: DioramaEvent) => {
  try {
    void fetch(`${API_V1}/bible-diorama/events`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scene, event }),
    }).catch(() => {})
  } catch {
    // fetch 자체가 없는 환경 — 버린다
  }
}

// ── 쓰임새 보기 (관리자) ─────────────────────────────────────────
export type DioramaCounts = Record<DioramaEvent, number>

export interface DioramaStats {
  days: ({ day: string } & DioramaCounts)[]
  scenes: ({ scene: string } & DioramaCounts)[]
}

export const fetchDioramaStats = (days: number): Promise<DioramaStats> =>
  request<DioramaStats>(`${API_V1}/bible-diorama/stats`, { auth: 'required', query: { days }, errorMessage: '쓰임새를 불러오지 못했어요' })
