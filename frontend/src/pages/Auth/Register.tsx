import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { authKeys } from '../../hooks/queryKeys'
import { useNavigate, Link } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { getSignupPolicy, register } from '../../api/auth'
import { showToast } from '../../utils/toast'
import { EyeIcon, StatusIcon } from './AuthIcons'
import { useCapsLock } from './useCapsLock'
import KakaoStartButton from './KakaoStartButton'
import { AUTH_SUBMIT_CLASS, FULL_NAME_MAX_LENGTH } from './authShared'
import { ConsentChecklist } from '../../components/consent/ConsentChecklist'
import { allAgreed } from '../../components/consent/consentState'
import { consentPayload } from '../../content/legal/legal'
import { initialSignupConsent, rememberSignupConsent } from './signupConsent'
import './AuthForm.css'

const MIN_PASSWORD_LENGTH = 6
// 백엔드 auth.py와 같은 값 — 한쪽만 바꾸면 화면은 통과하고 서버에서 막힌다
const USERNAME_MIN_LENGTH = 2
const USERNAME_MAX_LENGTH = 12

/* 서버(파이썬 len)와 같게 코드포인트 단위로 센다 */
const charCount = (value: string) => Array.from(value.trim()).length

const Register = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    full_name: ''
  })
  const [error, setError] = useState('')
  /* 같은 메시지가 반복돼도 흔들림이 다시 재생되도록 세는 카운터 */
  const [errorSeq, setErrorSeq] = useState(0)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  // 두 걸음 — 약관 동의 먼저, 그다음 아이디·비밀번호. 동의 없이 입력부터 받지 않는다
  const [consent, setConsent] = useState(initialSignupConsent)
  const [step, setStep] = useState<'consent' | 'form'>('consent')
  // 비밀번호·확인 칸 각각 — 경고는 지금 치고 있는 칸 아래에만 뜬다
  const { capsOn: capsOnPassword, capsLockProps: passwordCapsProps } = useCapsLock()
  const { capsOn: capsOnConfirm, capsLockProps: confirmCapsProps } = useCapsLock()
  // 관리자가 가입 승인제를 켰는지 — 가입 전에 미리 안내하기 위해 조회한다.
  // 정책 조회 실패는 가입 자체를 막지 않는다 — 안내만 생략된다
  const { data: signupPolicy } = useQuery({
    queryKey: authKeys.signupPolicy(),
    queryFn: getSignupPolicy,
    staleTime: Infinity,
    retry: false,
  })
  const requireApproval = !!signupPolicy?.require_approval
  const fieldsRef = useRef<HTMLDivElement>(null)

  /* 가입 실패 시 흔들림 재생. 리마운트(key 교체)로 처리하면 입력 포커스가
     날아가므로, 클래스를 뗐다 붙이며 reflow로 애니메이션만 다시 돌린다. */
  useEffect(() => {
    const el = fieldsRef.current
    if (!errorSeq || !el) return
    el.classList.remove('auth-shake')
    void el.offsetWidth
    el.classList.add('auth-shake')
  }, [errorSeq])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
    setError('')
  }

  /* 제출 전에 필드 아래에서 미리 알려주는 상태들 — 다 채우고 나서야
     "비밀번호가 다릅니다"를 만나는 일이 없도록 한다 */
  const usernameLength = charCount(formData.username)
  const usernameHasSpace = /\s/.test(formData.username.trim())
  const usernameBadLength =
    usernameLength > USERNAME_MAX_LENGTH ||
    (usernameLength > 0 && usernameLength < USERNAME_MIN_LENGTH)
  const usernameInvalid = usernameHasSpace || usernameBadLength
  const fullNameLength = charCount(formData.full_name)
  const fullNameTooLong = fullNameLength > FULL_NAME_MAX_LENGTH

  const passwordTooShort =
    formData.password.length > 0 && formData.password.length < MIN_PASSWORD_LENGTH
  const confirmTouched = formData.confirmPassword.length > 0
  const passwordMismatch = confirmTouched && formData.password !== formData.confirmPassword
  const passwordMatched =
    confirmTouched && !passwordMismatch && formData.password.length >= MIN_PASSWORD_LENGTH

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // 서버도 같은 규칙으로 막지만, 왕복 전에 필드 아래 문구로 먼저 알려준다
    if (usernameInvalid || usernameLength === 0 || fullNameTooLong) {
      setError(
        fullNameTooLong && !usernameInvalid && usernameLength > 0
          ? t('registerFullNameTooLong')
          : usernameHasSpace
            ? t('registerUsernameSpace')
            : t('registerUsernameLength')
      )
      setErrorSeq((seq) => seq + 1)
      setLoading(false)
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError(t('registerPasswordMismatch'))
      setErrorSeq((seq) => seq + 1)
      setLoading(false)
      return
    }

    try {
      // 서버 detail 이 있으면 그 문구가, 없으면 REGISTER_FAILED 가 message 로 온다
      const data = await register({
        username: formData.username,
        password: formData.password,
        full_name: formData.full_name || null,
        consent: consentPayload(),
      }).catch((err: unknown) => {
        throw new Error(err instanceof Error && err.message !== 'REGISTER_FAILED' ? err.message : t('registerFailed'))
      })

      // 정책이 도중에 바뀌었을 수 있으니 실제 생성된 상태를 기준으로 안내한다.
      // 토스트는 document.body에 직접 붙어 화면 전환 후에도 남는다.
      const pending = data.approval_status === 'pending'
      showToast(
        pending ? t('registerSuccessPending') : t('registerSuccess'),
        pending ? 'info' : 'success'
      )
      navigate('/login')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('registerFailed'))
      setErrorSeq((seq) => seq + 1)
    } finally {
      setLoading(false)
    }
  }

  return (
    /* 세로 중앙 정렬. 여백·간격은 auth-page 토큰이 기기 높이에 따라 조절한다
       (필드가 4개라 작은 폰에서 특히 꽉 차 보이던 문제).
       min-height라 내용이 길어지면 컨테이너가 같이 늘어나 잘리지 않는다. */
    <div className="auth-type bg-surface screen-fit-minus-header auth-page flex flex-col justify-center">
      <div className="auth-column w-full max-w-sm mx-auto">
        {/* 헤드라인 — 헤더에 이미 로고가 있어 브랜드 마크는 넣지 않는다 */}
        <h1 className="auth-title font-display font-bold tracking-tight text-ink-strong">
          {t('registerGreeting')}
          <br />
          {step === 'consent' ? t('consentHeadline') : t('registerHeadline')}
        </h1>

        {/* 승인제가 켜져 있으면 가입 "전에" 알려준다 — 나중에 로그인이 막혀
            당황하는 일이 없도록 */}
        {requireApproval && (
          <p className="auth-msg auth-msg--info auth-gap rounded-xl bg-[var(--brand-soft)] px-3.5 py-3">
            <StatusIcon tone="info" />
            <span>{t('registerApprovalNotice')}</span>
          </p>
        )}

        {step === 'consent' && (
          <div className="auth-lead">
            <p className="text-[15px] leading-relaxed text-ink mb-4">{t('consentIntro')}</p>
            <ConsentChecklist value={consent} onChange={setConsent} />
            <div className="auth-cta">
              <button
                type="button"
                disabled={!allAgreed(consent)}
                onClick={() => {
                  rememberSignupConsent()
                  setStep('form')
                }}
                className={AUTH_SUBMIT_CLASS}
              >
                {t('consentNext')}
              </button>
              <p className="auth-foot mt-5 text-center text-[13px] text-ink-muted">
                {t('registerHaveAccount')}{' '}
                <Link
                  to="/login"
                  className="font-semibold text-brand hover:text-brand-dim transition-colors"
                >
                  {t('registerLogin')}
                </Link>
              </p>
            </div>
          </div>
        )}

        {step === 'form' && (
        <form onSubmit={handleSubmit} className="auth-lead">
          <div ref={fieldsRef}>
            <div className="auth-field">
              <input
                id="register-username"
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                placeholder=" "
                required
                disabled={loading}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
              />
              <label htmlFor="register-username">{t('registerUsername')}</label>
            </div>
            {/* 아이디에 한글도 쓸 수 있다는 건 직접 말해주지 않으면 아무도 모른다.
                규칙은 항상 보이고, 어기면 그 자리에서 빨갛게 바뀐다 */}
            <p
              className={`auth-msg mt-2 ${usernameInvalid ? 'auth-msg--error' : 'auth-msg--hint'}`}
            >
              <span>
                {usernameHasSpace
                  ? t('registerUsernameSpace')
                  : usernameBadLength
                    ? t('registerUsernameLength')
                    : t('registerUsernameHelp')}
              </span>
              {usernameLength > 0 && (
                <span className="ml-auto shrink-0 tabular-nums">
                  {usernameLength}/{USERNAME_MAX_LENGTH}
                </span>
              )}
            </p>

            <div className="auth-field auth-gap">
              <input
                id="register-fullname"
                type="text"
                name="full_name"
                value={formData.full_name}
                onChange={handleChange}
                placeholder=" "
                disabled={loading}
                autoComplete="name"
                enterKeyHint="next"
              />
              <label htmlFor="register-fullname">{t('registerFullName')}</label>
            </div>
            <p
              className={`auth-msg mt-2 ${fullNameTooLong ? 'auth-msg--error' : 'auth-msg--hint'}`}
            >
              <span>
                {fullNameTooLong ? t('registerFullNameTooLong') : t('registerFullNameHelp')}
              </span>
              {fullNameLength > 0 && (
                <span className="ml-auto shrink-0 tabular-nums">
                  {fullNameLength}/{FULL_NAME_MAX_LENGTH}
                </span>
              )}
            </p>

            <div className="auth-field auth-gap">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder=" "
                required
                minLength={MIN_PASSWORD_LENGTH}
                disabled={loading}
                autoComplete="new-password"
                enterKeyHint="next"
                {...passwordCapsProps}
              />
              <label htmlFor="register-password">{t('registerPassword')}</label>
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
            {/* 규칙은 항상 보이고, 짧을 때만 빨갛게 바뀐다 */}
            <p
              className={`auth-msg mt-2 ${passwordTooShort ? 'auth-msg--error' : 'auth-msg--hint'}`}
            >
              <span>{t('registerPasswordRule')}</span>
            </p>
            {/* Caps Lock 경고 — 비밀번호는 가려져 있어 대문자로 들어가도 알 수 없다 */}
            {capsOnPassword && (
              <p className="auth-msg auth-msg--warn mt-2" role="status">
                <StatusIcon tone="error" />
                <span>{t('authCapsLockOn')}</span>
              </p>
            )}

            <div className="auth-field auth-gap">
              <input
                id="register-confirm"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder=" "
                required
                minLength={MIN_PASSWORD_LENGTH}
                disabled={loading}
                autoComplete="new-password"
                enterKeyHint="go"
                {...confirmCapsProps}
              />
              <label htmlFor="register-confirm">{t('registerConfirmPassword')}</label>
            </div>
            {/* Caps Lock 경고 — 비밀번호는 가려져 있어 대문자로 들어가도 알 수 없다 */}
            {capsOnConfirm && (
              <p className="auth-msg auth-msg--warn mt-2" role="status">
                <StatusIcon tone="error" />
                <span>{t('authCapsLockOn')}</span>
              </p>
            )}
            {/* 다 입력한 뒤가 아니라 치는 도중에 일치 여부를 알려준다 */}
            {(passwordMismatch || passwordMatched) && (
              <p
                className={`auth-msg mt-2 ${passwordMismatch ? 'auth-msg--error' : 'auth-msg--success'}`}
              >
                <StatusIcon tone={passwordMismatch ? 'error' : 'success'} />
                <span>
                  {passwordMismatch ? t('registerPasswordMismatch') : t('registerPasswordOk')}
                </span>
              </p>
            )}
          </div>

          {/* 서버 에러는 배너가 아니라 폼 아래 인라인으로 — 레이아웃이 튀지 않는다 */}
          {error && (
            <p className="auth-msg auth-msg--error mt-4" role="alert">
              <StatusIcon tone="error" />
              <span>{error}</span>
            </p>
          )}

          <div className="auth-cta">
            <button
              type="submit"
              disabled={loading}
              className={AUTH_SUBMIT_CLASS}
            >
              {loading && <span className="auth-spinner" aria-hidden="true" />}
              {loading ? t('registerLoading') : t('registerButton')}
            </button>

            {/* 아이디·비밀번호를 만들지 않고 카카오로 바로 시작 — 키가 설정돼 있을 때만 나타난다 */}
            <KakaoStartButton disabled={loading} />

            <p className="auth-foot mt-5 text-center text-[13px] text-ink-muted">
              {t('registerHaveAccount')}{' '}
              <Link
                to="/login"
                className="font-semibold text-brand hover:text-brand-dim transition-colors"
              >
                {t('registerLogin')}
              </Link>
              <span className="mx-2 opacity-40">·</span>
              <Link to="/" className="hover:text-brand transition-colors">
                {t('loginBrowse')}
              </Link>
            </p>
          </div>
        </form>
        )}
      </div>
    </div>
  )
}

export default Register
