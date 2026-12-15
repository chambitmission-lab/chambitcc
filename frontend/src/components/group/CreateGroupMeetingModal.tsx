// 그룹장이 자기 방의 모임을 잡는 시트.
// 2026-12-16 기도방 '한 문장 무대'(gs-) 문법으로 개편 — 모임 이름은 큰 글씨 입력, 섹션은 잉크 선,
// 고른 알약은 잉크로 뒤집힘, 날짜·시각도 큰 글씨, 저장은 검은 막대. 스타일은 groupRoom.css gm-
// 네이티브 datetime-local(브라우저 로케일·OS 달력)을 버리고 앱 공통 DatePicker/TimePicker를 쓴다.
// 종료·마감은 절대 일시가 아니라 "얼마나 / 언제까지"라는 상대값으로 받는다 —
// 그룹장이 실제로 아는 건 "몇 시에 모여서 두 시간"이지 "몇 시에 끝나는지"가 아니다.
import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import DatePicker from '../common/DatePicker'
import TimePicker from '../common/TimePicker'
import { Kicker } from '../../pages/Groups/components/GroupRoomUi'
import '../../pages/Groups/groupRoom.css'
import { useLanguage } from '../../contexts/LanguageContext'
import { translations } from '../../locales'
import { createEvent } from '../../api/event'
import { eventKeys } from '../../hooks/useEvents'
import { showToast } from '../../utils/toast'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { calendarDateKey, kstNow } from '../../utils/kstTime'
import { addMinutes, joinDT, splitDT, toLocalDatetimeInput } from '../../utils/datetimeParts'
import { SheetGrabber } from '../common/SheetGrabber'
import { KO_WEEKDAYS } from '../../utils/dateUtils'

interface CreateGroupMeetingModalProps {
  isOpen: boolean
  onClose: () => void
  groupId: number
  groupName: string
}

/* 구역·셀 모임은 이름이 몇 가지로 반복된다 — 타이핑 대신 한 번 탭 */
const TITLE_PRESETS = ['구역예배', '셀 모임', '기도 모임', '친교 모임', '성경공부']

type EndMode = '1h' | '90m' | '2h' | 'custom'
const END_OPTIONS: { key: EndMode; label: string; minutes?: number }[] = [
  { key: '1h', label: '1시간', minutes: 60 },
  { key: '90m', label: '1시간 30분', minutes: 90 },
  { key: '2h', label: '2시간', minutes: 120 },
  { key: 'custom', label: '직접 설정' },
]

type RsvpMode = 'none' | 'atStart' | '1d' | '3d' | 'custom'
const RSVP_OPTIONS: { key: RsvpMode; label: string; minutesBefore?: number }[] = [
  { key: 'none', label: '마감 없음' },
  { key: 'atStart', label: '시작 전까지', minutesBefore: 0 },
  { key: '1d', label: '하루 전', minutesBefore: 60 * 24 },
  { key: '3d', label: '3일 전', minutesBefore: 60 * 24 * 3 },
  { key: 'custom', label: '직접 선택' },
]

const WEEKDAYS = KO_WEEKDAYS

/** 'YYYY-MM-DDTHH:mm' → '8월 10일 (일) 오후 2:00' — 멤버에게 보일 모습 그대로 */
const humanize = (v: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v)
  if (!m) return ''
  const [, y, mo, d, hh, mm] = m
  const day = WEEKDAYS[new Date(+y, +mo - 1, +d).getDay()]
  const h = +hh
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${+mo}월 ${+d}일 (${day}) ${h < 12 ? '오전' : '오후'} ${h12}:${mm}`
}

/** 'HH:mm' 조각만 사람 표기로 (종료 시각은 날짜를 반복하지 않는다) */
const humanizeTime = (v: string): string => {
  const m = /T(\d{2}):(\d{2})$/.exec(v)
  if (!m) return ''
  const h = +m[1]
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h < 12 ? '오전' : '오후'} ${h12}:${m[2]}`
}

