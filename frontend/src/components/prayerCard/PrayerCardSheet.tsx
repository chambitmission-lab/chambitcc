// 기도제목 카드용 아래에서 올라오는 창 — 교역자 대리 등록·상세, 관리자 대리 등록이 함께 쓴다
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useModalBackButton } from '../../hooks/useModalBackButton'

const PrayerCardSheet = ({
  badge,
  title,
  onClose,
  children,
  footer,
}: {
  badge: string
  title: string
  onClose: () => void
  children: ReactNode
  footer: ReactNode
}) => {
  useModalBackButton(onClose)
  return createPortal(
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-end sm:items-center justify-center sm:p-4 overflow-hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={title}
        className="relative w-full sm:max-w-xl max-h-[92dvh] sm:max-h-[90dvh] bg-background-light dark:bg-[#1c1c26] rounded-t-3xl sm:rounded-3xl overflow-hidden border border-black/[0.04] dark:border-white/[0.08] shadow-[0_-12px_40px_rgba(0,0,0,0.5)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.04] dark:border-white/[0.06]">
          <div>
            <p className="text-brand text-[12px] font-bold tracking-[0.12em]">{badge}</p>
            <h2 className="text-ink-strong text-[17px] font-bold tracking-[-0.015em]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-white/65 hover:bg-gray-100 dark:hover:bg-white/[0.06] hover:text-brand transition-colors"
            aria-label="닫기"
          >
            <span className="material-icons-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4">{children}</div>
        <div className="px-5 py-3.5 border-t border-black/[0.04] dark:border-white/[0.06] flex gap-2">{footer}</div>
      </div>
    </div>,
    document.body,
  )
}

export default PrayerCardSheet
