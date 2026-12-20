// 기도제목 카드 (/pastor/prayer-cards) — 성도들이 낸 한 해 기도제목 카드를 교구·지구·구역별로 보고,
// 읽었음 확인·메모를 남기고, 종이로 걷힌 카드를 대신 옮겨 적는다. 지금은 목회자 모두가 모든 카드를 본다
// (나중에 담당 교구만 보게 하려면 서버 prayer_card_service._visible_query 한 곳에서 거른다).
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { StaffPrayerCard } from '../../api/prayerCard'
import { useDeletePrayerCard, useReviewPrayerCard, useStaffCampaigns, useStaffCards } from '../../hooks/usePrayerCard'
import PrayerCardPaper from '../../components/prayerCard/PrayerCardPaper'
import { firstLine, placeLabel } from '../../components/prayerCard/prayerCardUtils'
import PrayerCardSheet from '../../components/prayerCard/PrayerCardSheet'
import ProxyCardModal from '../../components/prayerCard/ProxyCardModal'
import { confirmDialog } from '../../utils/confirmDialog'
import { showToast } from '../../utils/toast'
import { EmptyHint, SectionCard, StatSpinner } from '../Admin/components/StatCards'
import PastorShell from './components/PastorShell'
import { inputCls, usePastorGate } from './components/pastorUtils'

type Filter = 'all' | 'visit' | 'unreviewed' | 'reviewed'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'visit', label: '심방 원함' },
  { key: 'unreviewed', label: '확인 전' },
  { key: 'reviewed', label: '확인함' },
]

const matches = (c: StaffPrayerCard, q: string) => {
  if (!q) return true
  const hay = [c.name, c.parish, c.zone, c.cell, c.item1, c.item2, c.item3, c.item4, c.etc].join(' ').toLowerCase()
  return hay.includes(q)
}

