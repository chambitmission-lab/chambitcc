// 어드민 통계 화면 공용 껍데기 — 말씀 반응 통계에 있던 카드를 대시보드·돌봄 레이더와 공유한다.
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export const AdminPageHeader = ({
  title,
  badge = 'ADMIN',
  trailing,
}: {
  title: string
  badge?: string
  /** 배지 왼쪽에 붙는 도구 (목회자 화면의 글씨 크기 토글 등) */
  trailing?: ReactNode
}) => {
  const navigate = useNavigate()
  return (
    // 모바일: 페이지 흐름의 sticky 라 body 스크롤 기준 — 고정 앱 헤더(56px) 바로 밑에 붙인다
    // z-30 — 카드 안쪽 글 층이 relative z-10 이라 같은 z-10 이면 뒤에 오는 카드가 헤더 위로 그려졌다
    <div className="sticky top-14 lg:static lg:rounded-t-3xl z-30 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-border-light dark:border-border-dark px-4 py-3 flex items-center justify-between gap-2">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-600 dark:text-white/70 hover:text-brand transition-colors"
      >
        <span className="material-icons-outlined">arrow_back</span>
        <span className="text-sm font-semibold">뒤로</span>
      </button>
      <h1 className="text-base font-bold tracking-[-0.015em] text-ink-strong">{title}</h1>
      <div className="flex items-center gap-2">
        {trailing}
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--brand-soft-strong)] border border-[var(--brand-glow)] text-brand tracking-[0.08em]">
          {badge}
        </span>
      </div>
    </div>
  )
}

export const SectionCard = ({
  id,
  title,
  action,
  children,
}: {
  /** 같은 화면 안에서 스크롤 앵커로 쓸 때 (선택) */
  id?: string
  title: string
  /** 제목 오른쪽에 붙는 보조 텍스트/버튼 (선택) */
  action?: ReactNode
  children: ReactNode
}) => (
  <div id={id} className="px-4 pt-4">
    <div className="relative overflow-hidden rounded-2xl bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_4px_12px_rgba(0,0,0,0.25)] p-4">
      <span className="hidden dark:block absolute inset-0 bg-gradient-to-b from-white/[0.05] via-transparent to-white/[0.02] pointer-events-none rounded-2xl" />
      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-bold text-ink-strong tracking-[-0.01em]">{title}</h2>
          {action}
        </div>
        {children}
      </div>
    </div>
  </div>
)

export const EmptyHint = ({ text }: { text: string }) => (
  <p className="py-6 text-center text-[12.5px] text-gray-400 dark:text-white/40">{text}</p>
)

export const StatSpinner = ({ label = '집계 중...' }: { label?: string }) => (
  <div className="flex flex-col items-center justify-center py-24 gap-3">
    <div className="w-8 h-8 border-[3px] border-[var(--brand-glow)] border-t-brand rounded-full animate-spin" />
    <p className="text-[13px] text-gray-500 dark:text-white/50">{label}</p>
  </div>
)
