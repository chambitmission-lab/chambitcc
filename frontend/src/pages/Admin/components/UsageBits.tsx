// 쓰임새 화면(말씀 카드 · 성경 라디오)이 함께 쓰는 숫자 칸과 가로 막대.
import type { ReactNode } from 'react'

export const Tile = ({ label, value, note }: { label: string; value: number | string; note?: ReactNode }) => (
  <div className="flex-1 min-w-[132px] rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] px-4 py-4">
    <p className="text-[13.5px] font-semibold text-gray-600 dark:text-white/60">{label}</p>
    <p className="mt-1 text-[26px] sm:text-[32px] leading-none font-extrabold tabular-nums text-ink-strong whitespace-nowrap">{typeof value === 'number' ? value.toLocaleString() : value}</p>
    {note && <p className="mt-2 text-[13px] text-gray-500 dark:text-white/50 break-keep">{note}</p>}
  </div>
)

/** 한 가지 색 가로 막대 — 값은 막대 옆에 글자로 적는다. keepOrder 면 받은 차례 그대로(날짜순), 아니면 큰 것부터 */
export const Bars = ({ title, rows, keepOrder = false }: { title: string; rows: { label: string; value: number }[]; keepOrder?: boolean }) => {
  const shown = keepOrder ? rows : rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value)
  const max = Math.max(1, ...shown.map((r) => r.value))
  const empty = shown.every((r) => r.value === 0)
  return (
    <section className="rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] px-4 py-4">
      <h2 className="text-[15.5px] font-extrabold text-ink-strong break-keep">{title}</h2>
      {empty ? (
        <p className="mt-3 text-[14px] text-gray-500 dark:text-white/50">아직 기록이 없어요</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {shown.map((r) => (
            <li key={r.label} className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_2.75rem] sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-3" title={`${r.label} ${r.value.toLocaleString()}회`}>
              <span className="truncate text-[14px] text-gray-700 dark:text-white/75">{r.label}</span>
              <span className="h-2.5 rounded-full bg-gray-100 dark:bg-white/[0.06]">
                {r.value > 0 && <span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />}
              </span>
              <span className="text-right text-[14px] font-bold tabular-nums text-ink-strong">{r.value.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
