import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { PersonalEvent } from '../../../api/personalEvent'
import { useDeletePersonalEvent, useSavePersonalEvent } from '../../../hooks/usePersonalEvents'

/**
 * 일력 칸에서 바로 적는 내 일정 한 줄 — 달력에 펜으로 적듯 이름 한 줄 + 시각(선택).
 * 시트를 띄우지 않고 그 자리에 펼친다. 고칠 때는 지우기도 여기서(한 번 더 눌러 확인).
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
  const [confirming, setConfirming] = useState(false)
  const save = useSavePersonalEvent(onClose)
  const remove = useDeletePersonalEvent(onClose)
  const busy = save.isPending || remove.isPending

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed || busy) return
    save.mutate({ id: initial?.id, data: { title: trimmed, event_date: dateKey, start_time: time || null } })
  }
  const handleDelete = () => {
    if (!initial || busy) return
    if (!confirming) setConfirming(true)
    else remove.mutate(initial.id)
  }

  return (
    <form className="wcal-note" onSubmit={submit}>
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
        <label className="wcal-note-time">
          시각
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        {time ? (
          <button type="button" onClick={() => setTime('')} className="wcal-note-clear">시각 지우기</button>
        ) : (
          <span className="wcal-note-hint">비워 두면 하루 중</span>
        )}
      </div>
      <div className="wcal-note-actions">
        {initial && (
          <button type="button" onClick={handleDelete} disabled={busy} className="wcal-note-del">
            {confirming ? '정말 지울까요?' : '지우기'}
          </button>
        )}
        <button type="button" onClick={onClose} className="wcal-note-cancel">취소</button>
        <button type="submit" disabled={!title.trim() || busy} className="wcal-note-save">
          {initial ? '고치기' : '적어 두기'}
        </button>
      </div>
    </form>
  )
}

export default PersonalNoteEditor
