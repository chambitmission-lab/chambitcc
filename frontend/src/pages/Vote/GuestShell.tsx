// 명단 투표 껍데기 — 앱 머리·메뉴·바닥글을 덮는 전체 화면.
//
// 로그인 없이 들어온 어르신이 메뉴를 눌러 엉뚱한 곳으로 가지 않게, 투표에 필요한 것만 보인다.
// 화면 전체가 스스로 스크롤하는 상자라 PC 오른쪽 투표용지 레일이 sticky 로 붙는다.
// ElectionBallotView 의 Shell 자리에 그대로 들어간다(SurveyShell 과 같은 props).
import type { ReactNode } from 'react'
import { ChevronLeft } from '../Survey/surveyUi'
import type { BallotShellProps } from '../Election/ElectionBallotView'

export const GuestFrame = ({ children }: { children: ReactNode }) => (
  <div className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100">
    {children}
  </div>
)

/** 맨 위 띠 — 교회 이름 + 지금 화면 제목. 뒤로가 없으면(대기 화면) 교회 이름만 */
export const GuestTopBar = ({ title, onBack }: { title: ReactNode; onBack?: () => void }) => (
  <div className="sticky top-0 z-20 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-border-light dark:border-border-dark">
    <div className="max-w-[1240px] mx-auto px-4 h-14 lg:h-16 flex items-center gap-2 lg:px-6">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 -ml-1 h-11 px-2 flex items-center gap-0.5 rounded-xl text-[15px] font-bold text-gray-600 dark:text-white/75 hover:text-brand"
          aria-label="투표 목록으로"
        >
          <ChevronLeft size={22} />
          <span className="lg:text-[17px]">목록</span>
        </button>
      ) : null}
      <p className="shrink-0 text-[15px] font-extrabold text-brand lg:text-[18px]">참빛교회</p>
      <h1 className="flex-1 min-w-0 text-[16px] font-bold tracking-[-0.015em] text-ink-strong truncate lg:text-[19px]">
        {title}
      </h1>
    </div>
  </div>
)

export const GuestShell = ({ onBack, title, rail, children }: BallotShellProps) => (
  <GuestFrame>
    <GuestTopBar title={title} onBack={onBack} />
    <div
      className={
        rail
          ? 'lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-4 lg:pb-12'
          : 'lg:max-w-[1240px] lg:mx-auto lg:flex lg:justify-center lg:px-5 lg:pt-4 lg:pb-12'
      }
    >
      <div
        className={`max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-[calc(100dvh-56px)] pb-10 lg:min-h-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl ${
          rail ? 'lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0' : 'lg:w-full lg:max-w-[760px] lg:mx-0'
        }`}
      >
        {children}
      </div>
      {rail ? (
        <aside className="hidden lg:flex lg:w-[312px] lg:shrink-0 lg:flex-col lg:gap-3 lg:sticky lg:top-20">
          {rail}
        </aside>
      ) : null}
    </div>
  </GuestFrame>
)
