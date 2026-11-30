// 관리자 홈 — 2026-11-30 전면 개편. 데스크 화면들(NewsDesk·BulletinDesk…)과 같은 흰 카드·큰 숫자 말투.
// 위에서부터: 주일까지 남은 날 → 지금 처리할 일 | 이번 주일 준비 → 최근 7일 → 14일 추이 | 푸시 도달 → 모든 관리 도구.
import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { showToast } from '../../utils/toast'
import { adminKeys } from '../../hooks/queryKeys'
import {
  fetchAdminDashboard,
  fetchAdminMenuStatus,
  type AdminDashboardData,
  type AdminMenuBadge,
} from '../../api/admin'
import { can } from '../../utils/access'
import { toKstCalendarDate } from '../../utils/date'
import { ADMIN_GROUPS } from '../../components/layout/NewHeader/components/adminMenuGroups'
import { useLanguage } from '../../contexts/LanguageContext'
import {
  ActivityTrend,
  DashCard,
  DashHeader,
  DashSkeleton,
  PushReach,
  SundayPrep,
  TodoList,
  ToolDirectory,
  WeeklyMetrics,
  type PrepItem,
  type TodoItem,
} from './components/DashboardParts'
import { STAT_FRAME_CLS, STAT_PAGE_CLS } from './components/deskUtils'

/** 주일 준비 체크리스트 — 메뉴 배지에 '이번 주 미등록'이 있으면 아직, 없으면 올라온 것 */
const PREP: Array<{ path: string; label: string }> = [
  { path: '/admin/bulletins', label: '이번 주 주보' },
  { path: '/admin/weekly-prayers', label: '공동 기도제목' },
]

const TOOL_KEY_BY_PATH = new Map(ADMIN_GROUPS.flatMap(g => g.items).map(i => [i.path, i.key]))

