// 내 교구 | 전체 — 응답에 실린 scope 로 그린다. 맡은 교구가 없으면 아예 안 보인다(늘 전체)
import type { PastorScope } from '../../../api/pastor'
import { setPastorScope } from './pastorScope'

const pill = (active: boolean) =>
  `shrink-0 px-3 h-8 lg:h-9 rounded-full text-[13px] lg:text-[14px] font-semibold transition-colors whitespace-nowrap ${
    active ? 'bg-white dark:bg-white/[0.14] text-ink-strong shadow-sm' : 'text-gray-600 dark:text-white/65 hover:text-ink-strong'
  }`

const ScopeToggle = ({ scope, className = '' }: { scope: PastorScope | null | undefined; className?: string }) => {
  if (!scope?.available) return null
  const mine = scope.mode === 'mine'
  return (
    <div
      role="tablist"
      aria-label="보는 범위"
      className={`inline-flex items-center gap-0.5 p-1 rounded-full bg-gray-100 dark:bg-white/[0.06] ${className}`}
    >
      <button type="button" role="tab" aria-selected={mine} className={pill(mine)} onClick={() => setPastorScope('mine')}>
        내 교구 <span className={mine ? 'text-brand' : ''}>{scope.parishes.join(' · ')}</span>
      </button>
      <button type="button" role="tab" aria-selected={!mine} className={pill(!mine)} onClick={() => setPastorScope('all')}>
        전체
      </button>
    </div>
  )
}

export default ScopeToggle
