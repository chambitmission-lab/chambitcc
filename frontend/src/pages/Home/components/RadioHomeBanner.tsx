// 홈 성경 라디오 배너 — 새로 연 라디오(/bible/radio)를 성도분들께 알리는 기간 한정 입구.
// 반응을 보는 실험이라 SHOW_UNTIL 까지만 뜨고, 닫으면(X) 그 기기에선 다시 뜨지 않는다. 늘 있는 입구는 /bible 허브 타일.
// 들어온 길(home)을 함께 넘겨 관리자 쓰임새 화면(/admin/bible-radio)에서 배너 효과를 본다.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { computeAdventStart } from '../../../utils/churchCalendar'
import { getNaturalSeason } from '../../../utils/naturalSeason'
import { preloadRoute } from '../../../utils/routePreload'
import { safeStorage } from '../../../utils/safeStorage'

const PATH = '/bible/radio'
const DISMISS_KEY = 'radio-home-banner-dismissed'
/** 이 날부터는 배너를 내린다(2026-12-21 열고 3주) — 더 두려면 날짜만 민다 */
const SHOW_UNTIL = new Date(2027, 0, 11)

const RadioHomeBanner = () => {
  const navigate = useNavigate()
  const [dismissed, setDismissed] = useState(() => !!safeStorage.get(DISMISS_KEY))

  const now = new Date()
  if (dismissed || now >= SHOW_UNTIL) return null

  // 라디오 화면과 같은 참빛교회 계절·낮밤 사진의 작은 판
  const hour = now.getHours()
  const photo = `/images/visit/scene-${getNaturalSeason(now)}-${hour >= 7 && hour < 17 ? 'day' : 'night'}-stamp.webp`
  // 대림절 첫 주일 ~ 12월 31일엔 성탄 이야기 채널이 먼저 나온다(Radio/catalog.ts isAdventSeason 과 같은 기간)
  const advent = now >= computeAdventStart(now.getFullYear())
  const pre = () => void preloadRoute(PATH)

  return (
    <section className="px-4 pt-3">
      <div className="relative w-full rounded-2xl bg-[#0f1630] pl-3.5 pr-10 py-3.5 flex items-center gap-3 overflow-hidden transition-transform active:scale-[0.99]">
        <button
          type="button"
          onClick={() => navigate(PATH, { state: { from: 'home' } })}
          onMouseEnter={pre}
          onTouchStart={pre}
          className="absolute inset-0 rounded-2xl"
          aria-label="성경 라디오 열기"
        />
        <span className="relative shrink-0 w-[52px] h-[52px] rounded-2xl overflow-hidden bg-[#0a1024] pointer-events-none">
          <img src={photo} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
          <span className="absolute left-1 top-1 w-2.5 h-2.5 rounded-full bg-[#ff4b3e] ring-2 ring-[#0f1630] animate-pulse" />
        </span>
        <div className="min-w-0 flex-1 pointer-events-none">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-[11px] font-bold tracking-[0.04em] text-[#ffd98a]">참빛 성경 라디오</span>
            <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-white/[0.14] text-white">새로 열렸어요</span>
          </div>
          <p className="text-[15px] font-bold text-white truncate">{advent ? '성탄 이야기, 틀기만 하세요' : '뭐 읽을지 고민 말고, 틀기만 하세요'}</p>
          <p className="text-[12.5px] text-white/75 mt-0.5 truncate">누르면 바로 말씀을 들려드려요</p>
        </div>
        <button
          type="button"
          className="absolute right-2 top-2 w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10"
          aria-label="라디오 안내 닫기"
          onClick={() => {
            safeStorage.set(DISMISS_KEY, '1')
            setDismissed(true)
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </section>
  )
}

export default RadioHomeBanner
