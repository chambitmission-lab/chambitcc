// 돌봄 레이더 — 2026-11-30 관리자 홈과 같은 말투로 개편(흰 카드·큰 숫자·13px 이상 글씨).
// 목회자 영역(/pastor/care)도 같은 화면을 쓴다 — 그쪽은 목회자 머리·섹션 내비·글씨 크기(zoom)를 유지한다.
import { createContext, useContext, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { showToast } from '../../utils/toast'
import {
  fetchCareRadar,
  fetchPastorCareRadar,
  type CareRadarData,
  type NewcomerMember,
  type QuietMember,
} from '../../api/admin'
import { AdminPageHeader } from './components/StatCards'
import { BarRow, DashCard, DashSkeleton, Segmented, StatHeader } from './components/DashboardParts'
import { STAT_FRAME_CLS, STAT_PAGE_CLS } from './components/deskUtils'
import { can, isPastor } from '../../utils/access'
import { adminKeys, pastorKeys } from '../../hooks/queryKeys'
import { PastorSectionNav } from '../Pastor/components/PastorShell'
import TextScaleToggle from '../Pastor/components/TextScaleToggle'
import { pastorScaleProps, usePastorTextScale } from '../Pastor/components/textScale'
import { formatMonthDay } from '../../utils/date'
import ScopeToggle from '../Pastor/components/ScopeToggle'
import { usePastorScope } from '../Pastor/components/pastorScope'

export type CareTab = 'quiet' | 'newcomers'

const QUIET_PERIODS: Array<{ key: string; days: number; label: string }> = [
  { key: '21', days: 21, label: '3주 이상' },
  { key: '42', days: 42, label: '6주 이상' },
  { key: '90', days: 90, label: '3개월 이상' },
]

/** scope='pastor' — 목회자 화면에선 이름을 누르면 성도 상세(명부·심방)로 — 관리자 화면엔 그런 페이지가 없다 */
const PastorLinkContext = createContext(false)

const MemberName = ({ id, name }: { id: number; name: string }) =>
  useContext(PastorLinkContext) ? (
    <Link to={`/pastor/members/${id}`} className="hover:text-brand hover:underline">
      {name}
    </Link>
  ) : (
    <>{name}</>
  )

const CareRadar = ({ scope = 'admin' }: { scope?: 'admin' | 'pastor' }) => {
  const navigate = useNavigate()
  const pastorScope = scope === 'pastor'
  const allowed = pastorScope ? isPastor() : can('admin:access')
  const [quietDays, setQuietDays] = useState(21)
  // 목회자 홈 '정착 중인 새가족' 지표에서 오면 새가족 탭으로 바로 연다 (?tab=newcomers)
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<CareTab>(() => (searchParams.get('tab') === 'newcomers' ? 'newcomers' : 'quiet'))

  useEffect(() => {
    if (!allowed) {
      showToast(pastorScope ? '목회자 권한이 필요합니다' : '관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [allowed, pastorScope, navigate])

  // 목회자 화면 — 내 교구 | 전체 (세션 동안 목회자 화면끼리 같은 범위)
  const viewScope = usePastorScope()
  const { data, isPending, isError } = useQuery<CareRadarData>({
    queryKey: pastorScope ? pastorKeys.careRadar(quietDays, viewScope) : adminKeys.careRadar(quietDays),
    queryFn: () => (pastorScope ? fetchPastorCareRadar(quietDays, viewScope) : fetchCareRadar(quietDays)),
    enabled: allowed,
    // 기준 기간을 바꿀 때 스켈레톤 대신 이전 목록을 유지해 깜빡임 방지
    placeholderData: keepPreviousData,
  })

  useEffect(() => {
    if (isError) showToast('돌봄 레이더를 불러오는데 실패했습니다', 'error')
  }, [isError])

  return (
    <CareRadarView
      scope={scope}
      data={data}
      loading={isPending && !data}
      tab={tab}
      onTab={setTab}
      quietDays={quietDays}
      onQuietDays={setQuietDays}
      onBack={() => navigate(-1)}
    />
  )
}

/** 화면 본체 — DEV 미리보기 /#/dev/care-radar 가 표본으로 띄운다 */
export const CareRadarView = ({
  scope,
  data,
  loading,
  tab,
  onTab,
  quietDays,
  onQuietDays,
  onBack,
}: {
  scope: 'admin' | 'pastor'
  data: CareRadarData | undefined
  loading: boolean
  tab: CareTab
  onTab: (t: CareTab) => void
  quietDays: number
  onQuietDays: (d: number) => void
  onBack: () => void
}) => {
  const pastorScope = scope === 'pastor'
  const textScale = usePastorTextScale()

  const tabs = (
    <Segmented<CareTab>
      items={[
        { key: 'quiet', label: '조용해진 성도', count: data?.summary.quiet },
        { key: 'newcomers', label: '새가족 정착', count: data?.newcomers.total },
      ]}
      value={tab}
      onChange={onTab}
    />
  )

  const periods = tab === 'quiet' && (
    <div>
      <p className="mb-2 text-[14px] font-bold text-gray-600 dark:text-white/60">얼마나 조용했나요</p>
      <Segmented
        items={QUIET_PERIODS}
        value={String(quietDays)}
        onChange={k => onQuietDays(Number(k))}
      />
    </div>
  )

  return (
    <PastorLinkContext.Provider value={pastorScope}>
      <div className={STAT_PAGE_CLS}>
        <div {...(pastorScope ? pastorScaleProps(textScale) : {})} className={STAT_FRAME_CLS}>
          {pastorScope ? (
            // 목회자 화면은 다른 목회자 화면과 같은 머리 + 섹션 내비 — 뒤로 가지 않고 옮겨 다닌다
            <>
              <AdminPageHeader title="목회자 홈" badge="PASTOR" trailing={<TextScaleToggle />} />
              <PastorSectionNav />
            </>
          ) : (
            <StatHeader
              eyebrow="관리자 · 현황"
              title="돌봄 레이더"
              sub="안부를 물을 분을 찾는 화면이에요. 마지막으로 활동한 때까지만 보이고, 기도 제목·묵상 노트 같은 내용은 보이지 않아요."
              onBack={onBack}
            />
          )}

          <div className="px-4 lg:px-7 pt-3 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5 lg:items-start space-y-4 lg:space-y-0">
            {/* 오른쪽(모바일은 위): 탭·기준·요약 — 관리자 화면은 PC 에서 따라 내려온다(목회자 화면은 zoom 탓에 고정 안 함) */}
            <aside className={`lg:col-start-2 lg:row-start-1 space-y-4 ${pastorScope ? '' : 'lg:sticky lg:top-[72px]'}`}>
              <DashCard title="무엇을 볼까요">
                <div className="space-y-4">
                  {pastorScope && data?.scope?.available && (
                    <div>
                      <p className="mb-2 text-[14px] font-bold text-gray-600 dark:text-white/60">누구를 볼까요</p>
                      <ScopeToggle scope={data.scope} />
                    </div>
                  )}
                  {tabs}
                  {periods}
                </div>
              </DashCard>
              {loading ? (
                <DashSkeleton h={200} />
              ) : data ? (
                tab === 'quiet' ? <QuietSummary data={data} /> : <NewcomerSummary data={data} />
              ) : null}
            </aside>

            <div className="lg:col-start-1 lg:row-start-1 min-w-0">
              {loading ? (
                <DashCard title={tab === 'quiet' ? '안부를 물을 분' : '아직 자리 잡지 못한 새가족'}>
                  <div className="grid gap-2 lg:grid-cols-2">
                    {Array.from({ length: 6 }, (_, i) => <DashSkeleton key={i} h={68} />)}
                  </div>
                </DashCard>
              ) : !data ? (
                <DashCard title="돌봄 레이더">
                  <p className="py-8 text-center text-[14.5px] text-gray-600 dark:text-white/60">불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
                </DashCard>
              ) : tab === 'quiet' ? (
                <QuietList data={data} />
              ) : (
                <NewcomerList data={data} />
              )}
            </div>
          </div>
        </div>
      </div>
    </PastorLinkContext.Provider>
  )
}

// ── 조용해진 성도 ─────────────────────────────────────────
const QuietSummary = ({ data }: { data: CareRadarData }) => {
  const { summary } = data
  const ratio = summary.members ? Math.round((summary.quiet / summary.members) * 100) : 0
  const maxBand = Math.max(1, ...summary.bands.map(b => b.count))

  return (
    <DashCard title="한눈에">
      <div className="flex items-end justify-between gap-3">
        <p className="text-ink-strong leading-none">
          <span className="text-[38px] font-extrabold tabular-nums tracking-tight">{summary.quiet.toLocaleString()}</span>
          <span className="ml-1 text-[16px] font-bold text-gray-500 dark:text-white/55">명</span>
        </p>
        <p className="text-[14px] font-semibold text-gray-600 dark:text-white/60 tabular-nums">
          성도 {summary.members.toLocaleString()}명 중 <b className="text-brand">{ratio}%</b>
        </p>
      </div>
      <div className="mt-3 h-3 rounded-full bg-gray-100 dark:bg-white/[0.06] overflow-hidden">
        <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${Math.min(100, ratio)}%` }} />
      </div>
      <p className="mt-3 text-[14px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">
        {data.quiet_days}일 넘게 앱에 흔적을 남기지 않은 성도예요.
      </p>
      {summary.bands.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200/70 dark:border-white/[0.07] space-y-2.5">
          {summary.bands.map(band => (
            <BarRow key={band.label} label={band.label} pct={(band.count / maxBand) * 100} value={`${band.count}명`} />
          ))}
        </div>
      )}
    </DashCard>
  )
}

const QuietList = ({ data }: { data: CareRadarData }) => {
  const { quiet_members: members, quiet_truncated: truncated } = data
  const listCls = useMemberListCls()
  return (
    <DashCard
      title="안부를 물을 분"
      count={members.length + truncated}
      aside={<span className="text-[13.5px] font-semibold text-gray-500 dark:text-white/55">전에 활발했던 분부터</span>}
    >
      {members.length === 0 ? (
        <EmptyNote title="이 기준으로는 조용한 성도가 없어요" text="기준 기간을 줄이면 조금 더 일찍 살필 수 있어요." />
      ) : (
        <>
          <ul className={listCls}>
            {members.map(member => (
              <QuietRow key={member.user_id} member={member} />
            ))}
          </ul>
          {truncated > 0 && (
            <p className="mt-3 text-[14px] text-gray-600 dark:text-white/60 text-center">
              외 {truncated.toLocaleString()}명 더 있어요 — 기준 기간을 늘려 좁혀 보세요
            </p>
          )}
        </>
      )}
    </DashCard>
  )
}

const QuietRow = ({ member }: { member: QuietMember }) => (
  <li className="flex items-center gap-3 px-3 py-3 rounded-xl bg-gray-50 dark:bg-white/[0.03]">
    <Avatar name={member.name} url={member.avatar_url} />
    <div className="flex-1 min-w-0">
      <p className="text-[15.5px] font-bold text-ink-strong tracking-[-0.01em] truncate">
        <MemberName id={member.user_id} name={member.name} />
      </p>
      <p className="mt-0.5 text-[14px] text-gray-600 dark:text-white/60 truncate">
        {member.days_since === null ? (
          '최근 1년 활동 기록 없음'
        ) : (
          <>
            <b className="font-bold text-ink-strong tabular-nums">{member.days_since}일</b> 전 · {formatDay(member.last_seen)}
          </>
        )}
      </p>
    </div>
    <span className="shrink-0 text-[13px] font-bold px-2.5 py-1 rounded-lg bg-[var(--brand-soft-strong)] text-brand">
      {member.band}
    </span>
  </li>
)

// ── 새가족 정착 ───────────────────────────────────────────
const NewcomerSummary = ({ data }: { data: CareRadarData }) => {
  const { newcomers } = data
  return (
    <DashCard title={`최근 ${newcomers.cohort_days}일 새가족`}>
      {newcomers.total === 0 ? (
        <EmptyNote title="이 기간에 새로 가입한 성도가 없어요" />
      ) : (
        <>
          <p className="text-ink-strong leading-none">
            <span className="text-[38px] font-extrabold tabular-nums tracking-tight">{newcomers.total}</span>
            <span className="ml-1 text-[16px] font-bold text-gray-500 dark:text-white/55">명</span>
          </p>
          <div className="mt-4 space-y-2.5">
            {newcomers.steps.map(step => (
              <BarRow key={step.key} label={step.label} pct={step.rate} value={`${step.count}명 · ${step.rate}%`} labelWidth="w-[96px]" />
            ))}
          </div>
          <p className="mt-3 text-[14px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">
            가입 뒤 한 번이라도 해 봤으면 도달로 봐요. 막대가 짧은 단계가 새가족이 막힌 곳이에요.
          </p>
          {data.scope?.mode === 'mine' && (
            <p className="mt-2 text-[14px] text-gray-600 dark:text-white/60 leading-relaxed break-keep">
              교구가 아직 정해지지 않은 새가족은 모든 교역자에게 함께 보여요.
            </p>
          )}
        </>
      )}
    </DashCard>
  )
}

const NewcomerList = ({ data }: { data: CareRadarData }) => {
  const { newcomers } = data
  const steps = newcomers.steps
  const listCls = useMemberListCls()
  return (
    <DashCard
      title="아직 자리 잡지 못한 새가족"
      count={newcomers.members.length}
      aside={<span className="text-[13.5px] font-semibold text-gray-500 dark:text-white/55">덜 걸어온 분부터</span>}
    >
      {newcomers.members.length === 0 ? (
        <EmptyNote title={newcomers.total === 0 ? '최근 새가족이 없어요' : '새가족 모두 잘 자리 잡았어요'} />
      ) : (
        <ul className={listCls}>
          {newcomers.members.map(member => (
            <NewcomerRow key={member.user_id} member={member} steps={steps} />
          ))}
        </ul>
      )}
    </DashCard>
  )
}

const NewcomerRow = ({ member, steps }: { member: NewcomerMember; steps: CareRadarData['newcomers']['steps'] }) => {
  const missing = steps.filter(s => !member.done.includes(s.key))
  return (
    <li className="flex items-center gap-3 px-3 py-3 rounded-xl bg-gray-50 dark:bg-white/[0.03]">
      <Avatar name={member.name} url={member.avatar_url} />
      <div className="flex-1 min-w-0">
        <p className="text-[15.5px] font-bold text-ink-strong tracking-[-0.01em] truncate">
          <MemberName id={member.user_id} name={member.name} />
        </p>
        <p className="mt-0.5 text-[14px] text-gray-600 dark:text-white/60 truncate">
          {member.days_since_join === null
            ? '가입일 모름'
            : member.days_since_join === 0
              ? '오늘 가입'
              : `가입 ${member.days_since_join}일째`}
          {missing.length > 0 && <> · 다음: {missing[0].label}</>}
          {member.parish_unset && <> · 교구 미정</>}
        </p>
      </div>
      <span className="shrink-0 flex flex-col items-end gap-1">
        <span className="text-[13px] font-bold text-ink-strong tabular-nums">
          {member.done.length}/{steps.length}단계
        </span>
        <span className="flex gap-0.5" aria-hidden="true">
          {steps.map(s => (
            <span
              key={s.key}
              title={s.label}
              className={`w-3.5 h-1.5 rounded-full ${member.done.includes(s.key) ? 'bg-brand' : 'bg-gray-300 dark:bg-white/15'}`}
            />
          ))}
        </span>
      </span>
    </li>
  )
}

// ── 공통 ─────────────────────────────────────────────────
/** 명단 2열 — 목회자 화면은 글씨를 zoom 으로 키워서 아주 넓을 때만 2열 */
const useMemberListCls = () =>
  `grid gap-1.5 ${useContext(PastorLinkContext) ? '2xl:grid-cols-2' : 'lg:grid-cols-2'}`

const EmptyNote = ({ title, text }: { title: string; text?: string }) => (
  <div className="px-4 py-6 rounded-2xl bg-gray-50 dark:bg-white/[0.03] text-center">
    <p className="text-[15.5px] font-bold text-ink-strong">{title}</p>
    {text && <p className="mt-1 text-[14px] text-gray-600 dark:text-white/60">{text}</p>}
  </div>
)

const Avatar = ({ name, url }: { name: string; url: string | null }) =>
  url ? (
    <img src={url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0 border border-gray-200 dark:border-white/10" />
  ) : (
    <span className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-[15px] font-bold bg-[var(--brand-soft-strong)] text-brand">
      {name.slice(0, 1)}
    </span>
  )

/** '2026-07-16' → '7월 16일' */
const formatDay = (iso: string | null): string => {
  if (!iso) return '기록 없음'
  return formatMonthDay(iso) || iso
}

export default CareRadar
