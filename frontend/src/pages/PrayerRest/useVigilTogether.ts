// 기도멍 "함께" — 서버 신호로 VigilTogether 를 채운다.
//
// 로그인 사용자는 전역 SSE 스트림의 `prayer_rest` 로 바로 받는다(연결이 늘지 않는다).
// 비로그인은 스트림이 없어 25초 조회의 "오늘 밤 기도 수"가 늘었을 때만 건너편 창이 밝아진다.
import { useEffect, useMemo, useState } from 'react'
import { leaveRestLight, sendRestBless, sendRestOffer, type RestSignal } from '../../api/prayerRest'
import { notificationStream } from '../../utils/notificationStream'
import { tokenStore } from '../../utils/tokenStore'
import type { VigilTogether } from './together'
import type { VigilState } from './useVigilPresence'

export const useVigilTogether = (vigil: VigilState, enabled = true): VigilTogether => {
  const loggedIn = !!tokenStore.getAccess()
  const [offerPulse, setOfferPulse] = useState(0)
  const [blessPulse, setBlessPulse] = useState(0)

  useEffect(() => {
    if (!enabled || !loggedIn) return
    return notificationStream.on('prayer_rest', (raw) => {
      try {
        const sig = JSON.parse(raw) as RestSignal
        if (sig.kind === 'offer') setOfferPulse((p) => p + 1)
        else if (sig.kind === 'bless') setBlessPulse((p) => p + 1)
      } catch {
        /* 깨진 신호는 무시 */
      }
    })
  }, [enabled, loggedIn])

  // 비로그인 — 조회할 때마다 기도 수가 늘었는지만 본다(들어온 순간의 수는 기준으로만 삼는다).
  // 받은 값에서 바로 이어지는 상태라 effect 가 아니라 렌더 중에 맞춘다
  const [seenOffers, setSeenOffers] = useState<number | null>(null)
  if (enabled && !loggedIn && vigil.ready && seenOffers !== vigil.offers) {
    setSeenOffers(vigil.offers)
    if (seenOffers != null && vigil.offers > seenOffers) setOfferPulse((p) => p + 1)
  }

  return useMemo<VigilTogether>(
    () => ({
      canAct: enabled && loggedIn,
      kept: vigil.kept,
      offerPulse,
      blessPulse,
      onOffer: () =>
        loggedIn
          ? sendRestOffer()
              .then((r) => r.count)
              .catch(() => null)
          : Promise.resolve(null),
      onBless: () => {
        if (loggedIn) void sendRestBless().catch(() => {})
      },
      onLeaveLight: () => {
        if (loggedIn) void leaveRestLight().catch(() => {})
      },
    }),
    [enabled, loggedIn, vigil.kept, offerPulse, blessPulse],
  )
}
