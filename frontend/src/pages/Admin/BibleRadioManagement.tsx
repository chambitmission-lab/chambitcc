// 성경 라디오 쓰임새 (admin, /admin/bible-radio)
// Single Responsibility: 라디오를 얼마나 켜고, 어떤 장면을 끝까지 듣고 어디서 넘기는지 보기.
// 숫자는 횟수다(사람 수가 아니다) — 누가 들었는지는 서버에 남기지 않는다.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchBibleRadioStats } from '../../api/bibleRadio'
import { bibleRadioKeys } from '../../hooks/queryKeys'
import { can } from '../../utils/access'
import { showToast } from '../../utils/toast'
import { CHANNEL_NAMES, RADIO_SERIES, chapterLabel, type ChannelId } from '../Bible/Radio/catalog'
import { Bars, Tile } from './components/UsageBits'

const PERIODS = [7, 30, 90] as const
/** 날짜별 막대는 가장 최근 이만큼만 — 90일을 다 그리면 읽을 수 없다 */
const DAILY_SHOWN = 14
/** 이보다 적게 틀어진 장면의 비율은 믿을 수 없다 — 비율 대신 줄표를 적는다 */
const RATE_MIN_PLAYS = 5

/** 들어온 길 이름 — api/bibleRadio.ts RADIO_SOURCES */
const SOURCE_NAMES: Record<string, string> = { home: '홈 배너', hub: '성경 허브 타일', kakao: '카카오톡 링크', qr: 'QR(주보)', scene: '받은 장면 링크', link: '주소로 바로 · 검색' }

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—')
const hours = (mins: number) => (mins >= 60 ? `${Math.floor(mins / 60)}시간 ${mins % 60}분` : `${mins}분`)
const dayLabel = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${Number(m)}월 ${Number(d)}일`
}

const BibleRadioManagement = () => {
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
    queryKey: bibleRadioKeys.stats(days),
    queryFn: () => fetchBibleRadioStats(days),
    enabled: admin,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  })

  /** 열쇠 → 화면에 적을 이름. 장면 토막은 편성표에서, 장 단위로 세던 때의 열쇠는 장 이름으로 */
  const names = useMemo(() => {
    const map = new Map<string, { title: string; ref: string }>()
    // 여러 채널이 같은 장면을 틀면 한 줄로 모인다 — 이름은 먼저 편성된 묶음의 것
    for (const s of RADIO_SERIES) for (const t of s.tracks) if (!map.has(t.sceneKey)) map.set(t.sceneKey, { title: t.title, ref: t.ref })
    return map
  }, [])
  const nameOf = (key: string) => {
    const known = names.get(key)
    if (known) return known
    const [book, chapter, verse] = key.split('_').map(Number)
    return verse ? { title: '지금 편성에 없는 장면', ref: `${chapterLabel(book, chapter)} ${verse}절부터` } : { title: '장 통째로 틀던 때', ref: chapterLabel(book, chapter) }
  }

  const data = stats.data
  const sum = (pick: (d: NonNullable<typeof data>['days'][number]) => number) => (data ? data.days.reduce((a, d) => a + pick(d), 0) : 0)
  const on = sum((d) => d.on)
  const plays = sum((d) => d.plays)
  const dones = sum((d) => d.dones)
  const skips = sum((d) => d.skips)
  const earlies = sum((d) => d.earlies)
  const mins = sum((d) => d.mins)
  const tracks = data?.tracks ?? []
  const sources = data?.sources ?? []

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100">
      <div className="max-w-[1040px] mx-auto px-4 pt-5 pb-16">
        <div className="flex flex-wrap items-center gap-3">
          {/* 좁은 화면에선 제목이 한 줄을 다 쓰고, 단추들은 그 아래 줄로 내려간다(제목이 세로로 눌리지 않게) */}
          <div className="flex items-start gap-2 w-full sm:w-auto sm:flex-1 min-w-0">
            <button type="button" onClick={() => navigate(-1)} className="lg:hidden flex-none -ml-2 p-1.5 rounded-xl text-gray-600 dark:text-white/70" aria-label="뒤로">
              <span className="material-icons-round">arrow_back</span>
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong break-keep">성경 라디오 쓰임새</h1>
              <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">횟수로 세요(사람 수가 아니에요). 누가 들었는지는 남기지 않아요.</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/bible/radio', { state: { from: 'admin' } })} className="h-9 px-3.5 rounded-xl border border-gray-200 dark:border-white/10 text-[14px] font-bold text-gray-700 dark:text-white/75 whitespace-nowrap">
            라디오 열어 보기
          </button>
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
              <Tile label="라디오를 켬" value={on} />
              <Tile label="들은 시간" value={hours(mins)} note={on > 0 ? `한 번 켜면 평균 ${Math.round(mins / on)}분` : undefined} />
              <Tile label="틀어진 장면" value={plays} />
              <Tile label="끝까지 들음" value={dones} note={`틀어진 것의 ${percent(dones, plays)}`} />
              <Tile label="다음으로 넘김" value={skips} note={`그중 30초 안에 ${earlies.toLocaleString()}번`} />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Bars
                title={`날짜별 켠 횟수 (최근 ${Math.min(DAILY_SHOWN, days)}일)`}
                keepOrder
                rows={(data?.days ?? []).slice(-DAILY_SHOWN).map((d) => ({ label: dayLabel(d.day), value: d.on }))}
              />
              <Bars
                title="직접 고른 채널"
                rows={(data?.channels ?? []).map((c) => ({ label: CHANNEL_NAMES[c.channel as ChannelId] ?? c.channel, value: c.tunes }))}
              />
            </div>

            <section className="mt-4 rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] px-4 py-4">
              <h2 className="text-[15.5px] font-extrabold text-ink-strong">들어온 길</h2>
              <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">
                어느 입구로 라디오 화면에 들어왔고, 그중 몇 번이 켜기로 이어졌는지예요. 나누는 링크 끝에 ?from=kakao · ?from=qr 을 붙이면 따로 세요.
              </p>
              {sources.length === 0 ? (
                <p className="mt-3 text-[14px] text-gray-500 dark:text-white/50">아직 기록이 없어요</p>
              ) : (
                <ul className="mt-2">
                  {sources.map((s) => (
                    <li key={s.source} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 border-t border-gray-100 dark:border-white/[0.06] first:border-t-0">
                      <span className="flex-1 min-w-[8rem] text-[15px] font-bold text-ink-strong break-keep">{SOURCE_NAMES[s.source] ?? s.source}</span>
                      <span className="text-[14px] tabular-nums text-gray-700 dark:text-white/75 whitespace-nowrap">
                        들어옴 <b className="text-ink-strong">{s.visits.toLocaleString()}</b> · 켬 {s.starts.toLocaleString()}
                        {s.visits >= RATE_MIN_PLAYS ? ` (${percent(s.starts, s.visits)})` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-4 rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] px-4 py-4">
              <h2 className="text-[15.5px] font-extrabold text-ink-strong">장면별</h2>
              <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">
                많이 틀어진 차례예요. 끝까지 들은 비율이 낮고 30초 안에 넘긴 수가 많은 장면은 편성에서 빼거나 자리를 바꿔 볼 만해요.
              </p>
              {tracks.length === 0 ? (
                <p className="mt-3 text-[14px] text-gray-500 dark:text-white/50">아직 기록이 없어요</p>
              ) : (
                <>
                <ul className="mt-3 sm:hidden">
                  {tracks.map((t) => {
                    const name = nameOf(t.key)
                    return (
                      <li key={t.key} className="py-3 border-t border-gray-100 dark:border-white/[0.06]">
                        <p className="text-[15px] font-bold text-ink-strong break-keep">{name.title}</p>
                        <p className="text-[13px] text-gray-500 dark:text-white/50">{name.ref}</p>
                        <p className="mt-1.5 text-[14px] tabular-nums text-gray-700 dark:text-white/75">
                          틀어짐 <b className="text-ink-strong">{t.plays.toLocaleString()}</b> · 끝까지 {t.dones.toLocaleString()}
                          {t.plays >= RATE_MIN_PLAYS ? ` (${percent(t.dones, t.plays)})` : ''} · 넘김 {t.skips.toLocaleString()} · 30초 안에 {t.earlies.toLocaleString()}
                        </p>
                      </li>
                    )
                  })}
                </ul>
                <div className="mt-3 hidden sm:block overflow-x-auto">
                  <table className="w-full min-w-[560px] text-[14px]">
                    <thead>
                      <tr className="text-left text-[13px] text-gray-500 dark:text-white/50">
                        <th className="py-2 pr-3 font-semibold">장면</th>
                        <th className="py-2 px-2 font-semibold text-right">틀어짐</th>
                        <th className="py-2 px-2 font-semibold text-right">끝까지</th>
                        <th className="py-2 px-2 font-semibold text-right">넘김</th>
                        <th className="py-2 pl-2 font-semibold text-right">30초 안에</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tracks.map((t) => {
                        const name = nameOf(t.key)
                        return (
                          <tr key={t.key} className="border-t border-gray-100 dark:border-white/[0.06]">
                            <td className="py-2.5 pr-3">
                              <span className="font-bold text-ink-strong">{name.title}</span>
                              <span className="ml-2 text-[13px] text-gray-500 dark:text-white/50">{name.ref}</span>
                            </td>
                            <td className="py-2.5 px-2 text-right tabular-nums font-bold text-ink-strong">{t.plays.toLocaleString()}</td>
                            <td className="py-2.5 px-2 text-right tabular-nums">
                              {t.dones.toLocaleString()}
                              <span className="ml-1.5 text-[13px] text-gray-500 dark:text-white/50">{t.plays >= RATE_MIN_PLAYS ? percent(t.dones, t.plays) : '—'}</span>
                            </td>
                            <td className="py-2.5 px-2 text-right tabular-nums">{t.skips.toLocaleString()}</td>
                            <td className="py-2.5 pl-2 text-right tabular-nums">{t.earlies.toLocaleString()}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}

export default BibleRadioManagement
