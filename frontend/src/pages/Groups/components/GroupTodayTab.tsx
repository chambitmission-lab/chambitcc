// 기도방 "오늘" 탭 — 한 문장 무대(2026-12-15 개편, 시안 dev/group-room〔시안 화면은 2026-12-18 정리 — git 기록〕).
// 첫머리 문장(오늘 N명이 기도했어요) + 중보 CTA → 이번 주 함께(큰 숫자+7일) → 이번 주의 이름(중보 릴레이)
// → 오늘의 말씀(고딕 첫 호흡·끝 어절 파랑, 12-15 형광펜 폐지) → 함께 기도할 제목 2개 → 함께 기도 시간 → 다가오는 모임.
// 구 GroupHomeHero(하늘·양 배너)·IntercessionRelayCard·응답률 카드를 대체한다.
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGroupDigest, useGroupCheckin } from '../../../hooks/useGroups'
import { usePrayersInfinite } from '../../../hooks/usePrayersQuery'
import { prayerToastFeedback } from '../../../components/prayer/prayerFeedback'
import PrayerDetail from '../../Home/components/PrayerDetail'
import { toastFeedback, showToast } from '../../../utils/toast'
import { kstDateKey, parseKstDate } from '../../../utils/kstTime'
import { relayIndex, relayOrder } from '../utils/relay'
import { KO_WEEKDAYS } from '../../../utils/dateUtils'
import type { GroupMember, PrayerGroup } from '../../../types/prayer'
import type { Event } from '../../../types/event'
import { BarCta, GroupPrayerRow, Kicker, RoomAvatar, Stage } from './GroupRoomUi'
import { splitVerseHead, useInView, useRoll } from '../utils/roomMotion'

const dayLabel = (iso: string) => {
  const d = KO_WEEKDAYS[new Date(iso + 'T00:00:00').getDay()]
  return d === '일' ? '주일' : d
}

interface GroupTodayTabProps {
  group: PrayerGroup
  members: GroupMember[]
  myUsername?: string | null
  meetings: Event[]
  meetingsLoading: boolean
  nowMs: number
  onStartIntercession: () => void
  onCompose: () => void
  onCreateMeeting: () => void
  goPrayers: () => void
}

