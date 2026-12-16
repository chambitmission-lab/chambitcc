// 기도방 초대 쪽지 보내기 시트 (M2) — "초대 링크 보내기"를 누르면 열린다.
// 받는 사람·한 줄·고를 답 세 개·볼펜 색을 적으면 위 미리보기 쪽지가 바로 바뀌고,
// '카카오톡으로 쪽지 보내기'를 누르면 서버가 같은 쪽지를 그림으로 그려(PIL) 카톡 피드 카드로 나간다.
// 그림 주소가 있어야 해서 누른 뒤에 만든다 — 모바일은 만들어지자마자 이어서 보내고,
// PC 는 카톡 창이 팝업이라 버튼이 '준비됐어요 · 카카오톡 열기'로 바뀐 뒤 한 번 더 누른다 (KakaoPostcardSheet 와 같다).
import { useEffect, useState } from 'react'
import KakaoIcon from '../../../../components/icons/KakaoIcon'
import { useModalBackButton } from '../../../../hooks/useModalBackButton'
import { createInviteNote, type InviteNoteCard, type InvitePen } from '../../../../api/group'
import type { PrayerGroup } from '../../../../types/prayer'
import { canKakaoShare, isMobile, kakaoShareFeed, loadKakaoShare } from '../../../../utils/kakaoShare'
import { copyToClipboard } from '../../../../utils/clipboard'
import { sessionStore } from '../../../../utils/tokenStore'
import { showToast } from '../../../../utils/toast'
import { shareGroupInvite } from '../../utils/shareInvite'
import InviteNotePaper from './InviteNotePaper'
import {
  CHOICE_SETS,
  LINE_MAX,
  LINE_SUGGESTIONS,
  RECIPIENT_MAX,
  defaultLine,
  footerRest,
} from './inviteNoteText'

interface InviteNoteSheetProps {
  group: Pick<PrayerGroup, 'id' | 'name' | 'invite_code' | 'member_count' | 'prayer_time'>
  onClose: () => void
}

const SENDER_MAX = 12

