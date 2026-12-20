// 기도제목 카드 관리 (admin, /admin/prayer-cards)
// 해마다 카드 열기 · 성도 받기 켜고 끄기 · 홈 배너 기간(연말·연초) · 주제 말씀/안내문,
// 그리고 어르신들이 종이로 낸 카드를 대신 옮겨 적기.
// 목양 데이터 원칙대로 관리자(목회자 아님)는 자기가 옮겨 적은 카드만 본다 — 성도들이 앱에서 쓴 카드는 목회자 화면(/pastor/prayer-cards)에서.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { PrayerCardCampaign, StaffPrayerCard } from '../../api/prayerCard'
import {
  useDeleteCampaign,
  useDeletePrayerCard,
  useSaveCampaign,
  useStaffCampaigns,
  useStaffCards,
} from '../../hooks/usePrayerCard'
import ProxyCardModal from '../../components/prayerCard/ProxyCardModal'
import { firstLine, placeLabel } from '../../components/prayerCard/prayerCardUtils'
import { can, isPastor } from '../../utils/access'
import { confirmDialog } from '../../utils/confirmDialog'
import { showToast } from '../../utils/toast'
import { AdminPageHeader, EmptyHint, SectionCard, StatSpinner } from './components/StatCards'

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] text-[14px] text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-brand transition-colors'

const DEFAULT_THEME = { theme_text: '일천강국의 소망을 품고, 한 영혼을 주님께로!', theme_ref: '이사야 60:1, 22' }

const Toggle = ({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    onClick={() => onChange(!on)}
    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border border-gray-200 dark:border-white/[0.08] text-left hover:border-brand transition-colors"
  >
    <span className="flex-1 min-w-0">
      <span className="block text-[14px] font-bold text-ink-strong">{label}</span>
      <span className="block text-[12px] text-gray-600 dark:text-white/60">{hint}</span>
    </span>
    <span className={`relative w-11 h-6 rounded-full transition-colors ${on ? 'bg-brand' : 'bg-gray-300 dark:bg-white/20'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </span>
  </button>
)

/** 카드 한 해 설정 — 바로 저장되는 스위치 + 글 칸은 '설정 저장' */
const CampaignSettings = ({ campaign }: { campaign: PrayerCardCampaign }) => {
  const save = useSaveCampaign()
  const remove = useDeleteCampaign()
  const [draft, setDraft] = useState({
    title: campaign.title,
    theme_text: campaign.theme_text ?? '',
    theme_ref: campaign.theme_ref ?? '',
    guide: campaign.guide ?? '',
    home_starts_on: campaign.home_starts_on ?? '',
    home_ends_on: campaign.home_ends_on ?? '',
  })
  const dirty =
    draft.title !== campaign.title ||
    draft.theme_text !== (campaign.theme_text ?? '') ||
    draft.theme_ref !== (campaign.theme_ref ?? '') ||
    draft.guide !== (campaign.guide ?? '') ||
    draft.home_starts_on !== (campaign.home_starts_on ?? '') ||
    draft.home_ends_on !== (campaign.home_ends_on ?? '')

  const patch = (data: Parameters<typeof save.mutate>[0]['data'], ok: string) =>
    save.mutate(
      { id: campaign.id, data },
      {
        onSuccess: () => showToast(ok, 'success'),
        onError: (e) => showToast(e instanceof Error ? e.message : '저장하지 못했습니다', 'error'),
      },
    )

  const saveText = () =>
    patch(
      {
        ...draft,
        home_starts_on: draft.home_starts_on || null,
        home_ends_on: draft.home_ends_on || null,
      },
      '설정을 저장했어요',
    )

  const del = async () => {
    const ok = await confirmDialog({
      title: `${campaign.year}년 카드를 지울까요?`,
      message: '카드가 한 장도 없을 때만 지울 수 있어요.',
      confirmText: '네, 지울게요',
      tone: 'danger',
    })
    if (ok)
      remove.mutate(campaign.id, {
        onSuccess: () => showToast('지웠어요', 'success'),
        onError: (e) => showToast(e instanceof Error ? e.message : '지우지 못했습니다', 'error'),
      })
  }

  const field = (key: keyof typeof draft) => ({
    value: draft[key],
    onChange: (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value })),
  })

  return (
    <div className="space-y-3">
      <div
        className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold ${
          campaign.home_visible_now ? 'bg-[var(--brand-soft)] text-brand' : 'bg-gray-100 dark:bg-white/[0.05] text-gray-600 dark:text-white/60'
        }`}
      >
        <span className="material-icons-outlined text-[18px]">{campaign.home_visible_now ? 'visibility' : 'visibility_off'}</span>
        {campaign.home_visible_now ? '지금 홈에 배너가 떠 있어요 (아직 안 낸 성도에게만)' : '지금은 홈 배너가 보이지 않아요'}
      </div>

      <Toggle
        on={campaign.is_open}
        onChange={(v) => patch({ is_open: v }, v ? '성도들이 카드를 쓸 수 있어요' : '카드 받기를 닫았어요')}
        label="카드 받기"
        hint="끄면 성도는 새로 쓰거나 고칠 수 없어요. 대신 등록과 목회자 열람은 그대로예요."
      />
      <Toggle
        on={campaign.show_on_home}
        onChange={(v) => patch({ show_on_home: v }, v ? '홈 배너를 켰어요' : '홈 배너를 껐어요')}
        label="홈 배너"
        hint="아래 기간 안에만 보여요. 기간을 비우면 켜 둔 동안 계속 보여요."
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="block mb-1 text-[12.5px] font-bold text-ink-strong">배너 시작일</span>
          <input type="date" className={inputCls} {...field('home_starts_on')} />
        </label>
        <label className="block">
          <span className="block mb-1 text-[12.5px] font-bold text-ink-strong">배너 마지막 날</span>
          <input type="date" className={inputCls} {...field('home_ends_on')} />
        </label>
      </div>
      <label className="block">
        <span className="block mb-1 text-[12.5px] font-bold text-ink-strong">카드 제목</span>
        <input className={inputCls} maxLength={100} {...field('title')} />
      </label>
      <div className="grid grid-cols-[1fr_140px] gap-2">
        <label className="block">
          <span className="block mb-1 text-[12.5px] font-bold text-ink-strong">주제 말씀</span>
          <input className={inputCls} maxLength={200} {...field('theme_text')} />
        </label>
        <label className="block">
          <span className="block mb-1 text-[12.5px] font-bold text-ink-strong">본문</span>
          <input className={inputCls} maxLength={60} {...field('theme_ref')} />
        </label>
      </div>
      <label className="block">
        <span className="block mb-1 text-[12.5px] font-bold text-ink-strong">안내문</span>
        <textarea className={`${inputCls} min-h-[72px] resize-y`} maxLength={1000} {...field('guide')} />
      </label>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void del()}
          className="px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-400/30 text-red-500 text-[13.5px] font-semibold"
        >
          지우기
        </button>
        <button
          type="button"
          disabled={!dirty || save.isPending}
          onClick={saveText}
          className="flex-1 py-2.5 rounded-xl bg-brand text-white text-[14px] font-bold disabled:opacity-40"
        >
          설정 저장
        </button>
      </div>
    </div>
  )
}