const PastorPrayerCards = () => {
  const pastor = usePastorGate()
  const { data: campaigns, isPending: loadingCampaigns } = useStaffCampaigns(pastor)
  const [pickedId, setCampaignId] = useState<number | null>(null)
  // 고르기 전엔 가장 최근 해
  const campaignId = pickedId ?? campaigns?.[0]?.id ?? null

  const { data, isPending } = useStaffCards(campaignId, pastor)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<number | null>(null)
  const [proxy, setProxy] = useState<StaffPrayerCard | null | undefined>(undefined)

  const items = useMemo(() => data?.items ?? [], [data])
  const stats = useMemo(
    () => ({
      total: items.length,
      visit: items.filter((c) => c.wants_visit).length,
      unreviewed: items.filter((c) => !c.reviewed).length,
      proxy: items.filter((c) => c.source === 'proxy').length,
    }),
    [items],
  )

  // 교구별로 묶는다(서버가 교구·지구·구역·이름 순으로 준다)
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const shown = items.filter(
      (c) =>
        matches(c, q) &&
        (filter === 'all' ||
          (filter === 'visit' && c.wants_visit) ||
          (filter === 'unreviewed' && !c.reviewed) ||
          (filter === 'reviewed' && c.reviewed)),
    )
    const out: { key: string; items: StaffPrayerCard[] }[] = []
    for (const c of shown) {
      const key = c.parish?.trim() || '교구 미기재'
      let g = out.find((x) => x.key === key)
      if (!g) out.push((g = { key, items: [] }))
      g.items.push(c)
    }
    return out
  }, [items, query, filter])

  const opened = openId != null ? (items.find((c) => c.id === openId) ?? null) : null

  return (
    <PastorShell>
      {loadingCampaigns && !campaigns ? (
        <StatSpinner label="기도제목 카드를 불러오는 중..." />
      ) : !campaigns?.length ? (
        <SectionCard title="기도제목 카드">
          <EmptyHint text="아직 연 기도제목 카드가 없습니다. 관리자 화면(관리 > 기도제목 카드)에서 해마다 카드를 엽니다." />
        </SectionCard>
      ) : (
        <>
          <SectionCard
            title="기도제목 카드"
            action={
              data && (
                <button
                  type="button"
                  onClick={() => setProxy(null)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand text-white text-[12.5px] font-bold"
                >
                  <span className="material-icons-outlined text-[16px]">add</span>종이 카드 대신 등록
                </button>
              )
            }
          >
            {campaigns.length > 1 && (
              <div className="flex gap-1.5 flex-wrap">
                {campaigns.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCampaignId(c.id)}
                    className={`px-3 py-1.5 rounded-full text-[12.5px] font-bold border transition-colors ${
                      c.id === campaignId
                        ? 'bg-brand text-white border-brand'
                        : 'border-gray-200 dark:border-white/10 text-gray-600 dark:text-white/65 hover:border-brand'
                    }`}
                  >
                    {c.year}년 · {c.card_count ?? 0}장
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              {[
                { label: '받은 카드', value: stats.total },
                { label: '심방 원함', value: stats.visit },
                { label: '확인 전', value: stats.unreviewed },
                { label: '대신 등록', value: stats.proxy },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/[0.06] px-2 py-2.5 text-center">
                  <p className="text-[18px] font-extrabold text-ink-strong tabular-nums">{s.value}</p>
                  <p className="text-[11.5px] text-gray-600 dark:text-white/60">{s.label}</p>
                </div>
              ))}
            </div>

            <input
              className={inputCls}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="이름 · 교구 · 구역 · 기도제목으로 찾기"
            />
            <div className="flex gap-1.5 flex-wrap">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 rounded-full text-[12.5px] font-semibold border transition-colors ${
                    filter === f.key
                      ? 'bg-[var(--brand-soft)] text-brand border-brand/40'
                      : 'border-gray-200 dark:border-white/10 text-gray-600 dark:text-white/65 hover:border-brand'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </SectionCard>

          {isPending && !data ? (
            <StatSpinner label="카드를 불러오는 중..." />
          ) : groups.length === 0 ? (
            <SectionCard title="카드">
              <EmptyHint text={items.length === 0 ? '아직 들어온 카드가 없습니다' : '조건에 맞는 카드가 없습니다'} />
            </SectionCard>
          ) : (
            groups.map((g) => (
              <SectionCard key={g.key} title={`${g.key} · ${g.items.length}장`}>
                <ul className="space-y-1.5">
                  {g.items.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(c.id)}
                        className="w-full text-left flex gap-3 px-3.5 py-3 rounded-xl border border-gray-100 dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.02] hover:border-brand transition-colors"
                      >
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[14px] font-bold text-ink-strong">{c.name}</span>
                            {placeLabel({ parish: null, zone: c.zone, cell: c.cell }) && (
                              <span className="text-[12px] text-gray-600 dark:text-white/60">
                                {placeLabel({ parish: null, zone: c.zone, cell: c.cell })}
                              </span>
                            )}
                            {c.wants_visit && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-soft)] text-brand text-[11px] font-bold">심방</span>
                            )}
                            {c.source === 'proxy' && (
                              <span className="px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-white/60 text-[11px] font-bold">
                                종이
                              </span>
                            )}
                          </span>
                          <span className="block mt-1 text-[12.5px] text-[#4b5563] dark:text-white/65 line-clamp-1">{firstLine(c)}</span>
                          {c.pastor_note && (
                            <span className="block mt-1 text-[12px] font-semibold text-brand line-clamp-1">→ {c.pastor_note}</span>
                          )}
                        </span>
                        <span
                          className={`material-icons-outlined text-[20px] self-center ${c.reviewed ? 'text-brand' : 'text-gray-300 dark:text-white/20'}`}
                          aria-label={c.reviewed ? '확인함' : '확인 전'}
                        >
                          {c.reviewed ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            ))
          )}
        </>
      )}

      {opened && data && (
        <CardDetail
          key={opened.id}
          card={opened}
          campaign={data.campaign}
          onClose={() => setOpenId(null)}
          onEdit={() => {
            setOpenId(null)
            setProxy(opened)
          }}
        />
      )}
      {proxy !== undefined && data && (
        <ProxyCardModal badge="PASTOR" campaign={data.campaign} card={proxy} onClose={() => setProxy(undefined)} />
      )}
    </PastorShell>
  )
}