const InviteNoteSheet = ({ group, onClose }: InviteNoteSheetProps) => {
  useModalBackButton(onClose)
  const [recipient, setRecipient] = useState('')
  const [line, setLine] = useState('')
  const [setIdx, setSetIdx] = useState(0)
  const [pen, setPen] = useState<InvitePen>('blue')
  // 서버도 비면 같은 순서(이름 → 아이디)로 채운다 — 미리보기와 카드가 같게
  const [sender] = useState(() => (sessionStore.get('fullName')?.trim() || sessionStore.get('username')?.trim() || '').slice(0, SENDER_MAX))
  const [busy, setBusy] = useState(false)
  // 만들어 둔 카드 — 적은 내용이 바뀌면 버린다 (다시 그려야 하므로)
  const [card, setCard] = useState<InviteNoteCard | null>(null)
  const kakao = canKakaoShare()

  const choices = CHOICE_SETS[setIdx]
  const shownLine = line.trim() || defaultLine(group.prayer_time)
  const fallbackShare = () => void shareGroupInvite(group)

  useEffect(() => {
    if (kakao) loadKakaoShare().catch(() => {})
  }, [kakao])
  useEffect(() => setCard(null), [recipient, line, setIdx, pen])

  const send = async (c: InviteNoteCard) => {
    const ok = await kakaoShareFeed({
      title: c.title,
      description: c.description,
      imageUrl: c.image_url,
      imageWidth: c.image_width,
      imageHeight: c.image_height,
      link: c.url,
      buttons: c.buttons.map((b) => ({ title: b.title, link: b.url })),
    })
    if (ok) onClose()
    else showToast('카카오톡을 열지 못했어요. 링크 복사로 보내 주세요', 'error')
  }

  const make = async (): Promise<InviteNoteCard | null> => {
    if (card) return card
    setBusy(true)
    try {
      const res = await createInviteNote(group.id, {
        recipient: recipient.trim(),
        line: line.trim(),
        choices,
        sender,
        pen,
      })
      setCard(res.data)
      return res.data
    } catch {
      showToast('쪽지를 만들지 못했어요. 잠시 뒤 다시 해 주세요', 'error')
      return null
    } finally {
      setBusy(false)
    }
  }

  const handleKakao = async () => {
    if (busy) return
    // 이미 만들어 둔 카드면 누른 그 자리에서 바로 (PC 팝업이 막히지 않게 await 없이)
    if (card) {
      void send(card)
      return
    }
    const c = await make()
    if (c && isMobile()) await send(c)
  }

  const handleCopy = async () => {
    if (busy) return
    const c = await make()
    if (!c) return
    const ok = await copyToClipboard(c.url)
    showToast(ok ? '쪽지 링크를 복사했어요. 붙여 넣으면 같은 쪽지가 떠요' : '복사에 실패했어요', ok ? 'success' : 'error')
  }

  return (
    <div className="inote-overlay" onClick={onClose}>
      <div className="inote-sheet" role="dialog" aria-modal="true" aria-label="초대 쪽지 보내기" onClick={(e) => e.stopPropagation()}>
        <div className="inote-sheet__handle" aria-hidden="true" />
        <div className="inote-sheet__head">
          <h2>쪽지 접어 보내기</h2>
          <button type="button" className="inote-sheet__close" aria-label="닫기" onClick={onClose}>
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <div className="inote-sheet__body">
          <div className="inote-sheet__preview">
            <InviteNotePaper
              recipient={recipient}
              line={shownLine}
              choices={choices}
              sender={sender}
              footerName={group.name}
              footerRest={footerRest(group.member_count, group.prayer_time)}
              pen={pen}
              width={224}
            />
          </div>

          <label className="inote-field">
            <span className="inote-field__label">받는 사람</span>
            <input
              type="text"
              value={recipient}
              maxLength={RECIPIENT_MAX}
              placeholder="이름만 (비우면 '너에게')"
              onChange={(e) => setRecipient(e.target.value)}
              enterKeyHint="next"
            />
          </label>

          <label className="inote-field">
            <span className="inote-field__label">
              한 줄
              <em>
                {line.length}/{LINE_MAX}
              </em>
            </span>
            <input
              type="text"
              value={line}
              maxLength={LINE_MAX}
              placeholder={defaultLine(group.prayer_time)}
              onChange={(e) => setLine(e.target.value)}
              enterKeyHint="done"
            />
          </label>
          <div className="inote-chips">
            {LINE_SUGGESTIONS.map((s) => (
              <button key={s} type="button" className={line === s ? 'is-on' : undefined} onClick={() => setLine(s)}>
                {s}
              </button>
            ))}
          </div>

          <div className="inote-field">
            <span className="inote-field__label">
              고를 답 세 개
              <button type="button" className="inote-swap" onClick={() => setSetIdx((i) => (i + 1) % CHOICE_SETS.length)}>
                다른 답으로 바꾸기
              </button>
            </span>
            <p className="inote-choices">
              {choices.map((c) => (
                <span key={c}>□ {c}</span>
              ))}
            </p>
            <p className="inote-field__hint">뭘 골라도 들어와요. 카톡 버튼은 두 번째·세 번째 답이에요</p>
          </div>

          <div className="inote-field">
            <span className="inote-field__label">볼펜 색</span>
            <div className="inote-pens" role="radiogroup" aria-label="볼펜 색">
              {(['blue', 'black'] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={pen === p} className={`inote-pen inote-pen--${p}`} onClick={() => setPen(p)}>
                  <i aria-hidden="true" />
                  {p === 'blue' ? '파랑' : '검정'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="inote-sheet__foot">
          {kakao ? (
            <button type="button" className="inote-kakao" onClick={() => void handleKakao()} disabled={busy}>
              <KakaoIcon size={20} />
              {busy ? '쪽지 접는 중…' : card && !isMobile() ? '준비됐어요 · 카카오톡 열기' : '카카오톡으로 쪽지 보내기'}
            </button>
          ) : (
            <button type="button" className="inote-kakao" onClick={fallbackShare}>
              초대 링크 보내기
            </button>
          )}
          <div className="inote-sheet__row">
            <button type="button" onClick={() => void handleCopy()} disabled={busy}>
              링크 복사
            </button>
            <button type="button" onClick={fallbackShare}>
              다른 앱으로
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default InviteNoteSheet
