/**
 * 관리자 홈(/admin) 조각 — 2026-11-30 데스크 화면들과 같은 말투로 전면 개편.
 * 흰 카드 + 큰 숫자(tabular) + 13px 이상 글씨. 이모지·material 아이콘·11px 회색 메타는 쓰지 않는다.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { AdminMenuBadge, DashboardAction, DashboardMetric } from '../../../api/admin'
import { useLanguage } from '../../../contexts/LanguageContext'
import type { Translation } from '../../../locales'
import { ADMIN_GROUPS } from '../../../components/layout/NewHeader/components/adminMenuGroups'
import { ADMIN_ICONS } from '../../../components/layout/NewHeader/components/AdminIcons'
import { I } from './deskBits'
import { DESK_IC } from './deskIcons'

type Tone = DashboardAction['tone']

const IC = {
  ...DESK_IC,
  check: <path d="M5 12.5l4.2 4.2L19 7" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  downArrow: <path d="M12 5v14M6 13l6 6 6-6" />,
  refresh: <><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4.5h-4.5" /></>,
  send: <><path d="M21 3L10 14" /><path d="M21 3l-7 18-4-7-7-4z" /></>,
}

/* ── 카드 껍데기 ───────────────────────────────────── */
export const DashCard = ({
  title,
  count,
  aside,
  children,
  className = '',
}: {
  title: string
  count?: number
  aside?: ReactNode
  children: ReactNode
  className?: string
}) => (
  <section
    className={`rounded-2xl bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-4 lg:p-5 ${className}`}
  >
    <div className="flex items-center gap-2 mb-3.5">
      <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-ink-strong">{title}</h2>
      {count !== undefined && count > 0 && (
        <span className="min-w-[24px] h-6 px-1.5 rounded-full bg-[var(--brand-soft-strong)] text-brand text-[13px] font-extrabold tabular-nums inline-flex items-center justify-center">
          {count}
        </span>
      )}
      <div className="flex-1" />
      {aside}
    </div>
    {children}
  </section>
)

export const DashSkeleton = ({ h }: { h: number }) => (
  <div className="rounded-2xl bg-gray-100/80 dark:bg-white/[0.04] animate-pulse" style={{ height: h }} />
)

