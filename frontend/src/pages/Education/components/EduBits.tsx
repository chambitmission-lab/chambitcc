import { Link } from 'react-router-dom'
import { SproutIcon } from '../EduIcons'

// ── 작은 조각들 ───────────────────────────────────────

export const QuickLink = ({ to, icon, label }: { to: string; icon: 'clock' | 'note'; label: string }) => (
  <Link to={to} className="edu-link">
    {icon === 'clock' ? (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    ) : (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </svg>
    )}
    {label}
  </Link>
)

/** 문장(왼쪽) + 목록(오른쪽) 자리만 잡는 뼈대 */
export const Skeleton = () => (
  <div className="edu-finder" aria-hidden="true">
    <div className="space-y-3">
      <div className="h-12 w-3/4 rounded-2xl bg-gray-100/80 dark:bg-white/[0.05] animate-pulse" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-7 w-1/2 rounded-xl bg-gray-100/80 dark:bg-white/[0.05] animate-pulse" />
      ))}
    </div>
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-16 rounded-2xl bg-gray-100/80 dark:bg-white/[0.05] animate-pulse" />
      ))}
    </div>
  </div>
)

export const EmptyState = ({
  title,
  hint,
  isAdmin,
  ko,
  onGoAdmin,
}: {
  title: string
  hint: string
  isAdmin: boolean
  ko: boolean
  onGoAdmin: () => void
}) => (
  <div className="text-center py-16">
    <SproutIcon width={38} height={38} className="mx-auto mb-3 text-brand opacity-70" />
    <p className="text-[16px] lg:text-[18px] font-bold text-ink-strong">{title}</p>
    <p className="text-[14px] lg:text-[15px] text-[var(--text-body)] mt-1">{hint}</p>
    {isAdmin && (
      <button
        type="button"
        onClick={onGoAdmin}
        className="mt-5 inline-flex items-center h-11 px-5 lg:h-12 lg:text-[15.5px] rounded-full bg-brand text-white text-[14px] font-bold"
      >
        {ko ? '부서 등록하러 가기' : 'Add departments'}
      </button>
    )}
  </div>
)
