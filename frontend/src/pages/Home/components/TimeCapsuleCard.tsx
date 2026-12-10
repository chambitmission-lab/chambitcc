// 홈 타임캡슐 진입 카드 — 편지를 흘리며 시간을 건너 달리는 배달부 양
// 단순 링크가 아니라 내 캡슐 상태를 반영한 살아있는 문구를 보여준다:
//   도착한 캡슐이 있으면 → "도착한 캡슐 N개" (가장 강한 훅)
//   봉인 중이면        → 가장 가까운 개봉일 D-day
//   없으면             → 첫 봉인을 권하는 기본 카피
// 문구는 한 줄에서 끝나야 한다 — 두 줄이 되면 카드가 자라고, 높이맞춤인 삽화도 같이 커진다.
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMyCapsules } from '../../../hooks/useTimeCapsule'
import { isAuthenticated } from '../../../utils/auth'
import { daysUntil } from '../../Capsule/capsuleDates'
import { useThemeArt } from '../../../hooks/useThemeArt'
import { CAPSULE_HERO, CAPSULE_HOME_BANNER, warmPair } from '../../../utils/themeAssets'
import { preloadBudget, scheduleAfterFirstScreen } from '../../../utils/idlePreload'
import { preloadRoute } from '../../../utils/routePreload'
import { useLanguage } from '../../../contexts/LanguageContext'
import './TimeCapsuleCard.css'

const TimeCapsuleCard = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { data } = useMyCapsules(isAuthenticated())

  // 브라우저는 지금 매칭되는 한 장만 받는다(.tc-card__art / html:not(.dark) .tc-card__art).
  // 테마를 토글하는 순간 반대 테마 파일을 맨땅에서 받기 시작해 카드가 그라데이션만 남으므로,
  // 현재 테마가 그려진 뒤 유휴 시간에 반대 테마도 데워 둔다 (themeAssets.ts)
  useThemeArt(CAPSULE_HOME_BANNER)
  // 이 카드가 /capsule 로 들어가는 길목이다. 히어로 삽화도 CSS 배경이라 화면이 그려진 뒤에야
  // 요청이 나가므로 첫 화면이 끝난 유휴 시간에 미리 데운다 — 절약 모드·2G 에선 받지 않는다.
  // 페이지 청크(JS+CSS)도 같이 받는다: 라우터는 화면 전환을 startTransition 으로 돌려
  // 청크가 올 때까지 홈을 붙잡고 있으므로, 안 받아 두면 탭한 뒤 한 박자 멈췄다가 넘어간다
  useEffect(() => {
    if (preloadBudget() === 'none') return
    return scheduleAfterFirstScreen(() => {
      void warmPair(CAPSULE_HERO)
      void preloadRoute('/capsule')
    })
  }, [])

  // 내가 열 수 있는데 아직 안 연 캡슐 (보낸 사람 재열람은 제외).
  // 캡슐함은 한 페이지씩 오므로 목록을 세면 안 된다 — 서버가 준 총계를 쓴다.
  const unopened = data?.unreadTotal ?? 0
  // sealed는 open_at 오름차순 — 첫 항목이 가장 가까운 개봉일
  const nextSealed = data?.sealed[0] ?? null

  // 상태 줄 = 숫자만 크게(2026-11-27 S3안). 점·색 글씨·알약 없이 숫자 하나가 상태를 말한다.
  // 항목 단위로만 줄바꿈된다 — 숫자 묶음과 개봉일 이름(open_label, 길 수 있음)을 따로 둔다
  let status: React.ReactNode
  if (unopened > 0) {
    status = (
      <span className="tc-card__status tc-card__status--arrived">
        <span>
          {t('homeCapsuleWaitingPre')}<strong className="tc-card__num">{unopened}</strong>{t('homeCapsuleWaitingPost')}
        </span>
      </span>
    )
  } else if (nextSealed) {
    const days = daysUntil(nextSealed.open_at)
    status = (
      <span className="tc-card__status tc-card__status--sealed">
        {days > 0 ? (
          <span>
            {t('homeCapsuleDaysPre')}<strong className="tc-card__num">{days}</strong>{t('homeCapsuleDaysPost')}
          </span>
        ) : (
          <span>{t('homeCapsuleOpensToday')}</span>
        )}
        {nextSealed.open_label ? (
          <span className="tc-card__when">· {nextSealed.open_label}</span>
        ) : null}
      </span>
    )
  } else {
    status = <span className="tc-card__status">{t('homeCapsuleEmpty')}</span>
  }

  return (
    <section className="px-4 mt-3">
      <button
        type="button"
        onClick={() => navigate('/capsule')}
        onMouseEnter={() => void preloadRoute('/capsule')}
        onTouchStart={() => void preloadRoute('/capsule')}
        className="tc-card"
      >
        <span className="tc-card__milkyway" aria-hidden />
        <span className="tc-card__stars" aria-hidden />
        <span className="tc-card__meteor" aria-hidden />
        {/* 삽화 — 별 레이어 위, 본문 아래. 오른쪽 끝은 화살표 버튼 자리로 비어 있다 */}
        <span className="tc-card__art" aria-hidden />
        <span className="tc-card__body">
          <span className="tc-card__label">{t('homeCapsuleLabel')}</span>
          <span className="tc-card__title">
            {t('homeCapsuleTitle1')}
            <br />
            <span className="tc-card__title-main">
              {t('homeCapsuleTitle2Pre')}<em>{t('homeCapsuleTitle2Em')}</em>
            </span>
          </span>
          {status}
        </span>

        <span className="tc-card__go" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M5 12h13M12.5 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>
    </section>
  )
}

export default TimeCapsuleCard
