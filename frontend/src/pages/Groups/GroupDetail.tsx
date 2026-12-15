// 기도방 홈 — /groups/:id
// 탭 구조(오늘/기도/우리): 기도 피드가 기본 랜딩 — 방에 오는 이유(멤버들의 기도제목)가 첫 화면.
// 2026-12-15 "한 문장 무대" 개편(시안 /dev/group-room): 탭마다 첫머리 큰 문장 + 섹션별 큰 글자 하나.
// 오늘: 오늘 N명 기도(중보 CTA·체크인)·이번 주 함께·이번 주의 이름(릴레이)·말씀·기도 2개·모임
// 기도: 그룹 피드 임베드 + 은혜의 기록 / 우리: 멤버·초대(QR)·가입 신청·케어
// "오늘의 중보" 가이드 모드: 기도제목을 한 장씩 넘기며 기도 → 마지막 장에서 체크인 자동 기록
// PC: 상단바에 탭을 인라인으로 올리고, 우측 레일에 방 카드·최근 기도·최근 활동·멤버 미리보기
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { useGroup, useGroupMembers, useGroupDigest } from '../../hooks/useGroups'
import { useEvents } from '../../hooks/useEvents'
import { isAuthenticated, getCurrentUser } from '../../utils/auth'
import CreateGroupMeetingModal from '../../components/group/CreateGroupMeetingModal'
import GroupTodayTab from './components/GroupTodayTab'
import GroupPrayerTab from './components/GroupPrayerTab'
import GroupMembersTab from './components/GroupMembersTab'
import GroupSettingsSheet from './components/GroupSettingsSheet'
import { Stage } from './components/GroupRoomUi'
import IntercessionMode from './components/IntercessionMode'
import { MemberPreviewCard, RecentActivityCard, RecentPrayersCard } from './components/GroupRailWidgets'
import { shareGroupInvite } from './utils/shareInvite'
import { kstDateKey, parseKstDate } from '../../utils/kstTime'
import { GearIcon, GroupGlyph, PersonIcon, PrayIcon, ShareIcon } from './GroupIcons'
import './groupDetail.css'
import './groupRoom.css'

type TabKey = 'today' | 'prayers' | 'members'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'today', label: '오늘' },
  { key: 'prayers', label: '기도' },
  { key: 'members', label: '우리' },
]

// 구 URL(?tab=home|meetings)과의 호환 — 북마크·푸시 링크가 깨지지 않게
const LEGACY_TABS: Record<string, TabKey> = { home: 'today', meetings: 'today' }

