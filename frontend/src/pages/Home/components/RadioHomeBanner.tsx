// 홈 성경 라디오 배너 — 새로 연 라디오(/bible/radio)를 성도분들께 알리는 기간 한정 입구.
// 반응을 보는 실험이라 SHOW_UNTIL 까지만 뜨고, 닫으면(X) 그 기기에선 다시 뜨지 않는다. 늘 있는 입구는 /bible 허브 타일.
// 들어온 길(home)을 함께 넘겨 관리자 쓰임새 화면(/admin/bible-radio)에서 배너 효과를 본다.
// 카드(RadioHomeCard)는 라디오 편성표를 읽어 무겁다 — 여기선 띄울지만 정하고 카드는 따로 받는다.
import { lazy, Suspense, useState } from 'react'
import { safeStorage } from '../../../utils/safeStorage'

const RadioHomeCard = lazy(() => import('./RadioHomeCard'))

/** v2 — 2026-12-26 라디오 사진 카드로 바꾸며 예전 배너를 닫은 분께도 한 번 다시 보인다 */
const DISMISS_KEY = 'radio-home-banner-dismissed-v2'
/** 이 날부터는 배너를 내린다(1월 31일까지 보인다) — 더 두려면 날짜만 민다 */
const SHOW_UNTIL = new Date(2027, 1, 1)

const RadioHomeBanner = () => {
  const [dismissed, setDismissed] = useState(() => !!safeStorage.get(DISMISS_KEY))
  if (dismissed || new Date() >= SHOW_UNTIL) return null

  return (
    <section className="px-4 pt-3" aria-label="성경 라디오">
      {/* 카드가 오기 전에도 같은 비율의 자리를 잡아 아래 목록이 밀리지 않게 한다 */}
      <Suspense fallback={<div className="aspect-[1200/514] rounded-[18px] bg-[#b4d0e5] dark:bg-[#07142e]" />}>
        <RadioHomeCard
          onClose={() => {
            safeStorage.set(DISMISS_KEY, '1')
            setDismissed(true)
          }}
        />
      </Suspense>
    </section>
  )
}

export default RadioHomeBanner
