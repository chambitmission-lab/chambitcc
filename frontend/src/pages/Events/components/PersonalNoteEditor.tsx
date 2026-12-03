import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { PersonalEvent } from '../../../api/personalEvent'
import { useDeletePersonalEvent, useSavePersonalEvent } from '../../../hooks/usePersonalEvents'
import { KO_WEEKDAYS, calendarDateKey } from '../../../utils/date'
import { formatClock } from '../hooks/useMySchedule'

/**
 * 시각 고르기 — 브라우저 기본 시간 입력(회색 목록 상자) 대신 그 자리에 펼치는 칸.
 * 오전·오후 → 시 → 분 순서로 큰 칸을 누른다. 굴리는 바퀴가 아니라 한눈에 보이는 칸이라 어르신도 헛누르지 않는다.
 * 값은 'HH:MM'(24시간), 비어 있으면 '하루 중'
 */
const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
const pad = (n: number) => String(n).padStart(2, '0')

const parseDay = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const shiftDay = (key: string, n: number): string => {
  const d = parseDay(key)
  return calendarDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}
const dayLabel = (key: string): string => {
  const d = parseDay(key)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getDay() === 0 ? '주일' : `${KO_WEEKDAYS[d.getDay()]}요일`}`
}

const TimeChips = ({ value, onChange, onPicked }: { value: string; onChange: (v: string) => void; onPicked: () => void }) => {
  const [h24, minute] = value ? value.split(':').map(Number) : [null, null]
  // 시를 고르기 전에 오전·오후부터 누를 수 있게 따로 기억한다 (처음엔 오후 — 모임은 대개 저녁이다)
  const [pm, setPm] = useState(h24 != null ? h24 >= 12 : true)
  const hour12 = h24 == null ? null : h24 % 12 === 0 ? 12 : h24 % 12
  const compose = (isPm: boolean, h12: number, m: number) => `${pad((h12 % 12) + (isPm ? 12 : 0))}:${pad(m)}`

  // 펼친 칸이 화면 아래로 잘리면 보이는 데까지만 살짝 올린다(움직이는 스크롤 없이)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    boxRef.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  const pickHalf = (isPm: boolean) => {
    setPm(isPm)
    if (hour12 != null) onChange(compose(isPm, hour12, minute ?? 0))
  }
  return (
    <div ref={boxRef} className="wcal-time">
      <div className="wcal-time-half" role="group" aria-label="오전 오후">
        {[false, true].map((isPm) => (
          <button key={String(isPm)} type="button" aria-pressed={pm === isPm} onClick={() => pickHalf(isPm)}>
            {isPm ? '오후' : '오전'}
          </button>
        ))}
      </div>
      <p className="wcal-time-cap">시</p>
      <div className="wcal-time-grid" role="group" aria-label="시">
        {HOURS.map((h) => (
          <button key={h} type="button" aria-pressed={hour12 === h} onClick={() => onChange(compose(pm, h, minute ?? 0))}>
            {h}
          </button>
        ))}
      </div>
      <p className="wcal-time-cap">분</p>
      <div className="wcal-time-grid" role="group" aria-label="분">
        {MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            disabled={hour12 == null}
            aria-pressed={hour12 != null && minute === m}
            onClick={() => {
              if (hour12 == null) return
              onChange(compose(pm, hour12, m))
              onPicked()
            }}
          >
            {pad(m)}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * 일력 칸에서 바로 적는 내 일정 한 줄 — 달력에 펜으로 적듯 이름 한 줄 + 시각(선택).
 * 시트를 띄우지 않고 그 자리에 펼친다. 고칠 때는 지우기도 여기서(한 번 더 눌러 확인),
 * 다른 날로 옮기기도 여기서(전날·다음 날 화살표).
 */
interface PersonalNoteEditorProps {
  /** 적어 둘 날 'YYYY-MM-DD' */
  dateKey: string
  /** 고치는 중인 일정 — 없으면 새로 적기 */
  initial?: PersonalEvent
  onClose: () => void
}

const PersonalNoteEditor = ({ dateKey, initial, onClose }: PersonalNoteEditorProps) => {
  const titleId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [time, setTime] = useState(initial?.start_time ?? '')
  // 고칠 때만 날짜를 옮길 수 있다 — 새로 적을 땐 펼친 날이 곧 적을 날
  const [day, setDay] = useState(dateKey)
  const [confirming, setConfirming] = useState(false)
  const [picking, setPicking] = useState(false)
  const save = useSavePersonalEvent(onClose)
  const remove = useDeletePersonalEvent(onClose)
  const busy = save.isPending || remove.isPending

  // 새로 적을 땐 바로 쓸 수 있게 커서를 둔다. 휴대폰에서 고칠 땐 두지 않는다 —
  // 지우려고 들어온 사람에게 자판이 올라왔다 내려가며 화면이 두 번 밀린다(제목을 고치려면 제목을 누르면 된다)
  useEffect(() => {
    const touch = window.matchMedia('(pointer: coarse)').matches
    if (!initial || !touch) inputRef.current?.focus()
    // 처음 펼칠 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed || busy) return
    save.mutate({
      id: initial?.id,
      data: { title: trimmed, event_date: day, start_time: time || null },
      doneMessage: day !== dateKey ? `${dayLabel(day)}로 옮겼어요` : undefined,
    })
  }
  // Esc — 펼친 것부터 한 겹씩 접는다(시각 칸 → 지우기 확인 → 편집 칸)
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
    e.stopPropagation()
    if (picking) setPicking(false)
    else if (confirming) setConfirming(false)
    else if (!busy) onClose()
  }
  const handleDelete = () => {
    if (!initial || busy) return
    remove.mutate(initial.id)
  }

  return (
    <form className="wcal-note" onSubmit={submit} onKeyDown={handleKeyDown}>
      <label htmlFor={titleId} className="sr-only">일정 이름</label>
      <input
        id={titleId}
        ref={inputRef}
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={60}
        placeholder="예) 김집사님 심방"
        enterKeyHint="done"
        autoComplete="off"
        className="wpc-hand wcal-note-title"
      />
      <div className="wcal-note-row">
        <span>시각</span>
        <button
          type="button"
          aria-expanded={picking}
          onClick={() => {
            // 휴대폰: 제목 칸에 커서가 남아 있으면 자판이 시각 칸을 가린다 — 자판부터 내린다
            inputRef.current?.blur()
            setPicking((v) => !v)
          }}
          className={`wcal-time-btn ${time ? 'wpc-hand is-set' : ''}`}
        >
          {time ? (
            formatClock(time)
          ) : (
            <>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              시각 정하기
            </>
          )}
        </button>
        {time ? (
          <button type="button" onClick={() => { setTime(''); setPicking(false) }} className="wcal-note-clear">시각 지우기</button>
        ) : (
          <span className="wcal-note-hint">비워 두면 하루 중</span>
        )}
      </div>
      {picking && <TimeChips value={time} onChange={setTime} onPicked={() => setPicking(false)} />}
      {initial && (
        <div className="wcal-note-row">
          <span>날짜</span>
          <span className="wcal-note-day">
            <button type="button" onClick={() => setDay((k) => shiftDay(k, -1))} aria-label="하루 앞으로 옮기기">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <b className={day !== dateKey ? 'is-moved' : ''} aria-live="polite">{dayLabel(day)}</b>
            <button type="button" onClick={() => setDay((k) => shiftDay(k, 1))} aria-label="하루 뒤로 옮기기">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
          </span>
          {day !== dateKey && (
            <button type="button" onClick={() => setDay(dateKey)} className="wcal-note-clear">원래 날로</button>
          )}
        </div>
      )}
      {/* 지우기 확인은 같은 줄을 통째로 바꿔서 — 버튼 글자만 길어지면 좁은 화면에서 옆 버튼이 밀린다 */}
      {confirming ? (
        <div className="wcal-note-actions">
          <span className="wcal-note-ask">지울까요?</span>
          <button type="button" onClick={() => setConfirming(false)} className="wcal-note-cancel">아니요</button>
          <button type="button" onClick={handleDelete} disabled={busy} className="wcal-note-delgo">지우기</button>
        </div>
      ) : (
        <div className="wcal-note-actions">
          {initial && (
            <button type="button" onClick={() => setConfirming(true)} disabled={busy} className="wcal-note-del">지우기</button>
          )}
          <button type="button" onClick={onClose} className="wcal-note-cancel">취소</button>
          <button type="submit" disabled={!title.trim() || busy} className="wcal-note-save">
            {save.isPending ? (initial ? '고치는 중…' : '적는 중…') : initial ? '고치기' : '적어 두기'}
          </button>
        </div>
      )}
    </form>
  )
}

export default PersonalNoteEditor
