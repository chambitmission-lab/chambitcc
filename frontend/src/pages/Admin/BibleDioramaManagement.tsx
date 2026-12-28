// 성경 속 그 자리 쓰임새 (admin, /admin/bible-diorama)
// Single Responsibility: 몇 번 열고, 자리에 앉고, 끝까지 듣고, 말씀을 담아 갔는지 보기.
// 숫자는 횟수다(사람 수가 아니다) — 누가 봤는지는 서버에 남기지 않는다.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchDioramaStats, type DioramaEvent } from '../../api/bibleDioramaUsage'
import { bibleDioramaKeys } from '../../hooks/queryKeys'
import { can } from '../../utils/access'
import { showToast } from '../../utils/toast'
import { Bars, Tile } from './components/UsageBits'

const PERIODS = [7, 30, 90] as const
/** 날짜별 막대는 가장 최근 이만큼만 */
const DAILY_SHOWN = 14
const SCENE_NAMES: Record<string, string> = { feeding: '오병이어', walking: '물 위를 걸으심', sermon: '산상수훈' }

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—')
const dayLabel = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${Number(m)}월 ${Number(d)}일`
}

const BibleDioramaManagement = () => {
  const navigate = useNavigate()
  const admin = can('admin:access')
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30)

  useEffect(() => {
    if (!admin) {
      showToast('관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [admin, navigate])

  const stats = useQuery({
    queryKey: bibleDioramaKeys.stats(days),
    queryFn: () => fetchDioramaStats(days),
    enabled: admin,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  })
  const data = stats.data
  const sum = (e: DioramaEvent) => (data ? data.days.reduce((a, d) => a + d[e], 0) : 0)
  const start = sum('start')
  const end = sum('end')
  const kept = sum('card') + sum('note')

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100">
      <div className="max-w-[1040px] mx-auto px-4 pt-5 pb-16">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-start gap-2 w-full sm:w-auto sm:flex-1 min-w-0">
            <button type="button" onClick={() => navigate(-1)} className="lg:hidden flex-none -ml-2 p-1.5 rounded-xl text-gray-600 dark:text-white/70" aria-label="뒤로">
              <span className="material-icons-round">arrow_back</span>
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong break-keep">성경 속 그 자리 쓰임새</h1>
              <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">횟수로 세요(사람 수가 아니에요). 누가 봤는지는 남기지 않아요.</p>
            </div>
          </div>
          <div className="inline-flex flex-none ml-auto sm:ml-0 rounded-xl border border-gray-200 dark:border-white/10 p-0.5" role="radiogroup" aria-label="기간">
            {PERIODS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={days === d}
                onClick={() => setDays(d)}
                className={`h-9 px-3.5 rounded-[10px] text-[14px] font-bold whitespace-nowrap ${days === d ? 'bg-[var(--brand)] text-white' : 'text-gray-600 dark:text-white/60'}`}
              >
                {d}일
              </button>
            ))}
          </div>
        </div>

        {stats.isError && !data ? (
          <p className="mt-8 text-[15px] text-gray-600 dark:text-white/60">쓰임새를 불러오지 못했어요.</p>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap gap-3">
              <Tile label="화면을 엶" value={sum('open')} />
              <Tile label="자리에 앉음" value={start} note={`연 것의 ${percent(start, sum('open'))}`} />
              <Tile label="끝까지 들음" value={end} note={`앉은 것의 ${percent(end, start)}`} />
              <Tile label="말씀을 담아 감" value={kept} note={`말씀 카드 ${sum('card').toLocaleString()} · 묵상 ${sum('note').toLocaleString()}`} />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Bars
                title={`날짜별 앉은 횟수 (최근 ${Math.min(DAILY_SHOWN, days)}일)`}
                keepOrder
                rows={(data?.days ?? []).slice(-DAILY_SHOWN).map((d) => ({ label: dayLabel(d.day), value: d.start }))}
              />
              <section className="rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] px-4 py-4">
                <h2 className="text-[15.5px] font-extrabold text-ink-strong">이야기별</h2>
                {(data?.scenes ?? []).length === 0 ? (
                  <p className="mt-3 text-[14px] text-gray-500 dark:text-white/50">아직 기록이 없어요</p>
                ) : (
                  <ul className="mt-2">
                    {data!.scenes.map((s) => (
                      <li key={s.scene} className="py-3 border-t border-gray-100 dark:border-white/[0.06] first:border-t-0">
                        <p className="text-[15px] font-bold text-ink-strong">{SCENE_NAMES[s.scene] ?? s.scene}</p>
                        <p className="mt-1 text-[14px] tabular-nums text-gray-700 dark:text-white/75 break-keep">
                          앉음 <b className="text-ink-strong">{s.start.toLocaleString()}</b> · 끝까지 {s.end.toLocaleString()} ({percent(s.end, s.start)}) · 담아 감 {(s.card + s.note).toLocaleString()}
                          {s.act > 0 ? ` · 직접 누름 ${s.act.toLocaleString()}` : ''}{s.give > 0 ? ` · 떡을 건넴 ${s.give.toLocaleString()}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default BibleDioramaManagement
