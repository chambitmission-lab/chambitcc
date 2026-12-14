import { useLanguage } from '../../../../contexts/LanguageContext'
import { openInstallSheet } from '../../../../utils/installNudge'
import { isStandalonePWA } from '../../../../utils/pwa'
import { place } from '../../../common/installNudge/copy'
import { MENU_CLOSE_EVENT } from '../hooks/useMenuState'

/* 전체 메뉴의 '홈 화면에 두기' — 설치 말풍선을 놓쳤거나 앱을 지웠다 다시 까는 사람이 언제든 누를 수 있는 고정 자리.
   말풍선과 달리 쉬는 기간·방문 날 수와 무관하게 늘 보이고, 이미 홈 화면 앱으로 열었을 때만 숨는다.
   설치 신호가 없는 브라우저에서는 시트가 브라우저 메뉴로 가는 길을 안내한다(InstallSheet manual). */
const InstallMenuLink = () => {
  const { t } = useLanguage()
  if (isStandalonePWA()) return null

  const open = () => {
    // 메뉴 닫기와 시트 열기를 같은 틱에 — 뒤로가기 엔트리를 시트가 그대로 물려받는다(useModalBackButton)
    window.dispatchEvent(new Event(MENU_CLOSE_EVENT))
    openInstallSheet('general')
  }

  return (
    <div className="px-3 lg:px-5 pt-2">
      <button
        type="button"
        onClick={open}
        className="w-full flex items-center gap-2 px-3 py-3 lg:py-2.5 rounded-xl text-left text-[14px] lg:text-[length:calc(15.5px*var(--mm,1))] font-medium text-gray-900 dark:text-white/85 hover:bg-gray-100/60 dark:hover:bg-white/[0.04] transition-colors"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-[18px] h-[18px] text-ink-muted"
          aria-hidden
        >
          <rect x="6" y="3" width="12" height="18" rx="3" />
          <path d="M12 8v6" />
          <path d="M9.5 11.5 12 14l2.5-2.5" />
        </svg>
        <span>{place(t('navInstall'))}</span>
      </button>
    </div>
  )
}

export default InstallMenuLink
