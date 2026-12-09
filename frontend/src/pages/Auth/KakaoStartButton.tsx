// "카카오로 시작하기" — 로그인·회원가입 화면의 제출 버튼 아래.
// 백엔드에 카카오 키가 설정돼 있을 때만 그린다(없으면 아무것도 그리지 않아 화면이 예전 그대로다).
// 색은 카카오 브랜드 가이드 고정값(노랑 #FEE500 위 검은 말풍선) — 다크에서도 바꾸지 않는다.
import { useLanguage } from '../../contexts/LanguageContext'
import { startKakaoAuth } from '../../utils/kakaoLogin'
import KakaoIcon from '../../components/icons/KakaoIcon'
import { useSocialProviders } from './useSocialProviders'

const KakaoStartButton = ({ disabled = false }: { disabled?: boolean }) => {
  const { t } = useLanguage()
  // 매번 새로 묻되 지난번 앱 키로 먼저 그린다 (useSocialProviders)
  const { data } = useSocialProviders()
  const clientId = data?.kakao?.client_id
  if (!clientId) return null

  return (
    <>
      <div className="auth-or" aria-hidden="true">
        <span>{t('kakaoOr')}</span>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => startKakaoAuth('login', clientId)}
        className="auth-kakao w-full h-[52px] flex items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold active:scale-[0.98] transition-transform duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100"
      >
        <KakaoIcon size={19} />
        {t('kakaoStart')}
      </button>
    </>
  )
}

export default KakaoStartButton