/* ── 머리 — 주일까지 남은 날 ─────────────────────── */
export const DashHeader = ({
  today,
  members,
  stamp,
  refreshing,
  onRefresh,
  onBack,
}: {
  today: Date
  members?: number
  stamp?: string
  refreshing: boolean
  onRefresh: () => void
  onBack: () => void
}) => {
  const left = (7 - today.getDay()) % 7
  const headline = left === 0 ? '오늘은 주일이에요' : left === 1 ? '내일이 주일이에요' : `주일까지 ${left}일 남았어요`
  return (
    <header className="px-4 pt-4 pb-2 lg:px-7 lg:pt-7 lg:pb-3 flex items-start gap-3">
      <button type="button" onClick={onBack} className="lg:hidden -ml-2 mt-0.5 p-1.5 rounded-xl text-gray-600 dark:text-white/70" aria-label="뒤로">
        <I d={IC.back} size={22} />
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold text-gray-600 dark:text-white/60">
          관리자 홈 · {today.getMonth() + 1}월 {today.getDate()}일 {'일월화수목금토'[today.getDay()]}요일
        </p>
        <h1 className="mt-1 text-[24px] lg:text-[28px] font-extrabold tracking-[-0.025em] text-ink-strong break-keep">
          {headline}
        </h1>
        {members !== undefined && (
          <p className="mt-1.5 text-[14px] text-gray-600 dark:text-white/60">
            함께하는 성도 <b className="font-bold text-ink-strong tabular-nums">{members.toLocaleString()}</b>명
            {stamp && <> · {stamp} 기준</>}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-[14px] font-semibold text-gray-700 dark:text-white/80 bg-gray-100 dark:bg-white/[0.06] hover:bg-gray-200/80 dark:hover:bg-white/[0.1] disabled:opacity-60 transition"
      >
        <I d={IC.refresh} size={16} className={refreshing ? 'animate-spin' : ''} />
        <span className="hidden sm:inline">새로고침</span>
      </button>
    </header>
  )
}

/* ── 지금 처리할 일 ────────────────────────────── */
export interface TodoItem {
  key: string
  label: string
  detail: string
  /** 숫자가 아닌 할 일(미등록 등)은 빈 문자열 */
  count: string
  link: string
  tone: Tone
}

const TODO_CHIP: Record<Tone, string> = {
  urgent: 'bg-[var(--amber-soft-strong)] text-[var(--amber)]',
  warn: 'bg-[var(--brand-soft-strong)] text-brand',
  info: 'bg-gray-100 dark:bg-white/[0.07] text-gray-700 dark:text-white/75',
}

const TONE_WORD: Record<Tone, string> = { urgent: '지금', warn: '곧', info: '확인' }

export const TodoList = ({ items }: { items: TodoItem[] }) =>
  items.length === 0 ? (
    <div className="flex items-center gap-3.5 px-4 py-5 rounded-2xl bg-gray-50 dark:bg-white/[0.03]">
      <span className="shrink-0 w-11 h-11 rounded-full bg-[var(--brand-soft-strong)] text-brand flex items-center justify-center">
        <I d={IC.check} size={22} />
      </span>
      <div>
        <p className="text-[15.5px] font-bold text-ink-strong">지금 손댈 일이 없어요</p>
        <p className="mt-0.5 text-[14px] text-gray-600 dark:text-white/60">새로 처리할 일이 생기면 여기에 가장 먼저 보여드려요.</p>
      </div>
    </div>
  ) : (
    <ul className="-mx-1.5 space-y-0.5">
      {items.map(item => (
        <li key={item.key}>
          <Link
            to={item.link}
            className="group flex items-center gap-3.5 px-2.5 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-white/[0.04] transition-colors"
          >
            <span className={`shrink-0 w-12 h-12 rounded-xl flex flex-col items-center justify-center leading-none ${TODO_CHIP[item.tone]}`}>
              {item.count ? (
                <span className="text-[19px] font-extrabold tabular-nums">{item.count}</span>
              ) : (
                <I d={IC.bell} size={19} />
              )}
              <span className="mt-1 text-[11.5px] font-bold opacity-85">{TONE_WORD[item.tone]}</span>
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15.5px] font-bold tracking-[-0.01em] text-ink-strong group-hover:text-brand transition-colors">
                {item.label}
              </span>
              <span className="block mt-0.5 text-[14px] text-gray-600 dark:text-white/60 truncate">{item.detail}</span>
            </span>
            <I d={IC.chevron} size={18} className="shrink-0 text-gray-400 dark:text-white/35 group-hover:text-brand transition-colors" />
          </Link>
        </li>
      ))}
    </ul>
  )

/* ── 이번 주일 준비 ────────────────────────────── */
export interface PrepItem {
  key: string
  label: string
  /** undefined = 아직 모름(배지 로딩 중) */
  done: boolean | undefined
  urgent: boolean
  viewTo: string
  createTo: string
}

export const SundayPrep = ({ sunday, items }: { sunday: Date; items: PrepItem[] }) => {
  const known = items.every(i => i.done !== undefined)
  const doneCount = items.filter(i => i.done).length
  return (
    <>
      <div className="flex items-center gap-3.5 mb-3">
        <span className="shrink-0 w-14 h-14 rounded-2xl bg-brand text-white flex flex-col items-center justify-center leading-none shadow-[0_8px_18px_-8px_var(--brand-glow)]">
          <span className="text-[12px] font-bold opacity-85">{sunday.getMonth() + 1}월</span>
          <span className="mt-0.5 text-[22px] font-extrabold tabular-nums">{sunday.getDate()}</span>
        </span>
        <div className="min-w-0">
          <p className="text-[15.5px] font-bold text-ink-strong">
            {known ? (doneCount === items.length ? '주일 준비물이 다 올라왔어요' : `${items.length}개 중 ${doneCount}개 준비됐어요`) : '준비 상황을 확인하는 중'}
          </p>
          <p className="mt-0.5 text-[14px] text-gray-600 dark:text-white/60 break-keep">금요일부터는 빠진 것을 주황색으로 알려드려요</p>
        </div>
      </div>
      <ul className="rounded-2xl bg-gray-50 dark:bg-white/[0.03] divide-y divide-gray-200/70 dark:divide-white/[0.06]">
        {items.map(item => (
          <li key={item.key} className="flex items-center gap-3 px-3.5 py-3">
            <span
              className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                item.done === undefined
                  ? 'bg-gray-200 dark:bg-white/[0.08] animate-pulse'
                  : item.done
                    ? 'bg-brand text-white'
                    : `border-2 ${item.urgent ? 'border-[var(--amber-icon)]' : 'border-gray-300 dark:border-white/25'}`
              }`}
            >
              {item.done && <I d={IC.check} size={15} />}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-bold text-ink-strong">{item.label}</span>
              {item.done !== undefined && (
                <span className={`block text-[13.5px] font-semibold ${item.done ? 'text-brand' : item.urgent ? 'text-[var(--amber)]' : 'text-gray-600 dark:text-white/60'}`}>
                  {item.done ? '올라왔어요' : '아직이에요'}
                </span>
              )}
            </span>
            {item.done === false ? (
              <Link
                to={item.createTo}
                className="shrink-0 inline-flex items-center gap-1 h-9 pl-2.5 pr-3.5 rounded-xl bg-brand hover:bg-brand-dim text-white text-[14px] font-bold transition-colors"
              >
                <I d={IC.plus} size={15} />
                올리기
              </Link>
            ) : item.done ? (
              <Link
                to={item.viewTo}
                className="shrink-0 h-9 px-3.5 inline-flex items-center rounded-xl text-[14px] font-semibold text-gray-700 dark:text-white/80 hover:bg-white dark:hover:bg-white/[0.07] transition"
              >
                보기
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  )
}

/* ── 최근 7일 숫자 ─────────────────────────────── */
export const WeeklyMetrics = ({ metrics }: { metrics: DashboardMetric[] }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px rounded-2xl overflow-hidden bg-gray-200/70 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/[0.06]">
    {metrics.map(m => (
      <div key={m.key} className="bg-white dark:bg-card-dark px-4 py-3.5 min-w-0">
        <p className="text-[14px] font-semibold text-gray-600 dark:text-white/60 truncate">{m.label}</p>
        <p className="mt-1 text-ink-strong whitespace-nowrap">
          <span className="text-[28px] font-extrabold tabular-nums tracking-tight leading-none">{m.value.toLocaleString()}</span>
          <span className="ml-1 text-[14px] font-semibold text-gray-500 dark:text-white/55">{m.unit}</span>
        </p>
        <Delta delta={m.delta} />
      </div>
    ))}
  </div>
)

const Delta = ({ delta }: { delta: number }) => {
  if (delta === 0) {
    return <p className="mt-2 text-[13px] font-semibold text-gray-500 dark:text-white/50">지난주와 같아요</p>
  }
  const up = delta > 0
  return (
    <p
      className={`mt-2 inline-flex items-center gap-0.5 h-6 pl-1.5 pr-2 rounded-md text-[13px] font-bold tabular-nums ${
        up ? 'bg-[var(--brand-soft)] text-brand' : 'bg-[var(--amber-soft)] text-[var(--amber)]'
      }`}
    >
      <I d={up ? IC.up : IC.downArrow} size={13} />
      {Math.abs(delta).toLocaleString()}
      <span className="ml-0.5 font-semibold">{up ? '늘었어요' : '줄었어요'}</span>
    </p>
  )
}

/* ── 최근 14일 활동 성도 ──────────────────────── */
const parseDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0)

export const ActivityTrend = ({ trend }: { trend: Array<{ date: string; active: number }> }) => {
  const days = trend.map(t => ({ ...t, d: parseDay(t.date) }))
  const max = Math.max(1, ...days.map(t => t.active))
  // 평균엔 아직 끝나지 않은 오늘을 넣지 않는다
  const past = days.slice(0, -1)
  const sundayAvg = avg(past.filter(t => t.d.getDay() === 0).map(t => t.active))
  const weekdayAvg = avg(past.filter(t => t.d.getDay() !== 0).map(t => t.active))
  const last = days[days.length - 1]

  return (
    <>
      <dl className="grid grid-cols-3 gap-2 mb-4">
        {[
          ['주일 평균', sundayAvg, 'text-[var(--amber)]'],
          ['평일 평균', weekdayAvg, 'text-brand'],
          ['오늘', last?.active ?? 0, 'text-ink-strong'],
        ].map(([k, v, c]) => (
          <div key={k as string} className="rounded-xl bg-gray-50 dark:bg-white/[0.03] px-3.5 py-2.5">
            <dt className="text-[13.5px] font-semibold text-gray-600 dark:text-white/60">{k}</dt>
            <dd className={`mt-0.5 whitespace-nowrap ${c}`}>
              <span className="text-[22px] font-extrabold tabular-nums tracking-tight">{(v as number).toLocaleString()}</span>
              <span className="ml-0.5 text-[13.5px] font-semibold text-gray-500 dark:text-white/55">명</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-end gap-1 h-40" role="img" aria-label="최근 14일 일별 활동 성도 막대 그래프">
        {days.map((t, i) => {
          const sunday = t.d.getDay() === 0
          const isLast = i === days.length - 1
          return (
            <div key={t.date} className="group relative flex-1 h-full flex flex-col justify-end items-center min-w-0">
              <span
                className={`mb-1 text-[12px] font-bold tabular-nums leading-none ${
                  sunday || isLast ? '' : 'opacity-0 group-hover:opacity-100'
                } ${sunday ? 'text-[var(--amber)]' : 'text-gray-700 dark:text-white/75'} transition-opacity`}
              >
                {t.active}
              </span>
              <div
                className={`w-full max-w-[28px] rounded-t-md transition-all duration-500 ${
                  sunday ? 'bg-[var(--amber-icon)]' : 'bg-brand'
                } ${t.active === 0 ? 'opacity-25' : sunday || isLast ? '' : 'opacity-50 group-hover:opacity-100'}`}
                style={{ height: `${Math.max(3, (t.active / max) * 100)}%` }}
                title={`${t.d.getMonth() + 1}월 ${t.d.getDate()}일 · ${t.active}명`}
              />
            </div>
          )
        })}
      </div>
      <div className="flex gap-1 mt-1.5 border-t border-gray-200/70 dark:border-white/[0.08] pt-1.5">
        {days.map((t, i) => {
          const sunday = t.d.getDay() === 0
          return (
            <span
              key={t.date}
              className={`flex-1 min-w-0 text-center text-[12px] leading-tight tabular-nums ${
                sunday ? 'font-bold text-[var(--amber)]' : i === days.length - 1 ? 'font-bold text-brand' : 'text-gray-500 dark:text-white/50'
              }`}
            >
              {sunday ? '주일' : t.d.getDate()}
            </span>
          )
        })}
      </div>
      <p className="mt-3 text-[13.5px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">
        기도·감사·묵상·말씀 읽기·필사·읽기 플랜 등 앱에서 무엇이든 한 번 이상 남긴 성도 수예요.
      </p>
    </>
  )
}

/* ── 푸시 도달 ────────────────────────────────── */
export const PushReach = ({ reach }: { reach: { subscribed: number; members: number; rate: number } }) => (
  <>
    <div className="flex items-end justify-between gap-3">
      <p className="text-ink-strong leading-none">
        <span className="text-[38px] font-extrabold tabular-nums tracking-tight">{reach.rate}</span>
        <span className="ml-0.5 text-[18px] font-bold text-gray-500 dark:text-white/55">%</span>
      </p>
      <p className="text-[14px] font-semibold text-gray-600 dark:text-white/60 tabular-nums">
        {reach.members.toLocaleString()}명 중 <b className="text-ink-strong">{reach.subscribed.toLocaleString()}</b>명
      </p>
    </div>
    <div className="mt-3 h-3 rounded-full bg-gray-100 dark:bg-white/[0.06] overflow-hidden">
      <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${Math.min(100, reach.rate)}%` }} />
    </div>
    <p className="mt-3 text-[14px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">
      알림을 켠 성도만 푸시를 받아요. 나머지 성도는 앱에 들어와야 소식을 볼 수 있어요.
    </p>
    <Link
      to="/admin/push"
      className="mt-4 flex items-center justify-center gap-1.5 h-11 rounded-xl bg-gray-100 dark:bg-white/[0.06] hover:bg-[var(--brand-soft-strong)] hover:text-brand text-[14.5px] font-bold text-gray-800 dark:text-white/85 transition-colors"
    >
      <I d={IC.send} size={16} />
      푸시 알림 보내기
    </Link>
  </>
)

/* ── 모든 관리 도구 ───────────────────────────── */
type TKey = keyof Translation

const BADGE_TONE: Record<Tone, string> = {
  urgent: 'bg-[var(--amber-soft-strong)] text-[var(--amber)]',
  warn: 'bg-[var(--brand-soft-strong)] text-brand',
  info: 'bg-gray-100 dark:bg-white/[0.08] text-gray-700 dark:text-white/75',
}

export const ToolDirectory = ({ badges }: { badges: Record<string, AdminMenuBadge> }) => {
  const { t } = useLanguage()
  return (
    <div className="divide-y divide-gray-200/70 dark:divide-white/[0.06]">
      {ADMIN_GROUPS.map(group => (
        <div key={group.titleKey} className="py-3 first:pt-0 last:pb-0 lg:flex lg:gap-4">
          <h3 className="px-2 pb-1 lg:pb-0 lg:pt-3 lg:w-[120px] lg:shrink-0 text-[13.5px] font-bold text-gray-500 dark:text-white/50">{t(group.titleKey)}</h3>
          <ul className="flex-1 min-w-0 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-3">
            {group.items
              .filter(item => item.path !== '/admin')
              .map(item => {
                const Icon = ADMIN_ICONS[item.key]
                const badge = badges[item.path]
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      title={t(`${item.key}Desc` as TKey)}
                      className="group flex items-center gap-2.5 h-11 px-2 rounded-xl hover:bg-gray-50 dark:hover:bg-white/[0.04] transition-colors"
                    >
                      <span className={`shrink-0 w-5 h-5 ${badge ? (badge.tone === 'urgent' ? 'text-[var(--amber)]' : 'text-brand') : 'text-gray-500 dark:text-white/50 group-hover:text-brand'} transition-colors`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className={`flex-1 min-w-0 truncate text-[15px] text-ink-strong group-hover:text-brand transition-colors ${badge ? 'font-bold' : 'font-medium'}`}>
                        {t(item.key)}
                      </span>
                      {badge && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12.5px] font-bold whitespace-nowrap ${BADGE_TONE[badge.tone]}`}>
                          {badge.short}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
    </div>
  )
}

/* ── 통계 화면 공용(돌봄 레이더·말씀 반응) ───────────── */

/** 관리자 통계 화면 머리 — 관리자 홈과 같은 크기·말투 */
export const StatHeader = ({
  eyebrow,
  title,
  sub,
  trailing,
  onBack,
}: {
  eyebrow: string
  title: string
  sub?: ReactNode
  trailing?: ReactNode
  onBack: () => void
}) => (
  <header className="px-4 pt-4 pb-2 lg:px-7 lg:pt-7 lg:pb-3 flex items-start gap-3">
    <button type="button" onClick={onBack} className="lg:hidden -ml-2 mt-0.5 p-1.5 rounded-xl text-gray-600 dark:text-white/70" aria-label="뒤로">
      <I d={IC.back} size={22} />
    </button>
    <div className="flex-1 min-w-0">
      <p className="text-[14px] font-semibold text-gray-600 dark:text-white/60">{eyebrow}</p>
      <h1 className="mt-1 text-[24px] lg:text-[28px] font-extrabold tracking-[-0.025em] text-ink-strong break-keep">{title}</h1>
      {sub && <p className="mt-1.5 text-[14px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">{sub}</p>}
    </div>
    {trailing && <div className="shrink-0 hidden lg:block pt-1">{trailing}</div>}
  </header>
)

/** 데스크 화면과 같은 회색 판 위 세그먼트 탭 */
export function Segmented<K extends string>({
  items,
  value,
  onChange,
  className = '',
}: {
  items: Array<{ key: K; label: string; count?: number }>
  value: K
  onChange: (k: K) => void
  className?: string
}) {
  return (
    <div role="tablist" className={`flex p-1 rounded-xl bg-gray-100 dark:bg-white/[0.06] ${className}`}>
      {items.map(it => (
        <button
          key={it.key}
          type="button"
          role="tab"
          aria-selected={value === it.key}
          onClick={() => onChange(it.key)}
          className={`flex-1 whitespace-nowrap px-3 h-9 rounded-lg text-[14px] font-semibold transition ${
            value === it.key
              ? 'bg-white dark:bg-white/[0.12] text-ink-strong shadow-sm'
              : 'text-gray-600 dark:text-white/60 hover:text-ink-strong'
          }`}
        >
          {it.label}
          {it.count !== undefined && (
            <span className={`ml-1.5 tabular-nums ${value === it.key ? 'text-brand' : ''}`}>{it.count.toLocaleString()}</span>
          )}
        </button>
      ))}
    </div>
  )
}

/** 큰 숫자 띠 — 칸마다 이름·숫자·단위·아랫줄 */
export const MetricBand = ({
  items,
  cols = 'grid-cols-2 lg:grid-cols-4',
}: {
  items: Array<{ key: string; label: string; value: number; unit: string; foot?: ReactNode }>
  cols?: string
}) => (
  <div className={`grid ${cols} gap-px rounded-2xl overflow-hidden bg-gray-200/70 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/[0.06]`}>
    {items.map(m => (
      <div key={m.key} className="bg-white dark:bg-card-dark px-4 py-3.5 min-w-0">
        <p className="text-[14px] font-semibold text-gray-600 dark:text-white/60 truncate">{m.label}</p>
        <p className="mt-1 text-ink-strong whitespace-nowrap">
          <span className="text-[28px] font-extrabold tabular-nums tracking-tight leading-none">{m.value.toLocaleString()}</span>
          <span className="ml-1 text-[14px] font-semibold text-gray-500 dark:text-white/55">{m.unit}</span>
        </p>
        {m.foot && <div className="mt-2 text-[13.5px] font-semibold">{m.foot}</div>}
      </div>
    ))}
  </div>
)

/** 가로 막대 한 줄 — 이름 | 막대 | 숫자 */
export const BarRow = ({ label, pct, value, labelWidth = 'w-[88px]' }: { label: ReactNode; pct: number; value: ReactNode; labelWidth?: string }) => (
  <div className="flex items-center gap-3">
    <span className={`${labelWidth} shrink-0 text-[14px] font-semibold text-gray-700 dark:text-white/75 truncate`}>{label}</span>
    <div className="flex-1 h-3 rounded-full bg-gray-100 dark:bg-white/[0.06] overflow-hidden">
      <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${Math.min(100, Math.max(2, pct))}%` }} />
    </div>
    <span className="shrink-0 min-w-[56px] text-right text-[14px] font-bold text-ink-strong tabular-nums whitespace-nowrap">{value}</span>
  </div>
)
