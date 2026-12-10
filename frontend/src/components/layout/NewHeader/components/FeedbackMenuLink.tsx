import { Link, useLocation } from 'react-router-dom'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { preloadRoute } from '../../../../utils/routePreload'
import { feedbackHref, isFeedbackCampaign } from '../../../../utils/feedbackContext'
import MenuTapLink from './MenuTapLink'

/* 전체 메뉴의 '의견 보내기' — 로그인한 사람에게만(결과를 알림으로 돌려줘야 해서).
   의견을 받는 한 달 동안은 눈에 띄는 띠, 그 뒤엔 설정 행과 같은 한 줄로 물러난다.
   보던 화면(pathname+search)을 ?from= 에 실어 가서 성도가 "어디서"를 적지 않아도 되게 한다. */
const FeedbackMenuLink = ({ tapOnly = false }: { tapOnly?: boolean }) => {
  const { t } = useLanguage()
  const location = useLocation()
  const to = feedbackHref(location.pathname, location.search)
  const NavLinkEl = tapOnly ? MenuTapLink : Link
  const warm = {
    onPointerEnter: () => void preloadRoute('/feedback'),
    onPointerDown: () => void preloadRoute('/feedback'),
  }

  if (!isFeedbackCampaign()) {
    return (
      <div className="px-3 lg:px-5 pt-2">
        <NavLinkEl
          to={to}
          {...warm}
          className="w-full flex items-center gap-2 px-3 py-3 lg:py-2.5 rounded-xl text-[14px] lg:text-[length:calc(15.5px*var(--mm,1))] font-medium text-gray-900 dark:text-white/85 hover:bg-gray-100/60 dark:hover:bg-white/[0.04] transition-colors"
        >
          <BubbleIcon className="w-[18px] h-[18px] text-ink-muted" />
          <span>{t('navFeedback')}</span>
        </NavLinkEl>
      </div>
    )
  }

  /* C2 한 줄 알약 — 질문 한 줄 + 파란 '알려주기'. 메뉴 폭을 다 채우지 않고 내용만큼만(inline-flex).
     알약 전체가 하나의 링크라 '알려주기'는 버튼 모양의 span(링크 안 button 금지). */
  return (
    <div className="px-4 lg:px-5 pt-3 pb-1">
      <NavLinkEl
        to={to}
        {...warm}
        className="group max-w-full inline-flex items-center gap-2.5 lg:gap-3 p-1.5 pl-2 rounded-[28px] bg-white dark:bg-white/[0.06] border border-[#d6e6fd] dark:border-white/[0.12] shadow-[0_2px_10px_rgba(49,130,246,0.08)] dark:shadow-none hover:border-brand dark:hover:border-brand transition-colors"
      >
        <span className="shrink-0 w-9 h-9 rounded-full bg-[var(--brand-soft-strong)] text-brand grid place-items-center">
          <BubbleIcon className="w-5 h-5" />
        </span>
        <span className="min-w-0 text-[15px] lg:text-[length:calc(16px*var(--mm,1))] font-bold tracking-[-0.3px] leading-snug text-ink-strong">
          {t('navFeedbackCampaign')}
        </span>
        <span className="shrink-0 inline-flex items-center min-h-[44px] px-4 lg:px-5 rounded-full bg-brand text-white text-[15px] lg:text-[length:calc(15px*var(--mm,1))] font-bold group-hover:brightness-110 transition-[filter]">
          {t('navFeedbackCampaignCta')}
        </span>
      </NavLinkEl>
    </div>
  )
}

/* 말풍선 안 느낌표 — 관리자 메뉴의 의견 데스크 아이콘과 같은 모양 */
const BubbleIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-4.2 3.3c-.5.4-.8.2-.8-.4V6.5Z" />
    <path d="M12 7.6v3.6" />
    <circle cx="12" cy="13.9" r="0.9" fill="currentColor" stroke="none" />
  </svg>
)

export default FeedbackMenuLink
