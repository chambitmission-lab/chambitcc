// 방 정리 — 차례·이름·숨기기·새 방. 원로목사님과 관리자만 본다
import { useState } from 'react'
import { useYegrinaRoomSender } from '../../hooks/useYegrinaRooms'
import type { YegrinaRoom } from '../../types/yegrina'
import { confirmDialog } from '../../utils/confirmDialog'
import { showToast } from '../../utils/toast'
import RoomForm from './RoomForm'
import { HOMETOWN, movedOrder } from './yegrinaRooms'

interface YegrinaRoomDeskProps {
  rooms: YegrinaRoom[]
  /** 미리보기 — 서버로 보내지 않는다 */
  demo: boolean
  onClose: () => void
}

const stateOf = (room: YegrinaRoom) => {
  if (room.is_hidden) return room.count > 0 ? `숨김, 글 ${room.count.toLocaleString()}편` : '숨김'
  return room.count > 0 ? `글 ${room.count.toLocaleString()}편` : '아직 글이 없어 성도님께는 안 보여요'
}

const YegrinaRoomDesk = ({ rooms, demo, onClose }: YegrinaRoomDeskProps) => {
  const { send, busy } = useYegrinaRoomSender(demo)
  /** 고치는 방의 slug, 'new' 면 새 방 */
  const [editing, setEditing] = useState<string | null>(null)
  // '나의 살던 곳'은 가족소개에 있다
  const listed = rooms.filter((r) => r.slug !== HOMETOWN)
  const move = (room: YegrinaRoom, step: -1 | 1) => void send({ type: 'order', slugs: movedOrder(listed, room.slug, step) })

  const hide = async (room: YegrinaRoom) => {
    if (!room.is_hidden && room.count > 0) {
      const ok = await confirmDialog({
        title: '방 숨기기',
        message: `'${room.name}' 방을 숨길까요?`,
        description: '이 방의 글도 성도님께 보이지 않아요. 언제든 다시 보이게 할 수 있어요.',
        confirmText: '숨기기',
      })
      if (!ok) return
    }
    if (await send({ type: 'update', slug: room.slug, patch: { is_hidden: !room.is_hidden } })) {
      showToast(room.is_hidden ? '다시 보여요' : '숨겼어요', 'success')
    }
  }
  const remove = async (room: YegrinaRoom) => {
    const ok = await confirmDialog({ title: '방 지우기', message: `글이 없는 '${room.name}' 방을 지울까요?`, confirmText: '지우기' })
    if (ok && (await send({ type: 'delete', slug: room.slug }))) showToast('지웠어요', 'success')
  }

  return (
    <section className="ygr-desk" aria-label="방 정리">
      <header>
        <h2>방 정리</h2>
        <button type="button" className="ygr-primary" onClick={onClose}>다 했어요</button>
      </header>
      <ul>
        {listed.map((room, i) => (
          <li key={room.slug} className={room.is_hidden ? 'is-hidden' : undefined}>
            {editing === room.slug ? (
              <RoomForm
                name={room.name}
                layout={room.layout}
                submitLabel="저장하기"
                busy={busy}
                onCancel={() => setEditing(null)}
                onSubmit={async ({ name, layout }) => {
                  const patch = { name, ...(layout !== room.layout && { layout }) }
                  if (await send({ type: 'update', slug: room.slug, patch })) setEditing(null)
                }}
              />
            ) : (
              <>
                <div><h3>{room.name}</h3><p>{stateOf(room)}</p></div>
                <div className="ygr-tools">
                  <button type="button" disabled={i === 0} onClick={() => move(room, -1)} aria-label={`${room.name} 앞으로`}>앞으로</button>
                  <button type="button" disabled={i === listed.length - 1} onClick={() => move(room, 1)} aria-label={`${room.name} 뒤로`}>뒤로</button>
                  <button type="button" onClick={() => setEditing(room.slug)} aria-label={`${room.name} 고치기`}>고치기</button>
                  <button type="button" disabled={busy} onClick={() => void hide(room)} aria-label={`${room.name} ${room.is_hidden ? '다시 보이기' : '숨기기'}`}>{room.is_hidden ? '다시 보이기' : '숨기기'}</button>
                  {room.can_delete && <button type="button" disabled={busy} onClick={() => void remove(room)} aria-label={`${room.name} 지우기`}>지우기</button>}
                </div>
              </>
            )}
          </li>
        ))}
        <li>
          {editing === 'new' ? (
            <RoomForm
              submitLabel="방 만들기"
              busy={busy}
              onCancel={() => setEditing(null)}
              onSubmit={async (room) => {
                if (await send({ type: 'create', ...room })) setEditing(null)
              }}
            />
          ) : (
            <button type="button" className="ygr-more" onClick={() => setEditing('new')}>+ 새 방 만들기</button>
          )}
        </li>
      </ul>
    </section>
  )
}

export default YegrinaRoomDesk
