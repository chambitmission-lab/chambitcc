// 명단 투표 실시간 — 명단 투표자는 로그인 알림 스트림이 없으므로 공동의회 채널 하나(/elections/guest/stream)를 듣는다.
//
// 신호를 캐시에 옮기는 일은 utils/electionGuestLiveSync 가 하고, 여기는 연결을 지키는 일만 한다:
// 끊기면 지수 백오프로 다시 붙고(최대 15초), 그동안은 조회 훅의 15초 폴링이 안전망이다.
import { useEffect } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { VOTE_PASS_HEADER } from '../../api/electionGuest'
import { streamSSE } from '../../api/sse'
import { API_V1 } from '../../config/api'
import { GUEST_SPREAD_MS, applyGuestUpdate } from '../../utils/electionGuestLiveSync'
import { votePass } from '../../utils/votePass'
import { guestKeys } from './keys'

let streamConnected = false

/** 조회 훅의 안전망 폴링 주기 — 채널이 붙어 있으면 느리게(2분), 끊긴 동안은 15초 */
export const guestSafetyPoll = (): number => (streamConnected ? 1000 * 60 * 2 : 1000 * 15)

/** 같은 순간 600명이 다시 받지 않게 windowMs 안에서 흩뜨린다. null 이면 다시 받지 않는다 */
const refetchSpread = (qc: QueryClient, windowMs: number | null) => {
  if (windowMs == null) return
  window.setTimeout(() => void qc.invalidateQueries({ queryKey: guestKeys.all }), Math.random() * windowMs)
}

/** 입장한 휴대폰이 공동의회 채널을 듣는다 — 화면이 떠 있는 동안만 */
export const useGuestLive = (enabled: boolean) => {
  const qc = useQueryClient()
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let retryMs = 3000
    let stopped = false
    let everConnected = false
    // LTE 로 투표한다 — 화면을 껐다 켜거나 기지국이 바뀌면 연결이 끊긴다. 다시 보이는 순간 기다리지 않고
    // 바로 붙고(기다리던 백오프를 깨운다), 그동안 놓친 상태도 맞춘다
    let wake: (() => void) | null = null
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      retryMs = 3000
      wake?.()
      void qc.invalidateQueries({ queryKey: guestKeys.all })
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)

    const loop = async () => {
      while (!stopped) {
        const pass = votePass.get()
        if (!pass) return
        try {
          await streamSSE(
            `${API_V1}/elections/guest/stream`,
            { signal: controller.signal, anonymous: true, headers: { [VOTE_PASS_HEADER]: pass.token } },
            (event, data) => {
              if (event === 'connected') {
                streamConnected = true
                retryMs = 3000
                // 끊긴 사이 놓친 신호가 있을 수 있다 — 다시 붙으면 한 번 맞춘다
                if (everConnected) refetchSpread(qc, GUEST_SPREAD_MS)
                everConnected = true
              } else if (event === 'election_update') {
                refetchSpread(qc, applyGuestUpdate(qc, data))
              } else if (event === 'resync') {
                refetchSpread(qc, GUEST_SPREAD_MS)
              }
            },
          )
        } catch {
          if (controller.signal.aborted) return
        }
        streamConnected = false
        if (stopped) return
        await new Promise<void>((r) => {
          const id = window.setTimeout(r, Math.round(retryMs * (0.5 + Math.random())))
          wake = () => {
            window.clearTimeout(id)
            r()
          }
        })
        wake = null
        // 투표 중엔 오래 기다리면 안 된다 — 최대 15초 (그 사이는 15초 폴링이 안전망)
        retryMs = Math.min(retryMs * 2, 15_000)
      }
    }
    void loop()
    return () => {
      stopped = true
      streamConnected = false
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      wake?.()
      controller.abort()
    }
  }, [enabled, qc])
}
