// 카카오 동의 화면에서 돌아오는 자리 (/oauth/kakao?code=…&state=…)
//
//  - 로그인 화면에서 시작(login): 연결된 회원이면 바로 로그인.
//    처음 보는 카카오 계정이면 계정을 만들지 않고 먼저 묻는다 —
//      "처음이에요"          → 이름만 받아 새로 가입
//      "이미 아이디가 있어요" → 아이디·비밀번호를 한 번 확인하고 그 계정에 카카오 연결
//    묻지 않고 만들면 기존 성도에게 계정이 둘 생겨 읽기 기록·칭호가 갈라진다.
//  - 계정 설정에서 시작(link): 지금 로그인된 계정에 카카오를 연결하고 설정으로 돌아간다.
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLanguage } from '../../contexts/LanguageContext'
import { getSignupPolicy } from '../../api/auth'
import {
  getSocialReason,
  kakaoLink,
  kakaoLogin,
  socialLinkExisting,
  socialSignup,
  type SocialLoginResult,
} from '../../api/socialAuth'
import { isApiError } from '../../api/utils/request'
import { accountKeys, authKeys } from '../../hooks/queryKeys'
import { consumeKakaoAuth, kakaoRedirectUri } from '../../utils/kakaoLogin'
import { tokenStore } from '../../utils/tokenStore'
import { showToast } from '../../utils/toast'
import { loadHome } from '../../utils/homeChunk'
import { EyeIcon, StatusIcon } from './AuthIcons'
import { useCapsLock } from './useCapsLock'
import { completeLogin } from './completeLogin'
import { loginErrorNotice } from './loginError'
import { AUTH_SUBMIT_CLASS, FULL_NAME_MAX_LENGTH } from './authShared'
import { ConsentChecklist } from '../../components/consent/ConsentChecklist'
import { allAgreed } from '../../components/consent/consentState'
import { consentPayload } from '../../content/legal/legal'
import { initialSignupConsent } from './signupConsent'
import './AuthForm.css'

/* 인가 코드는 한 번만 쓸 수 있다 — StrictMode 가 effect 를 두 번 돌려도 서버에는 한 번만 보낸다 */
const handledCodes = new Set<string>()

// consent: '처음이에요' 뒤 이름을 묻기 전에 약관 동의 (가입 화면에서 이미 동의했으면 체크된 채로 뜬다)
type Step = 'working' | 'choose' | 'consent' | 'signup' | 'link' | 'error'

