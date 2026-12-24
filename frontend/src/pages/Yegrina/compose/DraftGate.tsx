// 쓰다 만 글이 있을 때 먼저 묻는 화면
import { useState } from 'react'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { confirmDialog } from '../../../utils/confirmDialog'
import { draftText, type Draft } from './draft'

const timeOf = (at: number) =>
  new Date(at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })

interface DraftGateProps {
  draft: Draft
  editing: boolean
  /** 남겨 둔 뒤에 글이 다른 곳에서 바뀌었다 */
  changed: boolean
  onResume: () => Promise<void>
  onFresh: () => void
  onClose: () => void
}

const DraftGate = ({ draft, editing, changed, onResume, onFresh, onClose }: DraftGateProps) => {
  const [busy, setBusy] = useState(false)
  useModalBackButton(onClose)
  const text = draftText(draft)
  const note = [draft.savedAt && timeOf(draft.savedAt) + '에 저장', draft.photos?.length && '사진 ' + draft.photos.length + '장'].filter(Boolean).join(', ')
  const fresh = async () => {
    const ok = await confirmDialog({
      title: editing ? '원래 글 열기' : '새로 쓰기',
      message: editing ? '고치시던 내용을 지우고 원래 글을 열까요?' : '쓰시던 글을 지우고 새로 쓸까요?',
      confirmText: editing ? '원래 글 열기' : '새로 쓰기',
    })
    if (ok) onFresh()
  }
  return (
    <div className="yw yw-gate" role="dialog" aria-modal="true" aria-label={editing ? '고치시던 글' : '쓰시던 글'}>
      <section>
        <h2>{editing ? '고치시던 글이 있어요' : '쓰시던 글이 있어요'}</h2>
        <div className="yw-left">
          {note && <small>{note}</small>}
          <b>{draft.title.trim() || '제목 없는 글'}</b>
          {text && <p>{text}</p>}
        </div>
        {changed && <p className="yw-changed">그 뒤에 이 글이 다른 곳에서 바뀌었어요. 이어서 고쳐 저장하면 그 내용은 사라져요.</p>}
        <button
          type="button" className="yw-submit" disabled={busy} autoFocus
          onClick={() => {
            setBusy(true)
            void onResume()
          }}
        >
          {busy ? '여는 중' : editing ? '이어서 고치기' : '이어서 쓰기'}
        </button>
        <button type="button" className="yw-fresh" disabled={busy} onClick={() => void fresh()}>{editing ? '원래 글 열기' : '새로 쓰기'}</button>
        <button type="button" className="yw-later" disabled={busy} onClick={onClose}>닫기</button>
      </section>
    </div>
  )
}

export default DraftGate
