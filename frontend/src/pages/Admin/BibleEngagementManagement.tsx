// 말씀 반응 — 2026-11-30 관리자 홈과 같은 말투로 개편(흰 카드·큰 숫자·13px 이상 글씨, 이모지 없음).
import { useState, useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { showToast } from '../../utils/toast'
import { adminKeys } from '../../hooks/queryKeys'
import {
  fetchBibleEngagement,
  type BibleEngagementData,
  type EngagementVerse,
} from '../../api/admin'
import { BarRow, DashCard, DashSkeleton, MetricBand, Segmented, StatHeader } from './components/DashboardParts'
import { STAT_FRAME_CLS, STAT_PAGE_CLS } from './components/deskUtils'
import { I } from './components/deskBits'
import { DESK_IC } from './components/deskIcons'
import { can } from '../../utils/access'

export type EngagementPeriod = 'all' | '7' | '30' | '90'
type TopTab = 'favorites' | 'notes' | 'underlines'

const PERIODS: Array<{ key: EngagementPeriod; label: string }> = [
  { key: '7', label: '7일' },
  { key: '30', label: '30일' },
  { key: '90', label: '90일' },
  { key: 'all', label: '전체' },
]

const TOP_TABS: Array<{ key: TopTab; label: string }> = [
  { key: 'favorites', label: '즐겨찾기' },
  { key: 'notes', label: '묵상 노트' },
  { key: 'underlines', label: '밑줄 단어' },
]

/** 밑줄 단어 탭: 본문 미리보기에서 밑줄 그어진 단어를 강조해서 보여준다 */
const renderTextWithWords = (text: string, words?: string[]): ReactNode => {
  if (!words?.length) return text
  const ranges: Array<[number, number]> = []
  for (const word of words) {
    if (!word) continue
    const idx = text.indexOf(word)
    if (idx >= 0) ranges.push([idx, idx + word.length])
  }
  if (!ranges.length) return text
  ranges.sort((a, b) => a[0] - b[0])

  const parts: ReactNode[] = []
  let cursor = 0
  ranges.forEach(([start, end], i) => {
    if (start < cursor) return
    if (start > cursor) parts.push(text.slice(cursor, start))
    parts.push(
      <span key={i} className="font-bold text-brand underline decoration-2 underline-offset-2">
        {text.slice(start, end)}
      </span>
    )
    cursor = end
  })
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}

const BibleEngagementManagement = () => {
  const navigate = useNavigate()
  const [period, setPeriod] = useState<EngagementPeriod>('7')
  const admin = can('admin:access')

  useEffect(() => {
    if (!admin) {
      showToast('관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [admin, navigate])

  const { data, isPending, isError } = useQuery<BibleEngagementData>({
    queryKey: adminKeys.bibleEngagement(period),
    queryFn: () => fetchBibleEngagement(period === 'all' ? undefined : Number(period)),
    enabled: admin,
    // 기간 전환 시 스켈레톤 대신 이전 데이터를 유지해 깜빡임 방지
    placeholderData: keepPreviousData,
  })

  useEffect(() => {
    if (isError) showToast('통계를 불러오는데 실패했습니다', 'error')
  }, [isError])

  return (
    <BibleEngagementView
      data={data}
      loading={isPending && !data}
      period={period}
      onPeriod={setPeriod}
      onBack={() => navigate(-1)}
      onOpenVerse={v => navigate(`/bible/${v.book_number}/${v.chapter}`)}
    />
  )
}

/** 화면 본체 — DEV 미리보기 /#/dev/bible-engagement 가 표본으로 띄운다 */
export const BibleEngagementView = ({
  data,
  loading,
  period,
  onPeriod,
  onBack,
  onOpenVerse,
}: {
  data: BibleEngagementData | undefined
  loading: boolean
  period: EngagementPeriod
  onPeriod: (p: EngagementPeriod) => void
  onBack: () => void
  onOpenVerse: (v: EngagementVerse) => void
}) => {
  const [topTab, setTopTab] = useState<TopTab>('favorites')
  const topList: EngagementVerse[] = data
    ? topTab === 'favorites'
      ? data.top_favorites
      : topTab === 'notes'
        ? data.top_notes
        : data.top_underlines
    : []
  const maxBook = data?.book_distribution[0]?.count || 1
  const periodPicker = <Segmented items={PERIODS} value={period} onChange={onPeriod} className="lg:w-[300px]" />
  const people = (n: number) => <span className="text-brand">{n.toLocaleString()}명 참여</span>

  return (
    <div className={STAT_PAGE_CLS}>
      <div className={STAT_FRAME_CLS}>
        <StatHeader
          eyebrow="관리자 · 현황"
          title="말씀 반응"
          sub="성도들이 어느 말씀에 머무는지 모은 익명 집계예요. 누가 남겼는지와 노트 내용은 보이지 않아요."
          trailing={periodPicker}
          onBack={onBack}
        />
        <div className="px-4 pt-1 lg:hidden">{periodPicker}</div>

        <div className="px-4 lg:px-7 pt-3 space-y-4 lg:space-y-5">
          {data ? (
            <MetricBand
              items={[
                { key: 'fav', label: '즐겨찾기', value: data.summary.favorites.total, unit: '건', foot: people(data.summary.favorites.users) },
                { key: 'note', label: '묵상 노트', value: data.summary.notes.total, unit: '건', foot: people(data.summary.notes.users) },
                { key: 'hl', label: '하이라이트', value: data.summary.highlights.total, unit: '건', foot: people(data.summary.highlights.users) },
                { key: 'word', label: '단어 밑줄', value: data.summary.word_notes.total, unit: '건', foot: people(data.summary.word_notes.users) },
              ]}
            />
          ) : loading ? (
            <DashSkeleton h={116} />
          ) : (
            <DashCard title="말씀 반응">
              <p className="py-8 text-center text-[14.5px] text-gray-600 dark:text-white/60">통계를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
            </DashCard>
          )}

          {(data || loading) && (
            <div className="grid gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
              <DashCard
                title="많이 머문 구절"
                aside={<span className="text-[13.5px] font-semibold text-gray-500 dark:text-white/55">상위 10개</span>}
              >
                <Segmented items={TOP_TABS} value={topTab} onChange={setTopTab} className="mb-3" />
                {!data ? (
                  <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <DashSkeleton key={i} h={72} />)}</div>
                ) : topList.length === 0 ? (
                  <EmptyNote text="이 기간에는 아직 기록이 없어요" />
                ) : (
                  <>
                    <ol className="-mx-1.5">
                      {topList.map((item, index) => (
                        <li key={item.verse_id}>
                          <button
                            type="button"
                            onClick={() => onOpenVerse(item)}
                            className="group w-full text-left flex items-start gap-3 px-2.5 py-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/[0.04] transition-colors"
                          >
                            <span
                              className={`shrink-0 w-8 text-center text-[22px] leading-[26px] font-extrabold tabular-nums ${
                                index < 3 ? 'text-brand' : 'text-gray-400 dark:text-white/35'
                              }`}
                            >
                              {index + 1}
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block text-[15.5px] font-bold text-ink-strong tracking-[-0.01em] group-hover:text-brand transition-colors">
                                {item.book_name} {item.chapter}:{item.verse}
                              </span>
                              <span className="block mt-0.5 text-[14px] text-gray-600 dark:text-white/65 leading-relaxed line-clamp-2 break-keep">
                                {renderTextWithWords(item.text, item.words)}
                              </span>
                            </span>
                            <span className="shrink-0 text-right pt-0.5">
                              <span className="block text-[15px] font-extrabold text-ink-strong tabular-nums whitespace-nowrap">{item.users}명</span>
                              {item.count !== item.users && (
                                <span className="block text-[13px] font-semibold text-gray-500 dark:text-white/55 tabular-nums whitespace-nowrap">{item.count}건</span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-3 flex items-start gap-1.5 text-[13.5px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">
                      <I d={DESK_IC.book} size={15} className="shrink-0 mt-[3px]" />
                      구절을 누르면 그 장으로 가요. 밑줄·하이라이트는 각자 자기 것만 보여서, 본문에는 다른 성도의 기록이 나오지 않아요.
                    </p>
                  </>
                )}
              </DashCard>

              <div className="space-y-4 lg:space-y-5">
                <DashCard title="많이 찾은 단어">
                  {!data ? (
                    <DashSkeleton h={90} />
                  ) : data.top_words.length === 0 ? (
                    <EmptyNote text="아직 단어장 기록이 없어요" />
                  ) : (
                    <div className="flex gap-1.5 flex-wrap">
                      {data.top_words.map((w, i) => (
                        <span
                          key={w.word}
                          className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[14.5px] font-semibold ${
                            i < 3 ? 'bg-[var(--brand-soft-strong)] text-ink-strong' : 'bg-gray-100 dark:bg-white/[0.06] text-gray-800 dark:text-white/80'
                          }`}
                        >
                          {w.word}
                          <span className="text-[13px] font-bold text-brand tabular-nums">{w.count}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </DashCard>

                <DashCard title="책별로 보면">
                  {!data ? (
                    <DashSkeleton h={200} />
                  ) : data.book_distribution.length === 0 ? (
                    <EmptyNote text="아직 기록이 없어요" />
                  ) : (
                    <div className="space-y-2.5">
                      {data.book_distribution.map(book => (
                        <BarRow
                          key={book.book_number}
                          label={book.book_name}
                          pct={(book.count / maxBook) * 100}
                          value={`${book.count.toLocaleString()}건`}
                          labelWidth="w-[72px]"
                        />
                      ))}
                    </div>
                  )}
                </DashCard>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const EmptyNote = ({ text }: { text: string }) => (
  <p className="px-4 py-6 rounded-2xl bg-gray-50 dark:bg-white/[0.03] text-center text-[14.5px] font-semibold text-gray-600 dark:text-white/60">{text}</p>
)

export default BibleEngagementManagement
