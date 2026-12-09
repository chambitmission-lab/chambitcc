// 플랜 상세 '지금 재생 중' — 음악 앱 재생 화면 문법으로 플랜을 보여 준다.
// 하루 = 한 곡(▶ 읽기 · ⏮⏭ 이전/다음 날 · ✓ 다 읽었어요), 막·책 = 앨범(수채화 커버),
// 가사 자리 = 오늘의 길잡이 한 줄씩. 데이터 흐름·변경은 전부 PlanDetail 이 쥐고 여기는 그리기만 한다.
import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { ReactNode } from 'react'
import type { PlanDay, PlanDetail } from '../../../../types/biblePlan'
import {
  SERMON_DEFAULT_LABEL,
  formatPlanDay,
  isCalendarPlan,
  passageRefs,
  sermonSummary,
  todayYmd,
} from '../planSchedule'
import { ALBUM_TINT, albumArtUrl, albumIndexOf, buildAlbums, focusDayNumber, todayDayNumber, type PlanAlbum } from './planAlbums'
import { useDayGuide } from './useDayGuide'
import BibleSideRail from '../../../../components/bible/BibleSideRail'
import { prefersReducedMotion } from '../../../../utils/prefersReducedMotion'
import './planPlayer.css'

// 'YYYY-MM-DD' → 'YYYY.MM.DD' (서버가 KST 달력일을 주므로 Date 변환 없이 문자열만 다듬는다)
const formatPlanDate = (value?: string | null): string | null => {
  const [y, m, d] = (value ?? '').slice(0, 10).split('-')
  return y && m && d ? `${y}.${m}.${d}` : null
}