const CreateGroupMeetingModal = ({
  isOpen,
  onClose,
  groupId,
  groupName,
}: CreateGroupMeetingModalProps) => {
  const { language } = useLanguage()
  const t = translations[language]
  const queryClient = useQueryClient()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startDt, setStartDt] = useState('')
  const [endDt, setEndDt] = useState('')
  const [location, setLocation] = useState('')
  const [rsvpDeadline, setRsvpDeadline] = useState('')
  const [endMode, setEndMode] = useState<EndMode>('90m')
  const [rsvpMode, setRsvpMode] = useState<RsvpMode>('none')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const startParts = splitDT(startDt)
  const endParts = splitDT(endDt)
  const deadlineParts = splitDT(rsvpDeadline)

  // 같은 'YYYY-MM-DDTHH:mm' 형식이라 문자열 비교로 시각 순서를 판정할 수 있다
  const rsvpAfterStart = !!rsvpDeadline && !!startDt && rsvpDeadline > startDt
  const endBeforeStart = !!startDt && !!endDt && endDt < startDt

  const handleClose = () => {
    if (submitting) return
    setTitle('')
    setDescription('')
    setStartDt('')
    setEndDt('')
    setLocation('')
    setRsvpDeadline('')
    setEndMode('90m')
    setRsvpMode('none')
    setErrorMsg('')
    onClose()
  }

  // 뒤로가기 → 모달만 닫기
  useModalBackButton(handleClose, isOpen)

  /* 시작이 정해지거나 바뀌면 종료·마감을 한 곳에서 같이 굴린다 */
  const applyStart = (start: string, nextEndMode = endMode, nextRsvpMode = rsvpMode) => {
    setStartDt(start)

    const dur = END_OPTIONS.find((o) => o.key === nextEndMode)?.minutes
    if (dur != null) {
      setEndDt(start ? addMinutes(start, dur) : '')
    } else if (start) {
      // 직접 설정 중이라도 종료가 시작보다 앞서게 두지는 않는다
      setEndDt((prev) => (!prev || prev < start ? addMinutes(start, 90) : prev))
    }

    if (nextRsvpMode === 'none') {
      setRsvpDeadline('')
    } else {
      const before = RSVP_OPTIONS.find((o) => o.key === nextRsvpMode)?.minutesBefore
      if (before != null) setRsvpDeadline(start ? addMinutes(start, -before) : '')
    }
  }

  /* 구역 모임의 현실적인 기본값 — 주일 오후 2시(예배 후), 평일은 저녁 7시 30분 */
  const handleQuickDate = (mode: 'sunday' | 'today' | 'tomorrow' | 'nextWeek') => {
    const base = kstNow()
    base.setSeconds(0, 0)
    if (mode === 'tomorrow') base.setDate(base.getDate() + 1)
    if (mode === 'nextWeek') base.setDate(base.getDate() + 7)
    if (mode === 'sunday') {
      // 다가오는 주일 (오늘이 일요일이면 오늘)
      base.setDate(base.getDate() + ((7 - base.getDay()) % 7))
      base.setHours(14, 0)
    } else {
      base.setHours(19, 30)
    }
    applyStart(toLocalDatetimeInput(base))
  }

  const handleEndMode = (mode: EndMode) => {
    setEndMode(mode)
    applyStart(startDt, mode)
  }

  const handleRsvpMode = (mode: RsvpMode) => {
    setRsvpMode(mode)
    if (mode === 'custom') {
      // 직접 선택으로 들어올 때 빈칸 대신 시작 시각을 출발점으로 깔아 준다
      setRsvpDeadline((prev) => prev || startDt)
    } else {
      applyStart(startDt, endMode, mode)
    }
  }

  // 멤버에게 보일 한 줄 — 값이 흩어져 있어도 결과가 한눈에 확인된다
  const preview = useMemo(() => {
    if (!startDt) return ''
    const head = humanize(startDt)
    const tail = endDt && !endBeforeStart ? ` ~ ${humanizeTime(endDt)}` : ''
    return `${head}${tail}`
  }, [startDt, endDt, endBeforeStart])

  const canSubmit =
    !!title.trim() && !!startDt && !!endDt && !endBeforeStart && !rsvpAfterStart && !submitting

  // 시트를 연 시점 기준 — 렌더마다 시간을 다시 읽지 않는다
  const todayStillOpen = useMemo(() => {
    const now = kstNow()
    return now.getHours() * 60 + now.getMinutes() < 19 * 60 + 30
  }, [])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (!canSubmit) return

    setSubmitting(true)
    try {
      await createEvent({
        title: title.trim(),
        description: description.trim() || undefined,
        category: 'meeting',
        start_datetime: startDt,
        end_datetime: endDt,
        location: location.trim() || undefined,
        repeat_type: 'none',
        is_published: true,
        group_id: groupId,
        rsvp_deadline: rsvpDeadline || null,
      })
      showToast(t.createSuccess, 'success')
      queryClient.invalidateQueries({ queryKey: eventKeys.lists() })
      handleClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.error)
    } finally {
      setSubmitting(false)
    }
  }

  const closeIcon = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )

  // 선택 알약 — 고른 것은 잉크로 뒤집힌다(색 말고 면)
  const pill = (active: boolean) => (active ? 'is-ink' : '')

  return (
    <div className="gs-backdrop" onClick={handleClose}>
      <div
        className="gr-room gs-sheet gm-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="모임 만들기"
        onClick={(e) => e.stopPropagation()}
      >
        <SheetGrabber onClose={handleClose} className="gm-grabber sm:hidden" />
        <div className="gs-top">
          <p className="gs-top-title">모임 만들기</p>
          <button type="button" onClick={handleClose} className="gr-icon" aria-label="닫기">
            {closeIcon}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="gs-form">
          <div className="gs-scroll">
            <div className="gs-pad">
              {/* 무대 — 모임 이름이 곧 큰 글씨 */}
              <div className="gs-hero">
                <p className="gr-date truncate">{groupName}</p>
                <label className="gs-label" htmlFor="gm-title">
                  무슨 모임인가요
                </label>
                <input
                  id="gm-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="모임 이름"
                  required
                  maxLength={200}
                  className="gs-name-input"
                />
                <div className="gs-themes">
                  {TITLE_PRESETS.map((p) => (
                    <button key={p} type="button" onClick={() => setTitle(p)} className={pill(title === p)}>
                      {p}
                    </button>
                  ))}
                </div>
                {errorMsg && <p className="gs-error">{errorMsg}</p>}
              </div>

              {/* 언제 — 자주 쓰는 시각은 한 번에, 아니면 달력·시간 */}
              <section className="gr-sec gs-sec">
                <Kicker>언제 모이나요</Kicker>
                <div className="gs-themes">
                  <button type="button" onClick={() => handleQuickDate('sunday')}>
                    이번 주일 오후 2시
                  </button>
                  {/* 이미 저녁 7시 반이 지난 시각이라면 '오늘' 칩은 과거 모임을 만들 뿐이다 */}
                  {todayStillOpen && (
                    <button type="button" onClick={() => handleQuickDate('today')}>
                      오늘 저녁 7시 반
                    </button>
                  )}
                  <button type="button" onClick={() => handleQuickDate('tomorrow')}>
                    내일 저녁 7시 반
                  </button>
                  <button type="button" onClick={() => handleQuickDate('nextWeek')}>
                    다음 주 같은 요일
                  </button>
                </div>
                <div className="gm-when">
                  <div>
                    <span className="gs-label">날짜</span>
                    <DatePicker
                      value={startParts.date}
                      onChange={(date) => applyStart(joinDT(date, startParts.time || '19:30'))}
                      minDate={calendarDateKey(kstNow())}
                      placeholder="날짜 고르기"
                      className="gm-pick"
                      large
                    />
                  </div>
                  <div>
                    <span className="gs-label">시작</span>
                    <TimePicker
                      value={startParts.time}
                      onChange={(time) =>
                        applyStart(joinDT(startParts.date || calendarDateKey(kstNow()), time))
                      }
                      placeholder="시간"
                      className="gm-pick"
                      large
                    />
                  </div>
                </div>
              </section>

              {/* 얼마나 — 종료 "시각"이 아니라 "길이"로 받는다 */}
              <section className="gr-sec gs-sec">
                <Kicker>얼마나 모이나요</Kicker>
                <div className="gs-themes" role="radiogroup">
                  {END_OPTIONS.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      role="radio"
                      aria-checked={endMode === o.key}
                      onClick={() => handleEndMode(o.key)}
                      className={pill(endMode === o.key)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {endMode === 'custom' && (
                  <div className="gm-when">
                    <div>
                      <span className="gs-label">끝나는 날</span>
                      <DatePicker
                        value={endParts.date}
                        onChange={(date) =>
                          setEndDt(joinDT(date, endParts.time || startParts.time || '21:00'))
                        }
                        minDate={startParts.date || undefined}
                        placeholder="날짜 고르기"
                        className="gm-pick"
                        large
                      />
                    </div>
                    <div>
                      <span className="gs-label">끝</span>
                      <TimePicker
                        value={endParts.time}
                        onChange={(time) => setEndDt(joinDT(endParts.date || startParts.date, time))}
                        placeholder="시간"
                        className="gm-pick"
                        large
                      />
                    </div>
                  </div>
                )}
                {endBeforeStart && <p className="gs-error">종료가 시작보다 앞설 수 없어요.</p>}
              </section>

              {/* 어디서 */}
              <section className="gr-sec gs-sec">
                <Kicker>어디서 모이나요</Kicker>
                <div className="gm-place">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="김집사님 댁 · 교회 소예배실"
                    maxLength={200}
                    aria-label="모이는 곳"
                  />
                </div>
              </section>

              {/* 참석 마감 — 절대 일시 대신 시작 기준 상대값 */}
              <section className="gr-sec gs-sec">
                <Kicker>참석은 언제까지 받을까요</Kicker>
                <div className="gs-themes" role="radiogroup">
                  {RSVP_OPTIONS.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      role="radio"
                      aria-checked={rsvpMode === o.key}
                      onClick={() => handleRsvpMode(o.key)}
                      className={pill(rsvpMode === o.key)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {rsvpMode === 'custom' && (
                  <div className="gm-when">
                    <div>
                      <span className="gs-label">마감 날</span>
                      <DatePicker
                        value={deadlineParts.date}
                        onChange={(date) =>
                          setRsvpDeadline(
                            joinDT(date, deadlineParts.time || startParts.time || '23:30'),
                          )
                        }
                        maxDate={startParts.date || undefined}
                        placeholder="날짜 고르기"
                        className="gm-pick"
                        large
                      />
                    </div>
                    <div>
                      <span className="gs-label">마감 시각</span>
                      <TimePicker
                        value={deadlineParts.time}
                        onChange={(time) =>
                          setRsvpDeadline(joinDT(deadlineParts.date || startParts.date, time))
                        }
                        placeholder="시간"
                        className="gm-pick"
                        large
                      />
                    </div>
                  </div>
                )}
                {rsvpAfterStart ? (
                  <p className="gs-error">{t.rsvpDeadlineAfterStart}</p>
                ) : rsvpMode !== 'none' && !startDt ? (
                  <p className="gs-hint">모이는 시각을 정하면 마감이 자동으로 계산돼요.</p>
                ) : rsvpMode !== 'none' && rsvpDeadline ? (
                  <p className="gs-hint">
                    <b>{humanize(rsvpDeadline)}</b>까지 참석을 받아요. 마감 후에도 이미 응답한 멤버는
                    바꾸거나 취소할 수 있어요.
                  </p>
                ) : (
                  <p className="gs-hint">마감 없이 시작 전까지 언제든 참석을 받아요.</p>
                )}
              </section>

              {/* 안내 메시지 */}
              <section className="gr-sec gs-sec">
                <Kicker>멤버에게 남길 말</Kicker>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="준비물, 오시는 길, 나눌 본문 등을 적어 주세요"
                  rows={3}
                  aria-label="멤버에게 남길 말"
                  className="gs-desc-input"
                />
              </section>
            </div>
          </div>

          {/* 푸터 — 만들기 직전에 멤버가 볼 한 줄을 큰 글씨로, 그 아래 검은 막대 */}
          {preview && (
            <div className="gm-preview">
              <p className="tabular-nums">{preview}</p>
              {location.trim() && <span>{location.trim()}</span>}
            </div>
          )}
          <div className="gs-foot">
            <button type="button" onClick={handleClose} disabled={submitting} className="gs-cancel">
              {t.cancel}
            </button>
            <button type="submit" disabled={!canSubmit} className="gr-cta gs-save">
              <span>{submitting ? t.submitting : '모임 만들기'}</span>
              <span className="gr-cta-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateGroupMeetingModal
