// 말씀 카드 쓰임새 (admin, /admin/photo-verse)
// Single Responsibility: 말씀 카드 화면에 얼마나 들어와 어디까지 갔는지 보기 + 교회 카드 벽에 걸린 카드 살피기(내리기) + 신고된 댓글 살피기.
// 숫자는 횟수다(사람 수가 아니다) — 누가 했는지는 서버에 남기지 않는다.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clearCommentReports, deleteWallComment, fetchPhotoVerseStats, fetchReportedComments } from '../../api/photoVerse'
import type { ReportedComment, WallCard } from '../../api/photoVerse'
import { photoVerseKeys } from '../../hooks/queryKeys'
import { can } from '../../utils/access'
import { confirmDialog } from '../../utils/confirmDialog'
import { showToast } from '../../utils/toast'
import { OCCASIONS } from '../Bible/PhotoVerse/occasions'
import { useWall, useWallMutations, wallCards } from '../Bible/PhotoVerse/useWall'
import { Bars, Tile } from './components/UsageBits'

const PERIODS = [7, 30, 90] as const

const START_LABEL: Record<string, string> = {
  'start:photo': '내 사진 고르기',
  'start:bg': '감성 배경',
  'start:sample': '예시 카드',
  'start:sermon_ready': '이번 주 설교 완성 카드',
  'start:sermon': '설교 본문에서 고르기',
  'start:theme': '올해의 말씀',
  'start:draw': '말씀 뽑기',
  'start:remix': '받은 스타일',
  'start:resume': '이어서 만들기',
}
const EXPORT_LABEL: Record<string, string> = {
  'export:save': '저장',
  'export:share': '공유 시트',
  'export:kakao': '카카오톡 엽서',
  'export:motion': '움직이는 카드 열기',
  'export:style_link': '스타일 링크 복사',
}
const OPEN_LABEL: Record<string, string> = {
  'open:direct': '메뉴·홈에서 바로',
  'open:verse': '다른 화면에서 말씀을 들고',
  'open:sermon': '설교 화면에서',
  'open:remix': '받은 스타일 링크로',
}
const WALL_LABEL: Record<string, string> = {
  'wall:view': '카드 벽 열어 봄',
  'wall:post': '카드 걸기',
  'wall:remix': '벽의 스타일로 만들기',
}

const startLabel = (event: string): string => {
  if (START_LABEL[event]) return START_LABEL[event]
  const occasion = OCCASIONS.find((o) => `start:occasion:${o.id}` === event)
  return occasion ? `상황별 · ${occasion.nameKo}` : event
}

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—')

const PhotoVerseManagement = () => {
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
    queryKey: photoVerseKeys.stats(days),
    queryFn: () => fetchPhotoVerseStats(days),
    enabled: admin,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  })
  const wall = useWall(false, admin)
  const cards = wallCards(wall.data)
  const { remove } = useWallMutations()
  const queryClient = useQueryClient()
  const reported = useQuery({
    queryKey: photoVerseKeys.reported(),
    queryFn: fetchReportedComments,
    enabled: admin,
    refetchOnMount: 'always',
  })

  /** 신고된 댓글을 지우거나(remove) 신고를 걷는다(keep) — 어느 쪽이든 이 목록에서는 빠진다 */
  const settle = async (c: ReportedComment, how: 'remove' | 'keep') => {
    if (how === 'remove' && !(await confirmDialog({ message: '이 댓글을 지울까요?', confirmText: '네, 지울게요', tone: 'danger' }))) return
    try {
      await (how === 'remove' ? deleteWallComment(c.id) : clearCommentReports(c.id))
      queryClient.setQueryData<ReportedComment[]>(photoVerseKeys.reported(), (prev) => (prev ?? []).filter((x) => x.id !== c.id))
      void queryClient.invalidateQueries({ queryKey: photoVerseKeys.comments(c.card_id) })
      showToast(how === 'remove' ? '댓글을 지웠어요' : '신고를 걷었어요. 댓글이 다시 보여요', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '처리하지 못했어요', 'error')
    }
  }

  const totals = stats.data?.totals ?? {}
  const opened = totals.open ?? 0
  const made = totals.made ?? 0
  const exported = (totals['export:save'] ?? 0) + (totals['export:share'] ?? 0) + (totals['export:kakao'] ?? 0)
  const rowsOf = (prefix: string, label: (event: string) => string) =>
    Object.entries(totals)
      .filter(([event]) => event.startsWith(prefix))
      .map(([event, value]) => ({ label: label(event), value }))

  const takeDown = async (card: WallCard) => {
    if (!(await confirmDialog({ message: `${card.ref_label} 카드를 벽에서 내릴까요?`, confirmText: '네, 내릴게요', tone: 'danger' }))) return
    try {
      await remove(card.id)
      showToast('카드를 내렸어요', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '카드를 내리지 못했어요', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100">
      <div className="max-w-[1040px] mx-auto px-4 pt-5 pb-16">
        <div className="flex flex-wrap items-center gap-3">
          {/* 좁은 화면에선 제목이 한 줄을 다 쓰고, 기간 단추는 그 아래 줄로 내려간다(제목 끝 글자가 혼자 떨어지지 않게) */}
          <div className="flex items-start gap-2 w-full sm:w-auto sm:flex-1 min-w-0">
            <button type="button" onClick={() => navigate(-1)} className="lg:hidden flex-none -ml-2 p-1.5 rounded-xl text-gray-600 dark:text-white/70" aria-label="뒤로">
              <span className="material-icons-round">arrow_back</span>
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong break-keep">말씀 카드 쓰임새</h1>
              <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">횟수로 세요(사람 수가 아니에요). 누가 했는지는 남기지 않아요.</p>
            </div>
          </div>
          <div className="inline-flex flex-none rounded-xl border border-gray-200 dark:border-white/10 p-0.5" role="radiogroup" aria-label="기간">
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

        {stats.isError && !stats.data ? (
          <p className="mt-8 text-[15px] text-gray-600 dark:text-white/60">쓰임새를 불러오지 못했어요.</p>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap gap-3">
              <Tile label="화면에 들어옴" value={opened} />
              <Tile label="카드가 만들어짐" value={made} note={`들어온 것의 ${percent(made, opened)}`} />
              <Tile label="저장·공유·카톡" value={exported} note={`만들어진 것의 ${percent(exported, made)}`} />
              <Tile label="카드 벽에 걸린 카드" value={stats.data?.wall_cards ?? 0} />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Bars title="무엇으로 시작했나" rows={rowsOf('start:', startLabel)} />
              <Bars title="어떻게 내보냈나" rows={rowsOf('export:', (e) => EXPORT_LABEL[e] ?? e)} />
              <Bars title="어디서 들어왔나" rows={rowsOf('open:', (e) => OPEN_LABEL[e] ?? e)} />
              <Bars title="카드 벽" rows={rowsOf('wall:', (e) => WALL_LABEL[e] ?? e)} />
            </div>
          </>
        )}

        <section className="mt-8">
          <h2 className="text-[17px] font-extrabold text-ink-strong">신고된 댓글</h2>
          <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">세 사람이 신고한 댓글은 살피기 전에도 모두에게 가려져 있어요.</p>
          {!reported.data || reported.data.length === 0 ? (
            <p className="mt-4 text-[14px] text-gray-500 dark:text-white/50">{reported.isLoading ? '불러오는 중…' : reported.isError ? '신고된 댓글을 불러오지 못했어요' : '신고된 댓글이 없어요'}</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {reported.data.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] p-3">
                  {c.thumb_url && <img src={c.thumb_url} alt="" loading="lazy" className="w-12 h-[60px] rounded-lg object-cover bg-gray-100 dark:bg-white/[0.06]" />}
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-[15px] text-ink-strong break-words">{c.body}</p>
                    <p className="mt-1 text-[13px] text-gray-500 dark:text-white/50">
                      {c.author_name} · {c.ref_label} 카드 · 신고 {c.reports}명{c.hidden ? ' · 지금 가려져 있음' : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void settle(c, 'keep')} className="h-10 px-3.5 rounded-xl border border-gray-200 dark:border-white/10 text-[14px] font-bold text-gray-700 dark:text-white/75">
                      괜찮아요
                    </button>
                    <button type="button" onClick={() => void settle(c, 'remove')} className="h-10 px-3.5 rounded-xl bg-red-600 text-white text-[14px] font-bold">
                      지우기
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-[17px] font-extrabold text-ink-strong">카드 벽에 걸린 카드</h2>
          <p className="mt-0.5 text-[13.5px] leading-[1.5] text-gray-500 dark:text-white/50 break-keep">어울리지 않는 카드는 여기서 내릴 수 있어요.</p>
          {cards.length === 0 ? (
            <p className="mt-4 text-[14px] text-gray-500 dark:text-white/50">{wall.isLoading ? '불러오는 중…' : '아직 걸린 카드가 없어요'}</p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {cards.map((card) => (
                <li key={card.id} className="rounded-2xl border border-gray-200/70 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] p-2">
                  <a href={card.image_url} target="_blank" rel="noreferrer" className="block aspect-[4/5] rounded-xl overflow-hidden bg-gray-100 dark:bg-white/[0.06]">
                    <img src={card.thumb_url ?? card.image_url} alt={card.verse_text ?? card.ref_label} loading="lazy" className="w-full h-full object-cover" />
                  </a>
                  <p className="mt-2 truncate text-[14px] font-bold text-ink-strong">{card.ref_label}</p>
                  <p className="truncate text-[12.5px] text-gray-500 dark:text-white/50">{card.author_name ?? '이름 없이 건 카드'}</p>
                  <button type="button" onClick={() => void takeDown(card)} className="mt-1.5 w-full h-9 rounded-xl border border-gray-200 dark:border-white/10 text-[13.5px] font-bold text-gray-700 dark:text-white/75">
                    내리기
                  </button>
                </li>
              ))}
            </ul>
          )}
          {wall.hasNextPage && (
            <button type="button" disabled={wall.isFetchingNextPage} onClick={() => void wall.fetchNextPage()} className="mt-4 w-full h-11 rounded-xl border border-gray-200 dark:border-white/10 text-[14px] font-bold text-gray-700 dark:text-white/75">
              더 보기
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

export default PhotoVerseManagement
