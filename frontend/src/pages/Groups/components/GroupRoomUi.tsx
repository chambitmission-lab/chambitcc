// 기도방(/groups/:id) 공용 조각 — "한 문장 무대" 문법(2026-12-15 개편, 시안 dev/group-room〔시안 화면은 2026-12-18 정리 — git 기록〕).
// 탭 첫머리 = 큰 문장(숫자·이름만 파랑) · 섹션 = 작은 머리말 + 큰 글자 하나 · 말씀만 명조 · 상자 대신 가는 선.
// 스타일은 ../groupRoom.css(gr- 접두사).
import { useState, type ReactNode } from 'react'
import { CheckIcon } from '../GroupIcons'
import type { Prayer } from '../../../types/prayer'

/** 사진이 있으면 사진, 없으면 첫 글자 */
export const RoomAvatar = ({
  name,
  url,
  size = 36,
  className = '',
}: {
  name: string
  url?: string | null
  size?: number
  className?: string
}) =>
  url ? (
    <img src={url} alt="" className={`gr-avatar ${className}`} style={{ width: size, height: size }} />
  ) : (
    <span
      className={`gr-avatar ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {(name || '?').charAt(0)}
    </span>
  )

/** 탭 첫머리 큰 문장 — 줄마다 아래서 올라온다 */
export const Stage = ({ kicker, lines, children }: { kicker: ReactNode; lines: ReactNode[]; children?: ReactNode }) => (
  <section className="gr-stage">
    <p className="gr-date">{kicker}</p>
    <h2 className="gr-head">
      {lines.map((l, i) => (
        <span key={i} className="gr-line" style={{ animationDelay: `${i * 90}ms` }}>
          {l}
        </span>
      ))}
    </h2>
    {children}
  </section>
)

export const Kicker = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="gr-kicker">
    <span>{children}</span>
    {right}
  </div>
)

/** 검은 막대 CTA — 오른쪽 파란 사각 화살표. done이면 파랑으로 뒤집힌다 */
export const BarCta = ({
  label,
  done,
  disabled,
  onClick,
}: {
  label: ReactNode
  done?: boolean
  disabled?: boolean
  onClick?: () => void
}) => (
  <button type="button" className={`gr-cta ${done ? 'is-done' : ''}`} onClick={onClick} disabled={disabled}>
    <span className="gr-cta-label min-w-0 truncate">{label}</span>
    <span className="gr-cta-arrow" aria-hidden="true">
      {done ? <CheckIcon size={20} /> : '→'}
    </span>
  </button>
)

/** 함께 기도 — 색이 아니라 모양(빈 원 → 체크 원)으로 상태를 말한다 */
export const PrayToggle = ({ on, busy, onToggle }: { on: boolean; busy?: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation()
      onToggle()
    }}
    disabled={busy}
    className={`gr-pray ${on ? 'is-on' : ''}`}
    aria-pressed={on}
  >
    <span className="gr-pray-dot">{on && <CheckIcon size={13} />}</span>
    <span>{on ? '기도했어요' : '함께 기도'}</span>
  </button>
)

/**
 * 기도제목 한 줄 — 왼쪽 큰 숫자 = 함께 기도한 사람 수(순서 번호 아님).
 * 줄을 누르면 상세, 댓글은 상세의 댓글 칸으로. 내 기도엔 '함께 기도' 대신 응답 기록/수정/취소.
 */
export const GroupPrayerRow = ({
  prayer,
  onToggle,
  onOpen,
  onAnswer,
  onEditAnswer,
  onCancelAnswer,
  showBody = true,
}: {
  prayer: Prayer
  onToggle: (id: number) => void | Promise<void>
  onOpen: (id: number, replies?: boolean) => void
  onAnswer?: (id: number) => void
  onEditAnswer?: (id: number) => void
  onCancelAnswer?: (id: number) => void
  showBody?: boolean
}) => {
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try {
      await onToggle(prayer.id)
    } finally {
      setBusy(false)
    }
  }
  const title = prayer.title?.trim() || prayer.content
  const body = prayer.title?.trim() ? prayer.content : ''
  const owner = !!prayer.is_owner

  return (
    <li
      className={`gr-prow ${prayer.is_answered ? 'is-answered' : ''} ${prayer.pending ? 'is-pending' : ''}`}
      onClick={() => onOpen(prayer.id)}
      aria-busy={prayer.pending || undefined}
    >
      <span className="gr-count">
        <b key={prayer.prayer_count} className="tabular-nums">
          {prayer.prayer_count}
        </b>
        {owner ? '명이 나를 위해' : '명 기도'}
      </span>
      <div className="flex-1 min-w-0">
        {prayer.is_answered && (
          <span className="gr-answered-tag">응답됐어요</span>
        )}
        <p className="gr-ptitle">{title}</p>
        {showBody && body && <p className="gr-pbody">{body}</p>}
        {showBody && prayer.is_answered && prayer.testimony && (
          <blockquote className="gr-serif gr-testimony">“{prayer.testimony}”</blockquote>
        )}
        <div className="gr-pmeta">
          <span className="gr-pwho">
            <RoomAvatar name={prayer.display_name} url={prayer.avatar_url} size={24} />
            <span className="truncate">
              {prayer.display_name} · {prayer.time_ago}
            </span>
          </span>
          <span className="gr-pacts">
            <button
              type="button"
              className="gr-reply"
              onClick={(e) => {
                e.stopPropagation()
                onOpen(prayer.id, true)
              }}
            >
              댓글{prayer.reply_count > 0 ? ` ${prayer.reply_count}` : ''}
            </button>
            {owner ? (
              prayer.is_answered ? (
                <>
                  {onEditAnswer && (
                    <button
                      type="button"
                      className="gr-reply"
                      onClick={(e) => {
                        e.stopPropagation()
                        onEditAnswer(prayer.id)
                      }}
                    >
                      간증 수정
                    </button>
                  )}
                  {onCancelAnswer && (
                    <button
                      type="button"
                      className="gr-reply"
                      onClick={(e) => {
                        e.stopPropagation()
                        onCancelAnswer(prayer.id)
                      }}
                    >
                      응답 취소
                    </button>
                  )}
                </>
              ) : (
                onAnswer && (
                  <button
                    type="button"
                    className="gr-pray"
                    onClick={(e) => {
                      e.stopPropagation()
                      onAnswer(prayer.id)
                    }}
                  >
                    응답 기록하기
                  </button>
                )
              )
            ) : (
              <PrayToggle on={prayer.is_prayed} busy={busy} onToggle={() => void toggle()} />
            )}
          </span>
        </div>
      </div>
    </li>
  )
}