const CardDetail = ({
  card,
  campaign,
  onClose,
  onEdit,
}: {
  card: StaffPrayerCard
  campaign: NonNullable<ReturnType<typeof useStaffCards>['data']>['campaign']
  onClose: () => void
  onEdit: () => void
}) => {
  const [note, setNote] = useState(card.pastor_note ?? '')
  const review = useReviewPrayerCard()
  const remove = useDeletePrayerCard()

  const toggleReviewed = () =>
    review.mutate(
      { cardId: card.id, data: { reviewed: !card.reviewed } },
      { onError: () => showToast('저장하지 못했습니다', 'error') },
    )

  const saveNote = () =>
    review.mutate(
      { cardId: card.id, data: { pastor_note: note } },
      {
        onSuccess: () => showToast('메모를 남겼어요', 'success'),
        onError: () => showToast('저장하지 못했습니다', 'error'),
      },
    )

  const del = async () => {
    const ok = await confirmDialog({
      title: '카드를 지울까요?',
      message: `${card.name}님의 ${campaign.year}년 카드`,
      description: '중복으로 들어온 카드를 정리할 때만 쓰세요. 되돌릴 수 없어요.',
      confirmText: '네, 지울게요',
      tone: 'danger',
    })
    if (!ok) return
    remove.mutate(card.id, {
      onSuccess: () => {
        showToast('카드를 지웠어요', 'success')
        onClose()
      },
      onError: () => showToast('지우지 못했습니다', 'error'),
    })
  }

  return (
    <PrayerCardSheet
      badge="PASTOR"
      title={`${card.name}님의 기도제목`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={() => void del()}
            className="px-4 py-3 rounded-xl border border-red-200 dark:border-red-400/30 text-red-500 text-[14px] font-semibold hover:bg-red-50 dark:hover:bg-red-500/10"
          >
            지우기
          </button>
          {card.source === 'proxy' && (
            <button
              type="button"
              onClick={onEdit}
              className="px-4 py-3 rounded-xl border border-gray-200 dark:border-white/[0.1] text-[14px] font-semibold text-gray-700 dark:text-white/75 hover:border-brand hover:text-brand"
            >
              고치기
            </button>
          )}
          <button
            type="button"
            disabled={review.isPending}
            onClick={toggleReviewed}
            className={`flex-1 py-3 rounded-xl text-[14px] font-bold disabled:opacity-50 ${
              card.reviewed ? 'bg-gray-100 dark:bg-white/[0.06] text-gray-700 dark:text-white/75' : 'bg-brand text-white'
            }`}
          >
            {card.reviewed ? '확인 취소' : '읽고 기도했어요'}
          </button>
        </>
      }
    >
      <div className="px-1 flex items-center gap-2 flex-wrap text-[12.5px] text-gray-600 dark:text-white/60">
        <span>{card.source === 'proxy' ? `종이 카드 · ${card.entered_by_name ?? ''} 입력` : '성도가 앱에서 직접 씀'}</span>
        {card.reviewed && card.reviewed_by_name && (
          <span className="font-semibold text-brand">· {card.reviewed_by_name} 확인</span>
        )}
        {card.user_id && (
          <Link to={`/pastor/members/${card.user_id}`} className="font-semibold text-brand hover:underline">
            성도 명부 보기
          </Link>
        )}
      </div>

      <PrayerCardPaper campaign={campaign} value={card} readOnly />

      <div className="rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-card-dark p-4 space-y-2">
        <p className="text-[13px] font-bold text-ink-strong">교역자 메모</p>
        <p className="text-[12px] text-gray-500 dark:text-white/50">교역자끼리만 봅니다. 성도 본인에게는 보이지 않아요.</p>
        <textarea
          className={`${inputCls} min-h-[80px] resize-y`}
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
          placeholder="예: 3월 첫 주 가정 심방 예정"
        />
        <button
          type="button"
          disabled={review.isPending || note === (card.pastor_note ?? '')}
          onClick={saveNote}
          className="w-full py-2.5 rounded-xl border border-brand text-brand text-[13.5px] font-bold disabled:opacity-40"
        >
          메모 저장
        </button>
      </div>
    </PrayerCardSheet>
  )
}

export default PastorPrayerCards
