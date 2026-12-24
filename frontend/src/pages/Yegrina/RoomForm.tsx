// 방 이름과 보이는 모습 적기 — 글쓰기 창의 '새 방 만들기'와 글모음의 '방 정리'가 함께 쓴다
import { useState } from 'react'
import type { YegrinaRoomLayout } from '../../types/yegrina'
import { ROOM_NAME_MAX } from './yegrinaRooms'
import './roomForm.css'

const LAYOUTS = [
  { key: 'text', name: '글이 먼저', hint: '제목과 글, 곁에 작은 사진', art: <path d="M4 7h26M4 14h26M4 21h18M38 5h14v18H38z" /> },
  { key: 'photo', name: '사진이 먼저', hint: '큰 사진, 그 곁에 글', art: <path d="M4 4h28v20H4zM4 19l8-7 7 6 5-4 8 6M38 8h14M38 14h14M38 20h9" /> },
] as const

interface RoomFormProps {
  name?: string
  layout?: YegrinaRoomLayout
  submitLabel: string
  busy: boolean
  onSubmit: (room: { name: string; layout: YegrinaRoomLayout }) => void
  onCancel: () => void
}

const RoomForm = ({ name: before = '', layout: chosen = 'text', submitLabel, busy, onSubmit, onCancel }: RoomFormProps) => {
  const [name, setName] = useState(before)
  const [layout, setLayout] = useState<YegrinaRoomLayout>(chosen)
  return (
    <form
      className="ygr-room-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim() && !busy) onSubmit({ name: name.trim(), layout })
      }}
    >
      <input autoFocus value={name} maxLength={ROOM_NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="방 이름 (예: 손주 이야기)" aria-label="방 이름" />
      {/* 말씀 묵상방은 짧은 글에 맞춘 제 모습이 따로 있다 */}
      {chosen !== 'short' && (
        <div role="group" aria-label="보이는 모습">
          {LAYOUTS.map((l) => (
            <button key={l.key} type="button" aria-pressed={layout === l.key} onClick={() => setLayout(l.key)}>
              <svg viewBox="0 0 56 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{l.art}</svg>
              <b>{l.name}</b>
              <small>{l.hint}</small>
            </button>
          ))}
        </div>
      )}
      <p>
        <button type="submit" disabled={!name.trim() || busy}>{submitLabel}</button>
        <button type="button" onClick={onCancel}>취소</button>
      </p>
    </form>
  )
}

export default RoomForm