const PrayerCardManagement = () => {
  const navigate = useNavigate()
  const allowed = can('admin:access')
  useEffect(() => {
    if (!allowed) {
      showToast('관리자만 접근할 수 있습니다', 'error')
      navigate('/')
    }
  }, [allowed, navigate])

  const { data: campaigns, isPending } = useStaffCampaigns(allowed)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const selected = useMemo(
    () => campaigns?.find((c) => c.id === selectedId) ?? campaigns?.[0] ?? null,
    [campaigns, selectedId],
  )
  const { data: cards } = useStaffCards(selected?.id ?? null, allowed)
  const createCampaign = useSaveCampaign()
  const removeCard = useDeletePrayerCard()
  const [proxy, setProxy] = useState<StaffPrayerCard | null | undefined>(undefined)

  const nextYear = useMemo(() => {
    const now = new Date()
    // 연말(10월~)엔 다음 해, 그 전엔 올해
    const base = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear()
    const taken = new Set((campaigns ?? []).map((c) => c.year))
    let y = base
    while (taken.has(y)) y += 1
    return y
  }, [campaigns])

  const openYear = () =>
    createCampaign.mutate(
      { id: null, data: { year: nextYear, ...DEFAULT_THEME, is_open: true, show_on_home: false } },
      {
        onSuccess: (c) => {
          setSelectedId(c.id)
          showToast(`${c.year}년 카드를 열었어요. 홈 배너는 켜야 보여요`, 'success')
        },
        onError: (e) => showToast(e instanceof Error ? e.message : '열지 못했습니다', 'error'),
      },
    )

  const delCard = async (c: StaffPrayerCard) => {
    const ok = await confirmDialog({
      title: '카드를 지울까요?',
      message: `${c.name}님 카드`,
      confirmText: '네, 지울게요',
      tone: 'danger',
    })
    if (ok)
      removeCard.mutate(c.id, {
        onSuccess: () => showToast('지웠어요', 'success'),
        onError: () => showToast('지우지 못했습니다', 'error'),
      })
  }

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark">
      <div className="max-w-[1100px] mx-auto pb-24 lg:pt-4">
        <div className="lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark bg-background-light dark:bg-background-dark lg:pb-4">
          <AdminPageHeader title="기도제목 카드" />
          {isPending && !campaigns ? (
            <StatSpinner label="불러오는 중..." />
          ) : (
            <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start">
              <div>
                <SectionCard
                  title="해마다 카드"
                  action={
                    <button
                      type="button"
                      disabled={createCampaign.isPending}
                      onClick={openYear}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand text-white text-[12.5px] font-bold disabled:opacity-50"
                    >
                      <span className="material-icons-outlined text-[16px]">add</span>
                      {nextYear}년 카드 열기
                    </button>
                  }
                >
                  {!campaigns?.length ? (
                    <EmptyHint text="아직 연 카드가 없어요. 위 버튼으로 시작하세요." />
                  ) : (
                    <>
                      {campaigns.length > 1 && (
                        <div className="flex gap-1.5 flex-wrap">
                          {campaigns.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setSelectedId(c.id)}
                              className={`px-3 py-1.5 rounded-full text-[12.5px] font-bold border ${
                                c.id === selected?.id ? 'bg-brand text-white border-brand' : 'border-gray-200 dark:border-white/10 text-gray-600 dark:text-white/65'
                              }`}
                            >
                              {c.year}년
                            </button>
                          ))}
                        </div>
                      )}
                      {selected && <CampaignSettings key={`${selected.id}-${selected.home_starts_on}-${selected.home_ends_on}-${selected.title}`} campaign={selected} />}
                    </>
                  )}
                </SectionCard>
              </div>

              {selected && (
                <div>
                  <SectionCard
                    title={`대신 등록한 종이 카드 · ${cards?.items.length ?? 0}장`}
                    action={
                      <button
                        type="button"
                        onClick={() => setProxy(null)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand text-white text-[12.5px] font-bold"
                      >
                        <span className="material-icons-outlined text-[16px]">add</span>종이 카드 입력
                      </button>
                    }
                  >
                    <p className="text-[12px] text-gray-600 dark:text-white/60 leading-relaxed">
                      어르신들이 종이로 낸 카드를 옮겨 적어 주세요. 목회자 화면에 &lsquo;종이&rsquo; 표시와 함께 모입니다.
                      {isPastor() ? '' : ' 성도들이 앱에서 직접 쓴 카드는 목회자만 볼 수 있어요.'}
                    </p>
                    {!cards?.items.length ? (
                      <EmptyHint text="아직 옮겨 적은 카드가 없어요" />
                    ) : (
                      <ul className="space-y-1.5">
                        {cards.items.map((c) => (
                          <li
                            key={c.id}
                            className="flex items-center gap-2 px-3.5 py-3 rounded-xl border border-gray-100 dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.02]"
                          >
                            <button type="button" onClick={() => c.source === 'proxy' && setProxy(c)} className="flex-1 min-w-0 text-left">
                              <span className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[14px] font-bold text-ink-strong">{c.name}</span>
                                <span className="text-[12px] text-gray-600 dark:text-white/60">{placeLabel(c)}</span>
                                {c.wants_visit && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-soft)] text-brand text-[11px] font-bold">심방</span>
                                )}
                                {c.source === 'member' && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-white/[0.06] text-gray-600 text-[11px] font-bold">앱</span>
                                )}
                              </span>
                              <span className="block mt-0.5 text-[12.5px] text-gray-600 dark:text-white/60 line-clamp-1">{firstLine(c)}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void delCard(c)}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500"
                              aria-label={`${c.name}님 카드 지우기`}
                            >
                              <span className="material-icons-outlined text-[18px]">delete_outline</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </SectionCard>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {proxy !== undefined && selected && (
        <ProxyCardModal badge="ADMIN" campaign={selected} card={proxy} onClose={() => setProxy(undefined)} />
      )}
    </div>
  )
}

export default PrayerCardManagement
