// 하단 고정 액션 바 — 기도하기(풀폭 주 버튼) + 댓글로 이동(컴팩트 아이콘 버튼).
// 같은 폭 버튼 두 개가 나란히 붙어 답답하다는 피드백으로, 주행동 하나만 넓게 남기고
// 댓글은 인라인 섹션으로 항상 펼쳐두되 여기서는 스크롤 바로가기만 제공한다.
import { useState } from 'react'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { HandHeartIcon, CommentIcon } from '../../../../components/icons/ActionIcons'

interface PrayerActionsProps {
  isPrayed: boolean
  isToggling: boolean
  replyCount: number
  onPrayerToggle: () => void
  onCommentClick: () => void
}

const PrayerActions = ({
  isPrayed,
  isToggling,
  replyCount,
  onPrayerToggle,
  onCommentClick,
}: PrayerActionsProps) => {
  const { t } = useLanguage()
  const [isPopping, setIsPopping] = useState(false)

  const handlePrayerToggle = () => {
    onPrayerToggle()

    // 탭 순간에만 팝 애니메이션 (이미 기도된 상태로 로드될 때는 안 튀도록)
    setIsPopping(true)
    setTimeout(() => setIsPopping(false), 450)
  }

  return (
    <div className="flex items-center gap-3">
      {/* 잉크 결(2026-12-18 D안) — 홈 묵상 '나의 묵상 나누기'(#med-ink-rough)와 같은 값.
          버튼 밖에 둔다: 버튼의 lg:[&>svg] 크기 규칙이 이 svg까지 키우지 않게. 스타일은 prayerPaper.css .pd-pray-ink */}
      <svg width="0" height="0" className="pd-pray-defs" aria-hidden>
        <filter id="pd-pray-rough" x="-5%" y="-15%" width="110%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="5" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <button
        onClick={handlePrayerToggle}
        disabled={isToggling}
        aria-pressed={isPrayed}
        aria-label={isPrayed ? t('pdPrayedAria') : undefined}
        // 골드는 '기도 순간'에만 — 이 버튼이 상세 화면의 유일한 골드 (prayerPaper.css .pd-pray)
        className="pd-pray relative flex-1 flex items-center justify-center gap-2 py-3.5 lg:py-4 rounded-2xl font-bold text-[15px] lg:text-[length:calc(17px*var(--fs,1))] lg:[&>svg]:w-[calc(22px*var(--fs,1))] lg:[&>svg]:h-[calc(22px*var(--fs,1))] transition-[background-color,color,box-shadow] duration-200 active:scale-[0.97] disabled:opacity-60"
      >
        {/* 누르기 전 = 금빛 잉크 면, 누른 뒤 = 펜으로 그은 금빛 테두리 */}
        <span className="pd-pray-ink" aria-hidden />
        {/* 누른 뒤엔 색이 아니라 모양으로 알린다 — 체크 원 + "했어요" + 오른쪽 '취소'.
            옅은 골드만으로는 눌렀는지 헷갈려 성도분들이 눌렀다 다시 누르는 일이 잦았다(2026-12-10) */}
        {isPrayed ? (
          <>
            <span
              className="pd-pray-check"
              style={isPopping ? { animation: 'pray-pop-detail 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)' } : undefined}
              aria-hidden
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                <path d="m3.5 8.4 2.9 2.8 6-6.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>{t('pdPrayed')}</span>
            <span className="pd-pray-undo" aria-hidden>{t('pdPrayUndo')}</span>
          </>
        ) : (
          <>
            <HandHeartIcon
              size={20}
              style={isPopping ? { animation: 'pray-pop-detail 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)' } : undefined}
            />
            <span>{t('pdPray')}</span>
          </>
        )}
      </button>

      {/* 댓글 바로가기 — 섹션은 항상 펼쳐져 있으므로 스크롤 이동만 담당.
          PC 2단에선 댓글이 옆 칸에 늘 보이므로 숨긴다 */}
      <button
        onClick={onCommentClick}
        aria-label={
          replyCount > 0
            ? t('pdGoToCommentsN').replace('{n}', String(replyCount))
            : t('pdGoToComments')
        }
        className="rd-ghost relative shrink-0 flex lg:hidden items-center justify-center w-[52px] h-[52px] lg:w-[calc(56px*var(--fs,1))] lg:h-[calc(56px*var(--fs,1))] lg:[&>svg]:w-[calc(24px*var(--fs,1))] lg:[&>svg]:h-[calc(24px*var(--fs,1))] rounded-2xl bg-surface-light dark:bg-white/[0.05] border border-transparent dark:border-white/[0.08] text-ink-strong hover:bg-[var(--brand-soft)] dark:hover:bg-white/[0.08] transition-all duration-200 active:scale-[0.97]"
      >
        <CommentIcon size={22} />
        {replyCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-[1.25rem] h-5 lg:min-w-[1.5rem] lg:h-6 px-1.5 rounded-full text-[11px] lg:text-[13px] font-bold leading-none bg-[var(--brand)] text-white shadow-sm">
            {replyCount}
          </span>
        )}
      </button>

      <style>{`
        @keyframes pray-pop-detail {
          0% { transform: scale(1); }
          35% { transform: scale(1.35) rotate(-8deg); }
          65% { transform: scale(0.92); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  )
}

export default PrayerActions
