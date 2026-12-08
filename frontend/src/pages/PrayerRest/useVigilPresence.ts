// 함께 깨어 있는 창 — 25초 하트비트로 내 창을 켜 두고, 응답으로 전체 수를 받는다.
// 화면이 가려지면 끄고(다른 사람 화면에서 창이 꺼진다), 돌아오면 다시 켠다.
import { useEffect, useState } from 'react'
import { getRestPresence, leaveRest, sendRestHeartbeat, type RestSignal } from '../../api/prayerRest'
import { notificationStream } from '../../utils/notificationStream'
import { tokenStore } from '../../utils/tokenStore'

const HEARTBEAT_MS = 25_000

export interface VigilState {
  /** 나를 뺀 다른 사람 수 */
  others: number
  /** 내 촛불이 켜져 있는지 (비로그인은 false) */
  mine: boolean
  /** 먼저 다녀간 사람이 켜두고 간 불 수 */
  kept: number
  /** 오늘 밤 이 창가에서 올라간 기도 수 */
  offers: number
  /** 서버 응답을 한 번이라도 받았는지 — 받기 전의 0 을 "아무도 없다"로 읽지 않게 */
  ready: boolean
}

/** 로컬 시연용 — dev 서버에서만 ?candles=N 으로 다른 사람 촛불을 흉내 낸다 */
const demoOthers = (): number | null => {
  if (!import.meta.env.DEV) return null
  const raw = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('candles')
  const n = raw == null ? NaN : Number(raw)
  return Number.isFinite(n) && n >= 0 ? Math.min(40, Math.floor(n)) : null
}

export const useVigilPresence = (enabled = true): VigilState => {
  const [state, setState] = useState<VigilState>({ others: 0, mine: false, kept: 0, offers: 0, ready: false })

  useEffect(() => {
    // 시안 미리보기는 사람 수를 직접 넣는다 — 운영 서버에 하트비트를 보내지 않는다
    if (!enabled) return
    const demo = demoOthers()
    const loggedIn = !!tokenStore.getAccess()
    let alive = true
    let timer: number | undefined

    const apply = (total: number, meIncluded: boolean, kept = 0, offers = 0) => {
      if (!alive) return
      const others = Math.max(0, total - (meIncluded ? 1 : 0))
      setState({ others: demo ?? others, mine: meIncluded, kept, offers, ready: true })
    }

    const beat = () => {
      const p = loggedIn ? sendRestHeartbeat() : getRestPresence()
      p.then((r) => apply(r.total, r.me_included, r.kept ?? 0, r.offers ?? 0)).catch(() => {
        if (demo != null) apply(demo + (loggedIn ? 1 : 0), loggedIn)
      })
    }

    const start = () => {
      beat()
      window.clearInterval(timer)
      timer = window.setInterval(beat, HEARTBEAT_MS)
    }
    const stop = () => {
      window.clearInterval(timer)
      if (loggedIn) void leaveRest().catch(() => {})
    }
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop())

    // 누가 들어오거나 나가면 서버가 사람 수를 바로 알려 준다 — 건너편 창이 25초를 기다리지 않고 켜지고 꺼진다
    const offStream = loggedIn
      ? notificationStream.on('prayer_rest', (raw) => {
          try {
            const sig = JSON.parse(raw) as RestSignal
            if (sig.kind !== 'presence' || !alive || demo != null) return
            setState((s) => (s.mine ? { ...s, others: Math.max(0, sig.total - 1) } : s))
          } catch {
            /* 깨진 신호는 무시 — 다음 하트비트가 바로잡는다 */
          }
        })
      : null

    start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', stop)
    return () => {
      alive = false
      offStream?.()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [enabled])

  return state
}