const GroupTodayTab = ({
  group,
  members,
  myUsername,
  meetings,
  meetingsLoading,
  nowMs,
  onStartIntercession,
  onCompose,
  onCreateMeeting,
  goPrayers,
}: GroupTodayTabProps) => {
  const groupId = group.id
  const { data, isLoading } = useGroupDigest(groupId)
  const digest = data?.data
  const checkin = useGroupCheckin(toastFeedback({ error: '체크인에 실패했습니다' }))
  const hasPrayers = (group.prayer_count ?? 0) > 0

  // 기도 탭(최신순·전체)과 같은 캐시 — 여기서 함께 기도해도 기도 탭에 그대로 반영된다
  const prayerHook = usePrayersInfinite('latest', groupId, 'all', undefined, prayerToastFeedback)
  const openPrayers = prayerHook.prayers.filter((p) => !p.is_answered).slice(0, 2)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [detailReplies, setDetailReplies] = useState(false)
  const handleToggle = useCallback(
    async (id: number) => {
      try {
        await prayerHook.handlePrayerToggle(id)
      } catch (error) {
        showToast(error instanceof Error ? error.message : '함께 기도에 실패했어요', 'error')
      }
    },
    [prayerHook],
  )

  const todayKey = kstDateKey(new Date())
  const weekTotal = digest?.week_days.reduce((s, d) => s + d.count, 0) ?? 0
  const todayN = useRoll(digest?.checkins_today ?? 0)
  const weekN = useRoll(weekTotal)

  const order = useMemo(() => relayOrder(members), [members])
  const ri = relayIndex(order.length)
  const relay = ri >= 0 ? order[ri] : null
  // 다음 차례 최대 3명 (다음 주 · 2주 뒤 · 3주 뒤)
  const relayUpcoming =
    ri >= 0
      ? Array.from({ length: Math.min(3, order.length - 1) }, (_, k) => order[(ri + k + 1) % order.length])
      : []
  const relayIsMe = !!relay && !!myUsername && relay.username === myUsername

  const [verseRef, verseIn] = useInView()
  const verse = group.theme_verse
  const [verseHead, verseRest] = verse ? splitVerseHead(verse.text) : ['', '']

  const kickerDate = new Date().toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  if (isLoading) {
    return (
      <div className="pt-7 space-y-3" aria-busy="true">
        <div className="h-4 w-32 rounded-full bg-[var(--surface-inset)] animate-pulse" />
        <div className="h-40 rounded-3xl bg-[var(--surface-inset)] animate-pulse" />
        <div className="h-16 rounded-2xl bg-[var(--surface-inset)] animate-pulse" />
      </div>
    )
  }

  const names = digest?.checkin_names_today ?? []
  const others = (digest?.checkins_today ?? 0) - names.length
  const checkedIn = !!digest?.my_checked_in

  return (
    <>
      {/* ── 첫머리 문장 ── */}
      <Stage
        kicker={kickerDate}
        lines={
          (digest?.checkins_today ?? 0) > 0
            ? [
                <>
                  오늘 <em className="tabular-nums">{todayN}명</em>이
                </>,
                '이 방을 위해',
                '기도했어요',
              ]
            : ['오늘의', '첫 기도를', '시작해 보세요']
        }
      >
        {names.length > 0 && (
          <div className="gr-who">
            {names.map((n) => (
              <span key={n} className="gr-chip">
                <RoomAvatar
                  name={n}
                  url={members.find((m) => m.display_name === n)?.avatar_url}
                  size={26}
                />
                {n}
              </span>
            ))}
            {others > 0 && <span className="gr-chip-more">외 {others}명</span>}
          </div>
        )}
        {hasPrayers ? (
          <BarCta
            label={
              checkedIn ? (
                <>
                  <span className="gr-cta-done">오늘 기도했어요</span>
                  <span className="gr-cta-again">다시 기도하기</span>
                </>
              ) : (
                '오늘의 중보 시작하기'
              )
            }
            done={checkedIn}
            onClick={onStartIntercession}
          />
        ) : (
          <BarCta label="첫 기도제목 나누기" onClick={onCompose} />
        )}
        {!checkedIn && (
          <button
            type="button"
            className="gr-quiet"
            disabled={checkin.isPending}
            onClick={() => checkin.mutate(groupId)}
          >
            {checkin.isPending ? '기록하는 중…' : '기도만 남길게요'}
          </button>
        )}
      </Stage>

      {/* ── 이번 주 함께 ── */}
      {digest && (
        <section className="gr-sec gr-split">
          <div>
            <Kicker>이번 주 함께</Kicker>
            {weekTotal > 0 ? (
              <p className="gr-giant tabular-nums">
                {weekN}
                <small>번</small>
              </p>
            ) : (
              <p className="gr-lead">이번 주 첫 기도를 기다리고 있어요</p>
            )}
          </div>
          <div className="gr-days" aria-label="최근 7일 함께 기도한 사람 수">
            {digest.week_days.map((d) => {
              const today = d.date === todayKey
              return (
                <span key={d.date} className={`${d.count ? 'is-on' : ''} ${today ? 'is-today' : ''}`}>
                  <b>{today ? '오늘' : dayLabel(d.date)}</b>
                  <i className="tabular-nums">{d.count || '–'}</i>
                </span>
              )
            })}
          </div>
        </section>
      )}

      {/* ── 이번 주의 이름 (중보 릴레이) ── */}
      {relay && (
        <section className="gr-sec">
          <Kicker
            right={
              <span className="gr-only tabular-nums">
                {ri + 1} / {order.length}번째
              </span>
            }
          >
            이번 주의 이름 · 중보 릴레이
          </Kicker>
          <div className="gr-relay-hero">
            <RoomAvatar name={relay.display_name} url={relay.avatar_url} size={64} className="gr-relay-face" />
            <p className="gr-name">{relay.display_name}</p>
          </div>
          <p className="gr-lead gr-relay-lead">
            {relayIsMe
              ? '이번 주엔 우리 모두가 나를 위해 기도해요'
              : '한 주 동안 우리 모두 이 이름을 부르며 기도해요'}
          </p>
          {relayUpcoming.length > 0 && (
            <ol className="gr-relay-track" aria-label="중보 릴레이 다음 차례">
              {relayUpcoming.map((m, k) => (
                <li key={m.user_id}>
                  <span className="gr-relay-when">{k === 0 ? '다음 주' : `${k + 1}주 뒤`}</span>
                  <span className="gr-chip">
                    <RoomAvatar name={m.display_name} url={m.avatar_url} size={26} />
                    {m.display_name}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* ── 오늘의 말씀 (테마가 있는 방) ── */}
      {verse && group.theme && (
        <section ref={verseRef} className={`gr-sec gr-verse ${verseIn ? 'is-in' : ''}`}>
          <Kicker>오늘의 말씀 · {group.theme.name}</Kicker>
          {/* 첫 호흡 전체를 위 섹션과 같은 고딕으로 크게, 마지막 어절만 파랑(“오늘 N명”과 같은 규칙) */}
          <p className="gr-verse-head">
            {verseHead.split(' ').map((w, i, arr) => (
              <span key={i} style={{ animationDelay: `${i * 70}ms` }}>
                {i === arr.length - 1 && arr.length > 1 ? <em>{w}</em> : w}{' '}
              </span>
            ))}
          </p>
          {verseRest && <p className="gr-verse-rest">{verseRest}</p>}
          <div className="gr-verse-foot">
            <span className="gr-ref">
              {verse.book_name_ko} {verse.chapter}:{verse.verse}
            </span>
            <Link to="/bible/situation" className="gr-link">
              이 상황의 말씀 더 보기 →
            </Link>
          </div>
        </section>
      )}

      {/* ── 함께 기도할 제목 ── */}
      {hasPrayers && openPrayers.length > 0 && (
        <section className="gr-sec">
          <Kicker
            right={
              <button type="button" className="gr-link" onClick={goPrayers}>
                모두 보기 →
              </button>
            }
          >
            함께 기도할 제목
          </Kicker>
          <ol className="gr-plist">
            {openPrayers.map((p) => (
              <GroupPrayerRow
                key={p.id}
                prayer={p}
                showBody={false}
                onToggle={handleToggle}
                onOpen={(id, replies) => {
                  setDetailId(id)
                  setDetailReplies(!!replies)
                }}
              />
            ))}
          </ol>
        </section>
      )}

      {/* ── 함께 기도 시간 ── */}
      {group.prayer_time && (
        <section className="gr-sec">
          <Kicker
            right={
              <Link to={`/prayer-focus?group=${groupId}`} className="gr-link">
                골방 기도 →
              </Link>
            }
          >
            함께 기도 시간
          </Kicker>
          <p className="gr-lead">
            매일 <span className="text-brand tabular-nums">{group.prayer_time}</span>, 시간이 되면 모두에게 알림이 가요
          </p>
        </section>
      )}

      {/* ── 다가오는 모임 — 없으면 관리자에게만 만들기 입구 ── */}
      {(meetings.length > 0 || group.is_admin) && (
        <section className="gr-sec">
          <Kicker
            right={
              group.is_admin && (
                <button type="button" className="gr-link" onClick={onCreateMeeting}>
                  ＋ 모임 만들기
                </button>
              )
            }
          >
            다가오는 모임
          </Kicker>
          {meetingsLoading ? (
            <span className="gr-spinner" />
          ) : meetings.length === 0 ? (
            <p className="gr-note">아직 잡힌 모임이 없어요</p>
          ) : (
            <div className="gr-meet-list">
              {meetings.map((m) => {
                const start = parseKstDate(m.start_datetime)
                const day = Number(
                  start.toLocaleDateString('en-US', { timeZone: 'Asia/Seoul', day: 'numeric' }),
                )
                const month = start.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long' })
                const when = start.toLocaleString('ko-KR', {
                  timeZone: 'Asia/Seoul',
                  weekday: 'long',
                  hour: 'numeric',
                  minute: '2-digit',
                })
                const closed = !!m.rsvp_deadline && parseKstDate(m.rsvp_deadline).getTime() <= nowMs
                return (
                  <Link key={m.id} to={`/events/${m.id}`} className="gr-meet">
                    <span className="gr-meet-day">
                      {day}
                      <small>{month}</small>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="gr-meet-title truncate">{m.title}</p>
                      <p className="gr-meet-sub">
                        {when}
                        {m.location ? ` · ${m.location}` : ''}
                        {closed ? ' · 접수 마감' : ''}
                      </p>
                    </div>
                    <span className="gr-pill">{m.attendance_count}명 참석</span>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      )}

      {detailId && (
        <PrayerDetail
          prayerId={detailId}
          initialData={prayerHook.prayers.find((p) => p.id === detailId)}
          initialOpenReplies={detailReplies}
          onClose={() => {
            setDetailId(null)
            setDetailReplies(false)
          }}
        />
      )}
    </>
  )
}

export default GroupTodayTab