// 시작일 + (총 일수 - 1) = 완료 예정일
const planEndDate = (start?: string | null, totalDays?: number | null): string | null => {
  const [y, m, d] = (start ?? '').slice(0, 10).split('-').map(Number)
  if (!y || !m || !d || !totalDays) return null
  const dt = new Date(y, m - 1, d + totalDays - 1)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}.${pad(dt.getMonth() + 1)}.${pad(dt.getDate())}`
}

// 365일 플랜처럼 제목이 곧 본문 범위('창세기 1-3장')인 날은 제목을 없는 셈 친다 — 같은 글자가 두 줄로 겹치지 않게
const norm = (v: string) => v.replace(/[\s–-]/g, '')
const dayTitle = (d: PlanDay): string | null => {
  const t = d.title?.trim()
  if (!t) return null
  return norm(t) === norm(passageRefs(d.passages)) ? null : t
}

const Svg = ({ size = 20, children, fill }: { size?: number; children: ReactNode; fill?: boolean }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill ? 'currentColor' : 'none'}
    stroke={fill ? 'none' : 'currentColor'}
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {children}
  </svg>
)
const CheckIcon = ({ size = 20 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

/** 한 줄 = 한 곡 — 제목이 따로 있으면 제목·본문, 없으면 본문·일차 */
const trackText = (d: PlanDay) => {
  const title = dayTitle(d)
  const refs = passageRefs(d.passages)
  return { main: title || refs, sub: title ? refs : `${d.day_number}일차` }
}

// 수록곡·앨범 모음은 날이 바뀔 때만 달라진다 — 가사가 5초마다 넘어가는 동안엔 다시 그리지 않게 memo 로 떼어 둔다
const TrackPanel = memo(function TrackPanel({
  albumDays,
  currentDay,
  todayNum,
  title,
  range,
  onSelect,
}: {
  albumDays: PlanDay[]
  currentDay: number
  todayNum: number | null
  title: string
  range: string
  onSelect: (dayNumber: number) => void
}) {
  return (
    <section className="pp-panel" aria-label="수록곡">
      <div className="pp-panel__h">
        <b>수록곡 · {title}</b>
        <span>{range}</span>
      </div>
      {albumDays.map((d) => {
        const cur = d.day_number === currentDay
        const text = trackText(d)
        return (
          <button
            type="button"
            key={d.id}
            className={`pp-trk ${cur ? 'is-cur' : ''} ${d.completed ? 'is-done' : ''}`}
            onClick={() => onSelect(d.day_number)}
            aria-current={cur ? 'true' : undefined}
          >
            <span className="pp-trk__n">
              {cur ? (
                <span className="pp-eq" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
              ) : (
                d.day_number
              )}
            </span>
            <span className="pp-trk__m">
              <b>{text.main}</b>
              <span>
                {text.sub}
                {d.scheduled_date ? ` · ${formatPlanDay(d.scheduled_date)}` : ''}
              </span>
            </span>
            {d.completed ? (
              <span className="pp-trk__ok">
                <CheckIcon size={16} />
              </span>
            ) : todayNum === d.day_number ? (
              <span className="pp-trk__tag">오늘</span>
            ) : null}
          </button>
        )
      })}
    </section>
  )
})

const AlbumShelf = memo(function AlbumShelf({
  albums,
  days,
  subscribed,
  albumIdx,
  focusAlbumIdx,
  focusNum,
  onSelect,
}: {
  albums: PlanAlbum[]
  days: PlanDay[]
  subscribed: boolean
  albumIdx: number
  focusAlbumIdx: number
  focusNum: number
  onSelect: (dayNumber: number) => void
}) {
  return (
    <div>
      <div className="pp-shelf-h">
        <b>앨범 모음</b>
        <span>
          {albums[0].label ? `${albums.length}막` : `${albums.length}권`} · {days.length}일
        </span>
      </div>
      <div className="pp-shelf">
        {albums.map((a, ai) => {
          const ad = days.slice(a.start, a.end)
          const done = ad.filter((d) => d.completed).length
          const full = subscribed && done === ad.length
          const later = subscribed && done === 0 && ai > focusAlbumIdx
          return (
            <button
              type="button"
              key={a.key}
              className={`pp-alb ${ai === albumIdx ? 'is-cur' : ''} ${later ? 'is-later' : ''}`}
              onClick={() => {
                const target = ai === focusAlbumIdx ? focusNum : (ad.find((d) => !d.completed) ?? ad[0]).day_number
                onSelect(target)
              }}
            >
              <span className="pp-alb__im">
                <img
                  src={albumArtUrl(a.art, true)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={a.gold ? 'pp-gold' : undefined}
                />
                {full ? (
                  <span className="pp-alb__ok">
                    <CheckIcon size={13} />
                  </span>
                ) : subscribed && done > 0 ? (
                  <span className="pp-alb__bar">
                    <i style={{ width: `${(done / ad.length) * 100}%` }} />
                  </span>
                ) : null}
              </span>
              <b>{a.name}</b>
              <span>
                {a.label ? `${a.label} · ` : ''}
                {full ? '다 읽음' : subscribed && done > 0 ? `${done}/${ad.length}` : `${ad.length}일`}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
})

interface Props {
  plan: PlanDetail
  /** 지금 '재생 중'인 일차 번호 */
  dayNumber: number
  onSelect: (dayNumber: number) => void
  onRead: (day: PlanDay) => void
  onToggle: (day: PlanDay) => void
  onReflect: (day: PlanDay) => void
  onSubscribe: () => void
  onRestart: () => void
  onBack: () => void
  onShare: () => void
  subscribing: boolean
  busy: boolean
  shareCopied: boolean
  /** 시트가 열려 있으면 ←/→ 키를 쉬게 한다 */
  keysEnabled: boolean
  menu?: ReactNode
  people?: ReactNode
}

const PlanPlayer = ({
  plan,
  dayNumber,
  onSelect,
  onRead,
  onToggle,
  onReflect,
  onSubscribe,
  onRestart,
  onBack,
  onShare,
  subscribing,
  busy,
  shareCopied,
  keysEnabled,
  menu,
  people,
}: Props) => {
  const days = plan.days
  const albums = useMemo(() => buildAlbums(days, plan.slug), [days, plan.slug])
  const progress = plan.progress
  const subscribed = !!progress?.subscribed
  const finished = progress?.status === 'completed'
  const personal = !!plan.is_personal
  const calendar = isCalendarPlan(plan)
  const todayNum = todayDayNumber(plan)
  const focusNum = focusDayNumber(plan)

  const idx = Math.max(
    0,
    days.findIndex((d) => d.day_number === dayNumber),
  )
  const day = days[idx]
  const albumIdx = albumIndexOf(albums, idx)
  const album = albums[albumIdx]
  const albumDays = useMemo(() => (album ? days.slice(album.start, album.end) : []), [days, album])
  const albumDone = albumDays.filter((d) => d.completed).length
  const focusAlbumIdx = albumIndexOf(
    albums,
    Math.max(
      0,
      days.findIndex((d) => d.day_number === focusNum),
    ),
  )

  const first = day?.passages[0]
  const guide = useDayGuide(first?.book_number, first?.chapter_start)

  // 가사 — 길잡이(이 장에서·눈여겨보기) · 열쇠말 · 묵상 질문 · 그날의 설교
  const lines = useMemo(() => {
    if (!day) return []
    const out: { label: string; text: string }[] = []
    if (guide?.brief?.now) out.push({ label: guide.labels[1], text: guide.brief.now })
    if (guide?.brief?.watch) out.push({ label: guide.labels[2], text: guide.brief.watch })
    if (guide?.keyword)
      out.push({
        label: `열쇠말 ‘${guide.keyword.word}’ · ${guide.keyword.count}번`,
        text: guide.keyword.meaning,
      })
    if (day.reflection_prompt) out.push({ label: '묵상 질문', text: day.reflection_prompt })
    const sermon = sermonSummary(day.sermon)
    if (sermon)
      out.push({
        label: day.sermon?.label || SERMON_DEFAULT_LABEL,
        text: sermon,
      })
    return out
  }, [day, guide])

  // 가사 한 줄씩 켜기 — 손으로 누르면 그 날은 자동 넘김을 멈춘다. 날이 바뀌면 첫 줄부터(상태를 일차에 묶어 둔다)
  const [lyric, setLyric] = useState({ day: dayNumber, line: 0, held: false })
  const line = lyric.day === dayNumber ? lyric.line : 0
  const held = lyric.day === dayNumber && lyric.held
  useEffect(() => {
    if (held || lines.length < 2 || prefersReducedMotion()) return
    const t = window.setInterval(
      () =>
        setLyric((l) => ({
          day: dayNumber,
          line: ((l.day === dayNumber ? l.line : 0) + 1) % lines.length,
          held: false,
        })),
      5000,
    )
    return () => window.clearInterval(t)
  }, [held, lines.length, dayNumber])

  // PC — ←/→ 로 이전·다음 날
  useEffect(() => {
    if (!keysEnabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key === 'ArrowLeft' && idx > 0) onSelect(days[idx - 1].day_number)
      else if (e.key === 'ArrowRight' && idx < days.length - 1) onSelect(days[idx + 1].day_number)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keysEnabled, idx, days, onSelect])

  if (!day || !album) return null

  const refs = passageRefs(day.passages)
  const title = dayTitle(day)
  const dateLabel = formatPlanDay(day.scheduled_date)
  const isFocus = day.day_number === focusNum
  const ahead = subscribed && !finished && !day.completed && day.day_number > focusNum
  const calendarUpcoming = calendar && !!plan.anchor_date && plan.anchor_date.slice(0, 10) > todayYmd()

  const hint = !subscribed
    ? '▶ 누르면 본문을 미리 읽을 수 있어요'
    : day.completed
      ? `읽은 날이에요${progress?.streak_count ? ` · ${progress.streak_count}일 연속` : ''}`
      : calendarUpcoming && isFocus
        ? `${formatPlanDay(plan.anchor_date)}에 시작해요 · 미리 읽어도 괜찮아요`
        : ahead
          ? '아직 차례가 오지 않은 날이에요 · 미리 읽어도 괜찮아요'
          : isFocus
            ? '▶ 본문을 끝까지 읽으면 ✓가 저절로 켜져요'
            : '지나간 날이에요 · 읽고 ✓를 눌러 주세요'

  // AI 묵상은 읽은(읽는) 날에만 — 미래 일차엔 숨긴다. 미구독은 둘러보기용으로 연다
  const showReflect = !personal && (!subscribed || day.completed || day.day_number <= focusNum)
  const catchUp =
    calendar &&
    subscribed &&
    !finished &&
    progress?.today_day != null &&
    (progress.behind_days ?? 0) > 0 &&
    progress.catch_up_day != null
      ? progress.catch_up_day
      : null

  const startLabel = calendar ? formatPlanDate(plan.anchor_date) : formatPlanDate(progress?.start_date)
  const endLabel = calendar
    ? formatPlanDate(days[days.length - 1]?.scheduled_date)
    : planEndDate(progress?.start_date, progress?.total_days ?? plan.total_days)

  const albumTitle = `${album.label ? `${album.label} ` : ''}${album.name}`
  const coverCls = album.gold ? 'pp-gold' : undefined

  const player = (
    <>
      <div className={`pp-cover ${subscribed && ahead ? 'is-rest' : ''}`}>
        <img src={albumArtUrl(album.art)} alt="" className={coverCls} decoding="async" />
      </div>
      <p className="pp-album-tag">
        {albumTitle} · {album.range}
      </p>

      <div className="pp-meta">
        <div className="pp-meta__txt">
          <p className="pp-meta__title">{title || refs}</p>
          <p className="pp-meta__ref">
            {title ? `${refs} · ` : ''}
            {day.day_number}일차{dateLabel ? ` · ${dateLabel}` : ''}
          </p>
        </div>
        {subscribed && (
          <button
            type="button"
            className={`pp-check ${day.completed ? 'is-on' : ''}`}
            onClick={() => onToggle(day)}
            disabled={busy}
            aria-pressed={day.completed}
            aria-label={day.completed ? '읽음 표시 지우기' : '다 읽었어요'}
            title={day.completed ? '읽음' : '다 읽었어요'}
          >
            <CheckIcon size={22} />
          </button>
        )}
      </div>

      <div className="pp-scrub">
        <div className="pp-scrub__track">
          {albumDays.map((d) => (
            <button
              type="button"
              key={d.id}
              className={`pp-scrub__seg ${d.completed ? 'is-done' : ''} ${d.day_number === day.day_number ? 'is-cur' : ''}`}
              onClick={() => onSelect(d.day_number)}
              aria-label={`${d.day_number}일차`}
            />
          ))}
        </div>
        <div className="pp-scrub__lab">
          <span>{albumDays[0]?.day_number}일차</span>
          <span>{subscribed ? `${albumDone} / ${albumDays.length} 읽음` : `${albumDays.length}일`}</span>
          <span>{albumDays[albumDays.length - 1]?.day_number}일차</span>
        </div>
      </div>

      <div className="pp-ctl">
        <button
          type="button"
          className="pp-ctl__skip"
          onClick={() => onSelect(days[idx - 1].day_number)}
          disabled={idx === 0}
          aria-label="이전 날"
        >
          <Svg size={30} fill>
            <path d="M11 6.5v11a.8.8 0 0 1-1.25.66L2.6 13.1a1.3 1.3 0 0 1 0-2.2l7.15-5.06A.8.8 0 0 1 11 6.5zm10 0v11a.8.8 0 0 1-1.25.66L12.6 13.1a1.3 1.3 0 0 1 0-2.2l7.15-5.06A.8.8 0 0 1 21 6.5z" />
          </Svg>
          <span>이전</span>
        </button>
        <button type="button" className="pp-play" onClick={() => onRead(day)} aria-label={`${refs} 읽기`}>
          <Svg size={34} fill>
            <path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.5-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8z" />
          </Svg>
        </button>
        <button
          type="button"
          className="pp-ctl__skip"
          onClick={() => onSelect(days[idx + 1].day_number)}
          disabled={idx >= days.length - 1}
          aria-label="다음 날"
        >
          <Svg size={30} fill>
            <path d="M13 6.5v11a.8.8 0 0 0 1.25.66l7.15-5.06a1.3 1.3 0 0 0 0-2.2L14.25 5.84A.8.8 0 0 0 13 6.5zm-10 0v11a.8.8 0 0 0 1.25.66l7.15-5.06a1.3 1.3 0 0 0 0-2.2L4.25 5.84A.8.8 0 0 0 3 6.5z" />
          </Svg>
          <span>다음</span>
        </button>
      </div>
      <p className="pp-hint">{hint}</p>

      {(showReflect || !isFocus || catchUp != null) && (
        <div className="pp-chips">
          {showReflect && (
            <button type="button" className="pp-chip" onClick={() => onReflect(day)}>
              <Svg size={17}>
                <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
              </Svg>
              AI 묵상
            </button>
          )}
          {catchUp != null && catchUp !== day.day_number && (
            <button type="button" className="pp-chip" onClick={() => onSelect(catchUp)}>
              밀린 {progress?.behind_days}일 · {catchUp}일차부터
            </button>
          )}
          {!isFocus && (
            <button type="button" className="pp-chip" onClick={() => onSelect(focusNum)}>
              <Svg size={16}>
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </Svg>
              {subscribed && !finished
                ? focusNum === todayNum
                  ? '오늘로'
                  : '이어 읽을 곳으로'
                : finished
                  ? '마지막 날로'
                  : '처음으로'}
            </button>
          )}
        </div>
      )}

      {!subscribed && (
        <div className="pp-cta">
          <button type="button" className="pp-cta__btn" onClick={onSubscribe} disabled={subscribing}>
            {subscribing ? '시작하는 중…' : '이 플랜 시작하기'}
          </button>
          <p>
            {calendar
              ? '교회 일정에 맞춰 오늘 본문부터 함께 읽어요'
              : (plan.participant_count ?? 0) > 0
                ? `지금 ${(plan.participant_count ?? 0).toLocaleString()}명이 함께 읽고 있어요`
                : `${plan.total_days}일 동안 매일 함께 읽어요`}
          </p>
        </div>
      )}
      {finished && (
        <div className="pp-done-banner">
          <b>완주를 축하해요!</b>
          <button type="button" onClick={onRestart}>
            처음부터 다시 시작
          </button>
        </div>
      )}
    </>
  )

  const upNext = days.slice(idx + 1, idx + 4)

  const lyricsView = (
    <>
      {lines.length > 0 && (
        <section className="pp-lyrics" aria-label="오늘의 길잡이">
          <p className="pp-sec-h">가사 · 오늘의 길잡이</p>
          {lines.map((l, i) => (
            <button
              type="button"
              key={`${day.day_number}-${i}`}
              className={`pp-line ${i === line ? 'is-on' : ''}`}
              onClick={() => setLyric({ day: dayNumber, line: i, held: true })}
            >
              <small>{l.label}</small>
              {l.text}
            </button>
          ))}
        </section>
      )}
      {/* 다음 곡 — 이어지는 세 날(막·책 경계를 넘어도 그대로). PC 에선 판 오른쪽 아래를 채운다 */}
      {upNext.length > 0 && (
        <section className="pp-next" aria-label="다음 곡">
          <p className="pp-next__h">다음 곡</p>
          {upNext.map((d) => {
            const text = trackText(d)
            return (
              <button
                type="button"
                key={d.id}
                className={`pp-trk ${d.completed ? 'is-done' : ''}`}
                onClick={() => onSelect(d.day_number)}
              >
                <span className="pp-trk__n">{d.day_number}</span>
                <span className="pp-trk__m">
                  <b>{text.main}</b>
                  <span>{text.sub}</span>
                </span>
                {d.completed && (
                  <span className="pp-trk__ok">
                    <CheckIcon size={15} />
                  </span>
                )}
              </button>
            )
          })}
        </section>
      )}
    </>
  )

  const side = (
    <div className="pp-below__side">
      {albums.length > 1 && (
        <AlbumShelf
          albums={albums}
          days={days}
          subscribed={subscribed}
          albumIdx={albumIdx}
          focusAlbumIdx={focusAlbumIdx}
          focusNum={focusNum}
          onSelect={onSelect}
        />
      )}

      <section className="pp-panel pp-intro" aria-label="플랜 소개">
        <div className="pp-intro__tags">
          <span>{plan.total_days}일 플랜</span>
          {calendar && <span>교회 일정</span>}
          {personal ? (
            <span>{plan.is_owner ? '내가 만든 플랜' : `${plan.owner_name ?? '친구'}님의 플랜`}</span>
          ) : (
            plan.level && <span>{plan.level}</span>
          )}
          {(plan.participant_count ?? 0) > 0 && <span>{(plan.participant_count ?? 0).toLocaleString()}명 참여</span>}
          {(plan.completed_count ?? 0) > 0 && <span>{(plan.completed_count ?? 0).toLocaleString()}명 완주</span>}
        </div>
        <h2>{plan.title}</h2>
        {plan.subtitle && <p className="pp-intro__sub">{plan.subtitle}</p>}
        {plan.description && <p className="pp-intro__desc">{plan.description}</p>}
        {subscribed && progress && (
          <>
            <div className="pp-stats">
              <div>
                <b>
                  {progress.completed_days}
                  <small> / {progress.total_days}</small>
                </b>
                <span>읽은 날</span>
              </div>
              <div>
                <b>{progress.streak_count}일</b>
                <span>연속</span>
              </div>
              <div>
                <b>{progress.percent}%</b>
                <span>진행률</span>
              </div>
            </div>
            {(startLabel || endLabel) && (
              <div className="pp-dates">
                <span>{startLabel ? `시작 ${startLabel}` : ''}</span>
                <span>{endLabel ? `완료 예정 ${endLabel}` : ''}</span>
              </div>
            )}
          </>
        )}
      </section>

      {people && <div className="pp-people">{people}</div>}
    </div>
  )

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100 page-stage">
      {/* 뼈대는 다른 성경 화면(PlanList)과 같다 — PC 1240 셸 · 성경 좌측 레일 · 둥근 본문 카드 · sticky 헤더 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-2 lg:pb-12">
        <BibleSideRail active="plans" />
        <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen pb-bottomnav-safe lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:min-h-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:pb-10 lg:overflow-clip">
          <div className="sticky top-14 z-20 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm px-2.5 py-2 flex items-center gap-1 text-gray-600 dark:text-white/70">
            <button type="button" className="pp-icon-btn" onClick={onBack} aria-label="읽기 플랜으로">
              <Svg size={20}>
                <polyline points="15 18 9 12 15 6" />
              </Svg>
            </button>
            <h1 className="flex-1 min-w-0 truncate text-base lg:text-[19px] font-bold tracking-[-0.015em] text-ink-strong">
              {plan.title}
            </h1>
            <button
              type="button"
              className="pp-icon-btn"
              onClick={onShare}
              aria-label={personal ? '초대하기' : '플랜 공유'}
            >
              {shareCopied ? (
                <CheckIcon size={18} />
              ) : (
                <Svg size={19}>
                  <path d="M12 3v13" />
                  <polyline points="8 7 12 3 16 7" />
                  <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
                </Svg>
              )}
            </button>
            {menu}
          </div>

          <div className="pp-body">
            {/* 재생 판 — 커버에서 번진 몰입 배경은 이 판 안에만 */}
            {/* 판 머리는 바탕색 → 커버 다리 색 → 판 순으로 스며든다(헤더 밑줄 없음) */}
            <section
              className="pp-stage"
              aria-label="지금 재생 중"
              style={
                {
                  '--pp-tint-l': ALBUM_TINT[album.art][0],
                  '--pp-tint-d': ALBUM_TINT[album.art][1],
                } as CSSProperties
              }
            >
              <div className="pp-bg" aria-hidden>
                <img key={album.art} src={albumArtUrl(album.art, true)} alt="" />
              </div>
              <div className="pp-left">{player}</div>
              <div className="pp-right">{lyricsView}</div>
            </section>

            <div className="pp-below">
              <TrackPanel
                albumDays={albumDays}
                currentDay={day.day_number}
                todayNum={todayNum}
                title={albumTitle}
                range={album.range}
                onSelect={onSelect}
              />
              {side}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PlanPlayer