const AdminDashboard = () => {
  const navigate = useNavigate()
  const admin = can('admin:access')

  useEffect(() => {
    if (!admin) {
      showToast('관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [admin, navigate])

  const dash = useQuery<AdminDashboardData>({
    queryKey: adminKeys.dashboard(),
    queryFn: fetchAdminDashboard,
    enabled: admin,
  })
  // 전체 메뉴와 같은 키·주기 — 주보를 올리고 돌아오면 '아직이에요'가 바로 사라진다
  const status = useQuery({
    queryKey: adminKeys.menuStatus(),
    queryFn: fetchAdminMenuStatus,
    staleTime: 30_000,
    enabled: admin,
  })

  useEffect(() => {
    if (dash.isError) showToast('현황을 불러오는데 실패했습니다', 'error')
  }, [dash.isError])

  const refreshing = dash.isFetching || status.isFetching
  return (
    <AdminHomeView
      data={dash.data}
      loading={dash.isPending}
      badges={status.data?.badges}
      refreshing={refreshing}
      onRefresh={() => {
        void dash.refetch()
        void status.refetch()
      }}
      onBack={() => navigate(-1)}
    />
  )
}

/** 화면 본체 — 데이터는 받기만 한다(DEV 미리보기 /#/dev/admin-home 이 표본으로 띄운다) */
export const AdminHomeView = ({
  data,
  loading,
  badges: badgeData,
  refreshing,
  onRefresh,
  onBack,
}: {
  data: AdminDashboardData | undefined
  loading: boolean
  /** undefined = 메뉴 배지 아직 모름 */
  badges: Record<string, AdminMenuBadge> | undefined
  refreshing: boolean
  onRefresh: () => void
  onBack: () => void
}) => {
  const { t } = useLanguage()
  const badges: Record<string, AdminMenuBadge> = useMemo(() => badgeData ?? {}, [badgeData])
  const today = useMemo(() => new Date(), [])
  const sunday = useMemo(() => {
    const d = new Date(today)
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7))
    return d
  }, [today])

  const prepItems: PrepItem[] = PREP.map(p => ({
    key: p.path,
    label: p.label,
    done: badgeData ? !badges[p.path] : undefined,
    urgent: badges[p.path]?.tone === 'urgent',
    viewTo: p.path,
    createTo: `${p.path}?new=1`,
  }))

  // 대시보드 액션 + 액션에 없는 메뉴 배지(참비 미답변 등). 주일 준비물은 오른쪽 카드가 맡는다
  const todos: TodoItem[] = useMemo(() => {
    const fromActions: TodoItem[] = (data?.actions ?? []).map(a => ({
      key: a.key,
      label: a.label,
      detail: a.detail,
      count: String(a.count),
      link: a.link,
      tone: a.tone,
    }))
    const covered = new Set([...fromActions.map(a => a.link.split('?')[0]), '/admin', ...PREP.map(p => p.path)])
    const extra: TodoItem[] = Object.entries(badges)
      .filter(([path]) => !covered.has(path))
      .map(([path, b]) => {
        const key = TOOL_KEY_BY_PATH.get(path)
        const tool = key ? t(key) : path
        return {
          key: `badge:${path}`,
          // '미답변 6' → '챗봇 미답변'
          label: `${tool} ${b.text.replace(/\s*\d+$/, '')}`,
          detail: `${tool} 화면에서 확인해요`,
          count: /^\d+$/.test(b.short) ? b.short : '',
          link: path,
          tone: b.tone,
        }
      })
    const order = { urgent: 0, warn: 1, info: 2 } as const
    return [...fromActions, ...extra].sort((a, b) => order[a.tone] - order[b.tone])
  }, [data, badges, t])

  return (
    <div className={STAT_PAGE_CLS}>
      <div className={STAT_FRAME_CLS}>
        <DashHeader
          today={today}
          members={data?.members}
          stamp={data ? formatStamp(data.generated_at) : undefined}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onBack={onBack}
        />

        <div className="px-4 lg:px-7 pt-3 space-y-4 lg:space-y-5">
          {/* 할 일 | 주일 준비 */}
          <div className="grid gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
            <DashCard title="지금 처리할 일" count={todos.length}>
              {loading && !data ? (
                <div className="space-y-2">
                  <DashSkeleton h={64} />
                  <DashSkeleton h={64} />
                </div>
              ) : !data ? (
                <p className="py-6 text-center text-[14.5px] text-gray-600 dark:text-white/60">
                  현황을 불러오지 못했어요. 새로고침을 눌러 주세요.
                </p>
              ) : (
                <TodoList items={todos} />
              )}
            </DashCard>
            <DashCard title="이번 주일 준비">
              <SundayPrep sunday={sunday} items={prepItems} />
            </DashCard>
          </div>

          {/* 최근 7일 */}
          <DashCard
            title="최근 7일"
            aside={<span className="text-[13.5px] font-semibold text-gray-500 dark:text-white/55">그 전 7일과 비교</span>}
          >
            {data ? <WeeklyMetrics metrics={data.weekly} /> : <DashSkeleton h={120} />}
          </DashCard>

          {/* 14일 추이 | 푸시 도달 */}
          <div className="grid gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-stretch">
            <DashCard title="최근 14일 활동 성도">
              {data ? <ActivityTrend trend={data.trend} /> : <DashSkeleton h={240} />}
            </DashCard>
            <DashCard title="푸시 알림 받는 성도">
              {data ? <PushReach reach={data.reach} /> : <DashSkeleton h={180} />}
            </DashCard>
          </div>

          {/* 모든 관리 도구 */}
          <DashCard
            title="모든 관리 도구"
            aside={<span className="hidden sm:inline text-[13.5px] font-semibold text-gray-500 dark:text-white/55">색 배지 = 손댈 일이 있는 곳</span>}
          >
            <ToolDirectory badges={badges} />
          </DashCard>

          <p className="px-1 text-[13.5px] text-gray-500 dark:text-white/50 break-keep">
            숫자는 몇 명·몇 건인지만 모은 것이에요. 누가 무엇을 썼는지는 이 화면에 나오지 않아요.
          </p>
        </div>
      </div>
    </div>
  )
}

/** '2026-08-09T16:20:46' → '16:20' (오늘이 아니면 '8월 9일 16:20') */
const formatStamp = (iso: string): string => {
  const d = toKstCalendarDate(iso)
  if (Number.isNaN(d.getTime())) return iso
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const now = new Date()
  return d.toDateString() === now.toDateString() ? hhmm : `${d.getMonth() + 1}월 ${d.getDate()}일 ${hhmm}`
}

export default AdminDashboard