const KakaoCallback = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t, language } = useLanguage()
  const [searchParams] = useSearchParams()

  const [step, setStep] = useState<Step>('working')
  const [signupToken, setSignupToken] = useState('')
  const [fatal, setFatal] = useState('')

  const [consent, setConsent] = useState(initialSignupConsent)
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [errorTone, setErrorTone] = useState<'error' | 'info'>('error')
  const [submitting, setSubmitting] = useState(false)
  const submitRef = useRef<HTMLButtonElement>(null)
  /* 코드 처리가 시작됐는가 — 주소에서 코드를 걷어낸 뒤 effect 가 다시 돌 때 로그인으로 튕기지 않게 한다 */
  const startedRef = useRef(false)
  const { capsOn, capsLockProps } = useCapsLock()

  // 가입 승인제 — "처음이에요"를 고르기 전에 미리 알려준다 (회원가입 화면과 같은 안내)
  const { data: signupPolicy } = useQuery({
    queryKey: authKeys.signupPolicy(),
    queryFn: getSignupPolicy,
    staleTime: Infinity,
    retry: false,
  })

  /** 로그인 성공 — 아이디 로그인과 같은 마무리(세션·캐시·마중 연출) */
  const finishLogin = (data: SocialLoginResult) => {
    if (!data.access_token) {
      setFatal(t('kakaoFailed'))
      setStep('error')
      return
    }
    completeLogin({
      data: { ...data, access_token: data.access_token },
      fallbackUsername: data.username || '',
      queryClient,
      navigate,
      language,
      originEl: submitRef.current,
    })
  }

  useEffect(() => {
    const code = searchParams.get('code')
    const denied = searchParams.get('error')

    // 주소에 코드가 없다 — 새로고침했거나 주소를 직접 열었다. 진행 중인 단계가 없으면 로그인으로.
    if (!code && !denied) {
      if (!startedRef.current) navigate('/login', { replace: true })
      return
    }
    const key = code ?? `denied:${searchParams.get('state') ?? ''}`
    startedRef.current = true
    if (handledCodes.has(key)) return
    handledCodes.add(key)

    const intent = consumeKakaoAuth(searchParams.get('state'))
    const fail = (message: string) => {
      setFatal(message)
      setStep('error')
    }

    // 동의 화면에서 "취소" — 조용히 떠난 자리로 돌려보낸다
    if (denied || !code) {
      navigate(intent === 'link' ? '/account' : '/login', { replace: true })
      return
    }
    // 내가 보낸 요청이 아니다(남이 만든 링크·10분 초과) — 코드를 서버로 보내지 않는다
    if (!intent) {
      fail(t('kakaoFailed'))
      return
    }

    const redirectUri = kakaoRedirectUri()

    if (intent === 'link') {
      if (!tokenStore.getAccess()) {
        fail(t('kakaoLinkLoginRequired'))
        return
      }
      kakaoLink(code, redirectUri)
        .then((status) => {
          queryClient.setQueryData(accountKeys.socialStatus(), status)
          showToast(t('kakaoLinked'), 'success')
        })
        .catch((err: unknown) => {
          const reason = getSocialReason(err)
          showToast(
            t(reason === 'taken' ? 'kakaoTaken' : reason === 'already_linked' ? 'kakaoAlreadyLinked' : 'kakaoFailed'),
            'error'
          )
        })
        .finally(() => navigate('/account', { replace: true }))
      return
    }

    // 대부분은 곧바로 로그인된다 — 서버가 카카오에 확인하는 동안 홈 청크를 미리 받는다
    // (completeLogin 도 같은 import() 를 부르므로 한 번만 받는다)
    void loadHome().catch(() => {})
    kakaoLogin(code, redirectUri)
      .then((data) => {
        if (data.status === 'needs_signup' && data.signup_token) {
          setSignupToken(data.signup_token)
          setStep('choose')
          // 한 번 쓴 코드를 주소에서 걷는다 — 여기서 새로고침해도 죽은 코드를 다시 보내지 않는다
          navigate('/oauth/kakao', { replace: true })
          return
        }
        finishLogin(data)
      })
      .catch((err: unknown) => {
        // 승인 대기·거절·정지 — 아이디 로그인과 같은 안내
        fail(isApiError(err, 403) ? loginErrorNotice(err, t).message : t('kakaoFailed'))
      })
    // 주소의 코드가 바뀔 때만 다시 본다 — 나머지는 한 번 처리하면 끝나는 값들
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  /** 가입 토큰이 만료됐거나(15분) 그 사이 카카오가 다른 계정에 붙었다 — 처음부터 다시 */
  const failIfTokenDead = (err: unknown): boolean => {
    const reason = getSocialReason(err)
    if (!reason) return false
    setFatal(t(reason === 'expired' ? 'kakaoExpired' : reason === 'taken' ? 'kakaoTaken' : 'kakaoAlreadyLinked'))
    setStep('error')
    return true
  }

  const nameLength = Array.from(fullName.trim()).length
  const nameTooLong = nameLength > FULL_NAME_MAX_LENGTH

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nameLength || nameTooLong || submitting) return
    setSubmitting(true)
    setError('')
    try {
      const data = await socialSignup(signupToken, fullName.trim(), consentPayload())
      if (data.status === 'pending') {
        // 가입 승인제 — 회원가입 화면과 같은 안내로 로그인 화면에 내려놓는다
        showToast(t('registerSuccessPending'), 'info')
        navigate('/login', { replace: true })
        return
      }
      finishLogin(data)
    } catch (err) {
      if (failIfTokenDead(err)) return
      // 이름 규칙·중복은 서버 문구를 그대로 (회원가입 화면과 같은 방식)
      setErrorTone('error')
      setError(err instanceof Error && err.message !== 'SOCIAL_FAILED' ? err.message : t('registerFailed'))
      setSubmitting(false)
    }
  }

  const handleLinkExisting = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    setErrorTone('error')
    try {
      finishLogin(await socialLinkExisting(signupToken, username, password))
    } catch (err) {
      if (failIfTokenDead(err)) return
      const notice = loginErrorNotice(err, t)
      setErrorTone(notice.tone)
      setError(notice.message)
      setSubmitting(false)
    }
  }

  const backToChoose = () => {
    setError('')
    setStep('choose')
  }

  const submitClass = AUTH_SUBMIT_CLASS

  return (
    <div className="auth-type bg-surface screen-fit-minus-header auth-page flex flex-col justify-center">
      <div className="auth-column w-full max-w-sm mx-auto">
        {step === 'working' && (
          <div className="flex flex-col items-center gap-4 py-10" role="status">
            <span className="auth-spinner auth-spinner--ink" aria-hidden="true" />
            <p className="text-[15px] text-ink">{t('kakaoChecking')}</p>
          </div>
        )}

        {step === 'error' && (
          <>
            <h1 className="auth-title font-display font-bold tracking-tight text-ink-strong">
              {t('kakaoErrorTitle')}
            </h1>
            <p className="auth-msg auth-msg--error auth-lead" role="alert">
              <StatusIcon tone="error" />
              <span>{fatal}</span>
            </p>
            <div className="auth-cta">
              <button type="button" onClick={() => navigate('/login', { replace: true })} className={submitClass}>
                {t('kakaoToLogin')}
              </button>
            </div>
          </>
        )}

        {step === 'choose' && (
          <>
            <h1 className="auth-title font-display font-bold tracking-tight text-ink-strong">
              {t('kakaoChooseTitle1')}
              <br />
              {t('kakaoChooseTitle2')}
            </h1>
            <div className="auth-lead flex flex-col gap-3">
              <button type="button" className="auth-choice" onClick={() => setStep('consent')}>
                <span className="min-w-0 flex-1">
                  <span className="auth-choice-title block">{t('kakaoChooseNew')}</span>
                  <span className="auth-choice-desc block">{t('kakaoChooseNewDesc')}</span>
                </span>
              </button>
              <button type="button" className="auth-choice" onClick={() => setStep('link')}>
                <span className="min-w-0 flex-1">
                  <span className="auth-choice-title block">{t('kakaoChooseExisting')}</span>
                  <span className="auth-choice-desc block">{t('kakaoChooseExistingDesc')}</span>
                </span>
              </button>
            </div>
          </>
        )}

        {step === 'consent' && (
          <>
            <h1 className="auth-title font-display font-bold tracking-tight text-ink-strong">
              {t('registerGreeting')}
              <br />
              {t('consentHeadline')}
            </h1>
            <div className="auth-lead">
              <p className="text-[15px] leading-relaxed text-ink mb-4">{t('consentIntro')}</p>
              <ConsentChecklist value={consent} onChange={setConsent} />
              <div className="auth-cta">
                <button
                  type="button"
                  disabled={!allAgreed(consent)}
                  onClick={() => setStep('signup')}
                  className={submitClass}
                >
                  {t('consentNext')}
                </button>
                <p className="auth-foot mt-5 text-center text-[13px] text-ink-muted">
                  <button type="button" onClick={backToChoose} className="hover:text-brand transition-colors">
                    {t('kakaoBack')}
                  </button>
                </p>
              </div>
            </div>
          </>
        )}

        {step === 'signup' && (
          <>
            <h1 className="auth-title font-display font-bold tracking-tight text-ink-strong">
              {t('registerGreeting')}
              <br />
              {t('kakaoSignupHeadline')}
            </h1>

            {signupPolicy?.require_approval && (
              <p className="auth-msg auth-msg--info auth-gap rounded-xl bg-[var(--brand-soft)] px-3.5 py-3">
                <StatusIcon tone="info" />
                <span>{t('registerApprovalNotice')}</span>
              </p>
            )}

            <form onSubmit={handleSignup} className="auth-lead">
              <div className="auth-field">
                <input
                  id="kakao-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value)
                    setError('')
                  }}
                  placeholder=" "
                  required
                  autoFocus
                  disabled={submitting}
                  autoComplete="name"
                  enterKeyHint="go"
                />
                <label htmlFor="kakao-fullname">{t('accountFullName')}</label>
              </div>
              <p className={`auth-msg mt-2 ${nameTooLong ? 'auth-msg--error' : 'auth-msg--hint'}`}>
                <span>{nameTooLong ? t('registerFullNameTooLong') : t('registerFullNameHelp')}</span>
                {nameLength > 0 && (
                  <span className="ml-auto shrink-0 tabular-nums">
                    {nameLength}/{FULL_NAME_MAX_LENGTH}
                  </span>
                )}
              </p>

              {error && (
                <p className="auth-msg auth-msg--error mt-4" role="alert">
                  <StatusIcon tone="error" />
                  <span>{error}</span>
                </p>
              )}

              <div className="auth-cta">
                <button
                  ref={submitRef}
                  type="submit"
                  disabled={submitting || !nameLength || nameTooLong}
                  className={submitClass}
                >
                  {submitting && <span className="auth-spinner" aria-hidden="true" />}
                  {submitting ? t('registerLoading') : t('kakaoSignupButton')}
                </button>
                <p className="auth-foot mt-5 text-center text-[13px] text-ink-muted">
                  <button type="button" onClick={backToChoose} className="hover:text-brand transition-colors">
                    {t('kakaoBack')}
                  </button>
                </p>
              </div>
            </form>
          </>
        )}

        {step === 'link' && (
          <>
            <h1 className="auth-title font-display font-bold tracking-tight text-ink-strong">
              {t('kakaoLinkHeadline1')}
              <br />
              {t('kakaoLinkHeadline2')}
            </h1>

            <form onSubmit={handleLinkExisting} className="auth-lead">
              <div className="auth-field">
                <input
                  id="kakao-link-username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setError('')
                  }}
                  placeholder=" "
                  required
                  autoFocus
                  disabled={submitting}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                />
                <label htmlFor="kakao-link-username">{t('loginUsername')}</label>
              </div>

              <div className="auth-field auth-gap">
                <input
                  id="kakao-link-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError('')
                  }}
                  placeholder=" "
                  required
                  disabled={submitting}
                  autoComplete="current-password"
                  enterKeyHint="go"
                  {...capsLockProps}
                />
                <label htmlFor="kakao-link-password">{t('loginPassword')}</label>
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={t(showPassword ? 'loginHidePassword' : 'loginShowPassword')}
                  aria-pressed={showPassword}
                  tabIndex={-1}
                >
                  <EyeIcon off={showPassword} />
                </button>
              </div>
              {capsOn && (
                <p className="auth-msg auth-msg--warn mt-2" role="status">
                  <StatusIcon tone="error" />
                  <span>{t('authCapsLockOn')}</span>
                </p>
              )}

              {error ? (
                <p
                  className={`auth-msg mt-3 ${errorTone === 'info' ? 'auth-msg--info' : 'auth-msg--error'}`}
                  role="alert"
                >
                  <StatusIcon tone={errorTone} />
                  <span>{error}</span>
                </p>
              ) : (
                <p className="auth-msg auth-msg--hint mt-3">
                  <span>{t('kakaoLinkHelp')}</span>
                </p>
              )}

              <div className="auth-cta">
                <button ref={submitRef} type="submit" disabled={submitting} className={submitClass}>
                  {submitting && <span className="auth-spinner" aria-hidden="true" />}
                  {submitting ? t('loginLoading') : t('kakaoLinkButton')}
                </button>
                <p className="auth-foot mt-5 text-center text-[13px] text-ink-muted">
                  <button type="button" onClick={backToChoose} className="hover:text-brand transition-colors">
                    {t('kakaoBack')}
                  </button>
                </p>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

export default KakaoCallback
