import { useLocation, useNavigate } from 'react-router-dom'
import { useSurveys } from '../../hooks/useSurvey'
import { tokenStore } from '../../utils/tokenStore'
import './floorsCompare.css'

// 층별 안내 개편 비교(2026-12 시범) — 새 화면 '빛의 엘리베이터'(/floors)와 예전 화면(/floors/classic)을
// 오가며 성도가 고르게 한다. 첫 화면 비교(pages/Landing/components/LandingCompare.tsx)와 같은 문법.
// 의견 수렴이 끝나면 이 파일·classic 폴더·/floors/classic 라우트를 함께 정리한다.
//
// 의견은 기존 설문으로 받는다 — 제목에 이 말이 든 진행 중 설문이 있으면 그리로, 없으면 설문 목록으로
// (설문 id 를 코드에 박지 않기 위함)
const FEEDBACK_KEYWORD = '층별 안내'

export type FloorsVariant = 'new' | 'classic'

const OTHER: Record<FloorsVariant, string> = { new: '/floors/classic', classic: '/floors' }

// 보던 층(?f=)을 그대로 들고 건너간다 — 같은 층끼리 바로 비교되게
const useGoOther = (variant: FloorsVariant) => {
  const navigate = useNavigate()
  const { search } = useLocation()
  return () => navigate(`${OTHER[variant]}${search}`)
}

/** 맨 위 안내 띠 — 새 화면엔 '예전 화면과 비교', 예전 화면엔 '새 화면 보기' */
export const CompareNotice = ({ variant, ko }: { variant: FloorsVariant; ko: boolean }) => {
  const goOther = useGoOther(variant)
  const isNew = variant === 'new'
  return (
    <button type="button" className="flx-notice" onClick={goOther}>
      <span className="flx-badge">{isNew ? (ko ? '시범 운영' : 'Beta') : ko ? '예전 화면' : 'Classic'}</span>
      <span className="flx-text">
        {isNew
          ? ko
            ? '새로 바뀐 층별 안내예요. 예전 화면과 비교해 보세요'
            : 'This is our new floor guide. Compare it with the old one'
          : ko
            ? '개편 전 층별 안내를 보고 계세요'
            : "You're viewing the previous floor guide"}
      </span>
      <span className="flx-go" aria-hidden="true">
        {isNew ? (ko ? '← 예전 화면' : '← Old page') : ko ? '새 화면 →' : 'New page →'}
      </span>
    </button>
  )
}

/** 화면 아래 의견 카드 — 설문은 로그인 성도만 참여하므로 로그인했을 때만 보인다 */
export const CompareFeedback = ({ variant, ko }: { variant: FloorsVariant; ko: boolean }) => {
  const navigate = useNavigate()
  const goOther = useGoOther(variant)
  const loggedIn = !!tokenStore.getAccess()
  const { data: surveys } = useSurveys(loggedIn)
  if (!loggedIn) return null
  const survey = surveys?.find((s) => s.status === 'open' && s.title.includes(FEEDBACK_KEYWORD))
  const isNew = variant === 'new'
  return (
    <section className="flx-feedback">
      <div className="min-w-0">
        <h2>{ko ? '두 층별 안내, 어느 쪽이 좋으세요?' : 'Which floor guide do you prefer?'}</h2>
        <p>
          {ko
            ? '처음 오신 분이 교회 안을 찾을 때 보는 화면이에요. 새 화면과 예전 화면을 모두 보시고 의견을 남겨 주세요. 여러분의 의견으로 층별 안내를 정합니다.'
            : 'This is what newcomers use to find their way around. Look at both and tell us what you think — your votes decide.'}
        </p>
      </div>
      <div className="flx-actions">
        <button type="button" className="flx-btn is-solid" onClick={() => navigate(survey ? `/survey/${survey.id}` : '/survey')}>
          {ko ? '의견 남기기' : 'Share feedback'}
        </button>
        <button type="button" className="flx-btn" onClick={goOther}>
          {isNew ? (ko ? '예전 화면 보기' : 'See old page') : ko ? '새 화면 보기' : 'See new page'}
        </button>
      </div>
    </section>
  )
}