const GroupDetail = () => {
  const { t } = useLanguage()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const loggedIn = isAuthenticated()

  const groupId = Number(id)
  const { data, isLoading } = useGroup(groupId)
  const group = data?.data

  // 탭 상태는 URL(?tab=)에 실어 뒤로가기·새로고침에도 유지 — 기본은 기도 피드
  const rawTab = searchParams.get('tab')
  const tabParam = (rawTab && LEGACY_TABS[rawTab]) || rawTab
  const tab: TabKey = TABS.some((t) => t.key === tabParam) ? (tabParam as TabKey) : 'prayers'
  const setTab = (next: TabKey, extra?: Record<string, string>) => {
    setSearchParams(next === 'prayers' && !extra ? {} : { tab: next, ...extra }, { replace: true })
  }
  // 레일의 "기도 제목 작성하기" — 기도 탭으로 가면서 컴포저를 바로 연다
  const openComposeInPrayers = () => setTab('prayers', { compose: '1' })

  const [showCreate, setShowCreate] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showIntercession, setShowIntercession] = useState(false)
  // 홈 '내 그룹' 시트의 "중보하러 가기" — ?pray=1 로 들어오면 중보 모드를 바로 열고 파라미터는 지운다
  useEffect(() => {
    if (searchParams.get('pray') !== '1') return
    setShowIntercession(true)
    const next = new URLSearchParams(searchParams)
    next.delete('pray')
    setSearchParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 오늘 탭의 중보 릴레이·멤버 미리보기용 멤버 목록 (멤버 탭과 캐시 공유)
  const { data: membersData } = useGroupMembers(groupId, !!group?.is_member)
  const members = membersData?.data.items ?? []
  const myUsername = getCurrentUser().username

  // 오늘의 체크인 상태 — 히어로와 캐시 공유 (기도 탭 상단 중보 배너·레일 CTA 판정용)
  const { data: digestData } = useGroupDigest(groupId, !!group?.is_member)
  const digest = digestData?.data

  // 오늘 자정(KST) 부터의 일정만 (이미 끝난 모임 숨김)
  const todayIso = useMemo(() => kstDateKey(new Date()), [])
  // RSVP 마감 판정 기준 시각 — 진입 시점 한 번만 고정 (렌더 순수성)
  const nowMs = useMemo(() => new Date().getTime(), [])
  const { events: meetings, loading: meetingsLoading } = useEvents(
    group?.is_member ? todayIso : undefined,
    undefined,
    undefined,
    group?.is_member ? groupId : undefined,
  )

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 page-stage">
        <div className="max-w-md mx-auto bg-[var(--app-canvas)] min-h-screen flex flex-col items-center justify-center px-6 py-12 lg:max-w-xl lg:mt-2 lg:mb-12 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-[60vh]">
          <p className="text-gray-600 dark:text-gray-300 mb-4">{t('loginRequired')}</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-6 h-11 rounded-full bg-brand text-white text-[13.5px] font-bold shadow-[0_8px_24px_-8px_var(--brand-glow)]"
          >
            {t('login')}
          </button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    // 본 화면과 같은 셸(PC 1240 본문 + 312 레일)로 잡아 둔다 — 좁은 테두리 상자가 떴다가 넓게 튀지 않게
    const bone = 'bg-gray-200/60 dark:bg-white/[0.05] animate-pulse'
    return (
      <div className="min-h-screen bg-[var(--app-canvas)] page-stage">
        <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-3 lg:pb-12">
          <div className="max-w-md mx-auto min-h-screen pb-20 lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-0 lg:bg-surface">
            <div className="h-14 lg:h-16 flex items-center gap-3 px-4 lg:border-b lg:border-border-light dark:lg:border-border-dark">
              <div className={`w-9 h-9 rounded-full ${bone}`} />
              <div className={`hidden lg:block h-4 w-40 rounded-full ${bone}`} />
            </div>
            <div className="px-4 pt-3 space-y-3">
              <div className={`h-24 rounded-2xl ${bone}`} />
              <div className={`h-32 rounded-2xl ${bone}`} />
              <div className={`h-32 rounded-2xl ${bone}`} />
            </div>
          </div>
          <aside className="hidden lg:flex lg:w-[312px] lg:shrink-0 lg:flex-col lg:gap-3">
            <div className={`h-48 rounded-2xl ${bone}`} />
            <div className={`h-36 rounded-2xl ${bone}`} />
          </aside>
        </div>
      </div>
    )
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 page-stage">
        <div className="max-w-md mx-auto bg-[var(--app-canvas)] min-h-screen flex flex-col items-center justify-center px-6 py-12 lg:max-w-xl lg:mt-2 lg:mb-12 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-[60vh]">
          <span className="text-5xl mb-4">😢</span>
          <p className="text-gray-600 dark:text-gray-300 mb-5">기도방을 찾을 수 없어요</p>
          <button
            type="button"
            onClick={() => navigate('/groups')}
            className="px-6 h-11 rounded-full bg-brand text-white text-[13.5px] font-bold shadow-[0_8px_24px_-8px_var(--brand-glow)]"
          >
            {t('back')}
          </button>
        </div>
      </div>
    )
  }

  const answered = group.answered_count ?? 0
  const total = group.prayer_count ?? 0
  const answeredRate = total > 0 ? Math.round((answered / total) * 100) : 0
  const canShare = !!group.invite_code
  // 중보 모드를 권할 조건 — 기도제목이 있고 아직 오늘 기도를 안 했을 때
  const suggestIntercession = !!group.is_member && total > 0 && !!digest && !digest.my_checked_in

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 page-stage">
      {/* lg+: 좁은 셸을 풀고 본문(탭 콘텐츠) + 우측 레일(방 정보) 2단.
          방 정체성과 근황이 어느 탭에서든 옆에 남는다 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-3 lg:pb-12">
      <div className="gr-room max-w-md mx-auto bg-[var(--app-canvas)] min-h-screen pb-20 lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-0 lg:bg-surface">
        {/* ── 상단 — 방 이름 줄(뒤로·공유·설정) + 큰 글자 탭(오늘·기도·우리).
            2026-12-15 한 문장 무대 개편: 탭 이름 자체를 큰 글씨로, 모바일은 탭 줄만 붙어 다닌다 ── */}
        <div className="gr-top-row">
          <button type="button" onClick={() => navigate('/groups')} className="gr-icon" aria-label={t('back')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <p className="gr-room-name">
            {group.name}
            {group.is_admin && <span className="ml-2 gr-only align-middle">관리자</span>}
          </p>
          {canShare && (
            <button
              type="button"
              onClick={() => void shareGroupInvite(group)}
              className="gr-icon"
              aria-label="초대 링크 공유"
              title="초대 링크 공유"
            >
              <ShareIcon size={20} />
            </button>
          )}
          {group.is_member && (
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="gr-icon"
              aria-label="기도방 설정"
              title="기도방 설정"
            >
              <GearIcon size={20} />
            </button>
          )}
        </div>
        {group.is_member && (
          <div className="gr-tabs-bar">
            <nav className="gr-tabs" role="tablist" aria-label="기도방 보기">
              {TABS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  className={tab === key ? 'is-on' : ''}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
        )}

        {/* ── 오늘 탭 ── */}
        {group.is_member && tab === 'today' && (
          <div className="gr-body">
            <GroupTodayTab
              group={group}
              members={members}
              myUsername={myUsername}
              meetings={meetings}
              meetingsLoading={meetingsLoading}
              nowMs={nowMs}
              onStartIntercession={() => setShowIntercession(true)}
              onCompose={openComposeInPrayers}
              onCreateMeeting={() => setShowCreate(true)}
              goPrayers={() => setTab('prayers')}
            />
          </div>
        )}

        {/* ── 멤버가 아닐 때 — 방 소개와 참여 안내만 ── */}
        {!group.is_member && (
          <div className="gr-body">
            <Stage kicker={group.name} lines={['멤버끼리', '함께 기도하는', '방이에요']}>
              {group.description && <p className="gr-desc">{group.description}</p>}
              <p className="gr-desc">
                멤버만 기도제목을 볼 수 있어요. 관리자에게 초대 링크나 초대 코드를 받아 참여해주세요.
              </p>
            </Stage>
          </div>
        )}

        {/* ── 기도 탭 ── */}
        {group.is_member && tab === 'prayers' && (
          <div className="gr-body">
            <GroupPrayerTab
              groupId={groupId}
              prayerCount={total}
              answeredCount={answered}
              onStartIntercession={suggestIntercession ? () => setShowIntercession(true) : undefined}
            />
          </div>
        )}

        {/* ── 우리 탭 (멤버·초대·케어) ── */}
        {group.is_member && tab === 'members' && (
          <div className="gr-body">
            <GroupMembersTab group={group} />
          </div>
        )}
      </div>

      {/* 우측 위젯 레일 (lg+) — 본문 헤더(lg:hidden)를 대신하는 방 카드 + 방의 근황
          (최근 기도·최근 활동·멤버 미리보기·다음 모임·함께 기도 시간) */}
      <aside className="rail-lift hidden lg:flex lg:w-[312px] lg:shrink-0 lg:flex-col lg:gap-3 lg:sticky lg:top-[4.5rem] lg:max-h-[calc((100dvh-5.5rem)/var(--az,1))] lg:overflow-y-auto scrollbar-hide lg:[&>*]:shrink-0">
        <section className="rounded-2xl p-5 bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-sm dark:shadow-none">
          <div className="flex items-start gap-3">
            <div className="shrink-0 w-[68px] h-[68px] rounded-[1.25rem] bg-brand flex items-center justify-center text-white shadow-[0_10px_24px_-8px_var(--brand-glow)]">
              <GroupGlyph emoji={group.icon || '🙏'} size={34} />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[19px] font-bold text-ink-strong tracking-[-0.02em] truncate">
                  {group.name}
                </h2>
                {group.is_admin && (
                  <span className="shrink-0 text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--brand-soft)] border border-[var(--brand-soft-strong)] text-brand tracking-[0.05em]">
                    ADMIN
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 mt-1.5 text-[12px] text-gray-500 dark:text-white/55">
                <span className="inline-flex items-center gap-1"><PersonIcon size={13} /> {group.member_count}명</span>
                <span className="inline-flex items-center gap-1"><PrayIcon size={13} /> {total}개</span>
              </div>
            </div>
          </div>

          {group.theme && (
            <span
              className="inline-flex items-center gap-1 mt-4 px-2.5 py-1 rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: group.theme.color }}
            >
              <span className="material-icons-round text-[13px]">{group.theme.icon}</span>
              {group.theme.name}
            </span>
          )}

          {group.description && (
            <p className="mt-3.5 text-[13px] text-gray-600 dark:text-white/60 leading-[1.7] whitespace-pre-wrap line-clamp-4">
              {group.description}
            </p>
          )}

          <div className="mt-5">
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-[12px] font-bold text-gray-500 dark:text-white/50">응답률</span>
              <span className="text-[15px] font-bold text-brand tabular-nums">{answeredRate}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-gray-100 dark:bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-500"
                style={{ width: `${answeredRate}%` }}
              />
            </div>
          </div>

          {/* 기본 랜딩이 기도 탭이라 PC에선 히어로가 안 보인다 — 레일에서 중보 모드로 */}
          {suggestIntercession && (
            <button
              type="button"
              onClick={() => setShowIntercession(true)}
              className="w-full mt-4 h-11 rounded-xl bg-brand text-white text-[13px] font-bold shadow-[0_8px_24px_-8px_var(--brand-glow)] hover:shadow-[0_10px_28px_-6px_var(--brand-glow)] transition-all inline-flex items-center justify-center gap-1.5"
            >
              <PrayIcon size={16} />
              오늘의 중보 시작하기
            </button>
          )}
        </section>

        {group.is_member && tab !== 'prayers' && (
          <RecentPrayersCard
            groupId={groupId}
            onViewAll={() => setTab('prayers')}
            onCompose={openComposeInPrayers}
          />
        )}

        {group.is_member && <RecentActivityCard groupId={groupId} onViewAll={() => setTab('prayers')} />}

        {group.is_member && tab !== 'members' && (
          <MemberPreviewCard
            members={members}
            memberCount={group.member_count}
            onViewAll={() => setTab('members')}
          />
        )}

        {group.is_member && group.prayer_time && (
          <section className="rounded-2xl p-4 bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] flex items-center gap-3">
            <div className="shrink-0 w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-400/[0.12] flex items-center justify-center text-[18px]">
              🕯️
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12.5px] font-bold text-ink-strong">
                매일 {group.prayer_time} 함께 기도
              </p>
              <Link to={`/prayer-focus?group=${groupId}`} className="text-[11.5px] font-bold text-brand">
                골방 기도 →
              </Link>
            </div>
          </section>
        )}

        {group.is_member && meetings.length > 0 && (
          <section className="rounded-2xl p-4 bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08]">
            <p className="mb-1.5 text-[11.5px] font-bold tracking-[0.05em] text-gray-500 dark:text-white/50">
              다가오는 모임
            </p>
            <div className="flex flex-col -mx-1">
              {meetings.slice(0, 3).map((m) => {
                const start = parseKstDate(m.start_datetime)
                return (
                  <Link
                    key={m.id}
                    to={`/events/${m.id}`}
                    className="flex items-center gap-2.5 px-1 py-2 rounded-lg hover:bg-[var(--brand-soft)] transition-colors"
                  >
                    <span className="shrink-0 w-10 text-[11px] font-bold tabular-nums text-gray-400 dark:text-white/40">
                      {start.toLocaleDateString(undefined, {
                        timeZone: 'Asia/Seoul',
                        month: 'numeric',
                        day: 'numeric',
                      })}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-[12.5px] font-semibold text-ink-strong">
                      {m.title}
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </aside>
      </div>

      <CreateGroupMeetingModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        groupId={groupId}
        groupName={group.name}
      />

      {showSettings && <GroupSettingsSheet group={group} onClose={() => setShowSettings(false)} />}

      {showIntercession && (
        <IntercessionMode
          groupId={groupId}
          groupName={group.name}
          onClose={() => setShowIntercession(false)}
        />
      )}
    </div>
  )
}

export default GroupDetail
