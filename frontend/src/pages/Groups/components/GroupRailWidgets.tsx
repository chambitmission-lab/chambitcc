// 기도방 우측 레일(lg+) 섹션 — 본문과 같은 "한 문장 무대" 문법(2026-12-15).
// 레일 전체가 흰 판 하나, 섹션은 잉크 선으로 나누고 섹션마다 큰 글자 하나. 빈 값은 "없습니다" 대신 숨기거나 한 줄로.
// 본문이 "오늘 할 일"이라면, 레일은 "방의 근황"을 한눈에 훔쳐보는 자리.
import { useQuery } from '@tanstack/react-query'
import { fetchPrayers } from '../../../api/prayer'
import { prayerKeys } from '../../../hooks/usePrayersQuery'
import { useGroupDigest } from '../../../hooks/useGroups'
import { getCurrentUser } from '../../../utils/auth'
import type { GroupMember } from '../../../types/prayer'
import { Kicker, RoomAvatar } from './GroupRoomUi'

/* ── 최근 기도 제목 ── */
// prayerKeys.lists() 아래에 두어 기도 작성·응답 mutation의 invalidate(lists)에 같이 갱신된다.
// 무한쿼리(기도 탭)와 같은 키를 쓰면 캐시 모양이 충돌하므로 별도 세그먼트를 붙인다
const useGroupRecentPrayers = (groupId: number) => {
  const username = getCurrentUser().username
  return useQuery({
    queryKey: [...prayerKeys.lists(), 'group-recent', groupId, username || 'anonymous'] as const,
    queryFn: () => fetchPrayers(1, 3, 'latest', groupId, 'all'),
    enabled: groupId > 0,
    staleTime: 1000 * 60,
    refetchOnMount: true,
  })
}

export const RailRecentPrayers = ({
  groupId,
  onViewAll,
  onCompose,
}: {
  groupId: number
  onViewAll: () => void
  onCompose: () => void
}) => {
  const { data, isLoading } = useGroupRecentPrayers(groupId)
  const items = data?.data.items ?? []

  return (
    <section className="gr-rail-sec">
      <Kicker
        right={
          items.length > 0 && (
            <button type="button" className="gr-link" onClick={onViewAll}>
              모두 보기 →
            </button>
          )
        }
      >
        최근 기도제목
      </Kicker>
      {isLoading ? (
        <div className="mt-3 space-y-2">
          <div className="h-10 rounded-xl bg-[var(--surface-inset)] animate-pulse" />
          <div className="h-10 rounded-xl bg-[var(--surface-inset)] animate-pulse" />
        </div>
      ) : items.length === 0 ? (
        <button type="button" onClick={onCompose} className="gr-rail-lead text-left">
          첫 기도제목을 나눠 주세요 <span className="text-brand">→</span>
        </button>
      ) : (
        <ul className="gr-rail-list">
          {items.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={onViewAll}>
                {p.is_answered && <span className="gr-answered-tag">응답됐어요</span>}
                <span className="gr-rail-ptitle">{p.title || p.content}</span>
                <span className="gr-rail-meta">
                  {p.display_name} · {p.time_ago}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ── 이번 주 — 숫자 셋 ── */
export const RailWeek = ({ groupId, onViewAll }: { groupId: number; onViewAll: () => void }) => {
  const { data } = useGroupDigest(groupId)
  const digest = data?.data
  if (!digest) return null

  const stats = [
    { n: digest.new_prayers_week, label: '새 기도제목' },
    { n: digest.answered_week, label: '응답 소식' },
    { n: digest.checkins_today, label: '오늘 기도' },
  ]

  return (
    <section className="gr-rail-sec">
      <Kicker>이번 주 우리 방</Kicker>
      <button type="button" onClick={onViewAll} className="gr-rail-stats">
        {stats.map((s) => (
          <span key={s.label} className={s.n > 0 ? 'is-on' : ''}>
            <b className="tabular-nums">{s.n > 0 ? s.n : '–'}</b>
            <small>{s.label}</small>
          </span>
        ))}
      </button>
      <p className="gr-rail-note">
        {digest.my_checked_in ? '나도 오늘 함께 기도했어요' : '오늘 아직 기도를 남기지 않았어요'}
      </p>
    </section>
  )
}

/* ── 멤버 ── */
const PREVIEW_MAX = 6

export const RailMembers = ({
  members,
  memberCount,
  onViewAll,
}: {
  members: GroupMember[]
  memberCount: number
  onViewAll: () => void
}) => {
  const shown = members.slice(0, PREVIEW_MAX)
  const rest = Math.max(memberCount - shown.length, 0)

  return (
    <section className="gr-rail-sec">
      <Kicker
        right={
          <button type="button" className="gr-link" onClick={onViewAll}>
            모두 보기 →
          </button>
        }
      >
        함께하는 사람
      </Kicker>
      <p className="gr-rail-big">
        <b className="tabular-nums">{memberCount}</b>명
      </p>
      {shown.length > 0 && (
        <div className="gr-who !mt-3">
          <span className="gr-stack">
            {shown.map((m) => (
              <RoomAvatar key={m.user_id} name={m.display_name} url={m.avatar_url} size={38} />
            ))}
          </span>
          {rest > 0 && <span className="gr-chip-more">외 {rest}명</span>}
        </div>
      )}
    </section>
  )
}
