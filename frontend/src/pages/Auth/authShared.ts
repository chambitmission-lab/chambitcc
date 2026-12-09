// 로그인·가입·카카오 화면이 같이 쓰는 값

/** 실명 최대 글자 수 — 백엔드 auth.py와 같은 값. 한쪽만 바꾸면 화면은 통과하고 서버에서 막힌다 */
export const FULL_NAME_MAX_LENGTH = 15

/** 화면 맨 아래 큰 제출 버튼 */
export const AUTH_SUBMIT_CLASS =
  'auth-submit w-full h-[52px] flex items-center justify-center gap-2 bg-brand hover:bg-brand-dim text-white font-semibold rounded-2xl text-[15px] active:scale-[0.98] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 shadow-[0_10px_28px_-10px_var(--brand-glow)]'
