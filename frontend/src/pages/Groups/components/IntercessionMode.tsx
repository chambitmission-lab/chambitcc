// 오늘의 중보 — 기도제목을 스토리처럼 한 장씩 넘기며 기도하는 가이드 모드
// "기도했어요"(개별 반응)와 "체크인"(오늘의 기도)이 여기서 하나의 행위로 합쳐진다:
// 카드마다 기도하고 넘기면, 마지막 장에서 오늘 체크인이 자동으로 기록된다.
// 데이터는 기도 탭과 같은 무한쿼리 캐시를 공유 — 별도 API 없음(백엔드 무변경).
// 2026-12-15 한 문장 무대 개편: 흰 카드 상자를 걷고 남색 바탕 위에 기도제목을 큰 글씨로(길이별 3단계).
import { useEffect, useRef, useState } from 'react'
import { usePrayersInfinite } from '../../../hooks/usePrayersQuery'
import { useGroupDigest, useGroupCheckin } from '../../../hooks/useGroups'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { CheckIcon, PrayIcon } from '../GroupIcons'
import type { Prayer } from '../../../types/prayer'
import { toastFeedback } from '../../../utils/toast'
import { prayerToastFeedback } from '../../../components/prayer/prayerFeedback'

const MAX_CARDS = 10

interface IntercessionModeProps {
  groupId: number
  groupName: string
  onClose: () => void
}

const IntercessionMode = ({ groupId, groupName, onClose }: IntercessionModeProps) => {
  const prayerHook = usePrayersInfinite('latest', groupId, 'all', undefined, prayerToastFeedback)
  const { data: digestData } = useGroupDigest(groupId)
  const checkin = useGroupCheckin(toastFeedback({ error: '체크인에 실패했습니다' }))
  const digest = digestData?.data

  // 세션 시작 시점의 카드 구성을 고정한다 — 기도 반응으로 목록이 재정렬돼도
  // 진행 중인 장 순서가 흔들리지 않게 id만 얼려두고, 상태(is_prayed)는 라이브로 읽는다
  const [cardIds, setCardIds] = useState<number[] | null>(null)
  useEffect(() => {
    if (cardIds !== null || prayerHook.loading) return
    const ids = prayerHook.prayers
      .filter((p) => !p.is_answered)
      .slice(0, MAX_CARDS)
      .map((p) => p.id)
    setCardIds(ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prayerHook.loading, cardIds])

  const cards: Prayer[] = (cardIds ?? []).flatMap((id) => {
    const p = prayerHook.prayers.find((x) => x.id === id)
    return p ? [p as Prayer] : []
  })

  const [step, setStep] = useState(0)
  const done = cardIds !== null && step >= cards.length

  // 마지막 장을 넘기는 순간 오늘 체크인을 자동 기록 (이미 했으면 멱등하게 생략)
  const checkedRef = useRef(false)
  const advance = (pray: boolean) => {
    const current = cards[step]
    if (pray && current && !current.is_prayed) {
      void prayerHook.handlePrayerToggle(current.id).catch(() => {})
    }
    const next = step + 1
    if (next >= cards.length && !checkedRef.current) {
      checkedRef.current = true
      if (!digest?.my_checked_in) checkin.mutate(groupId)
    }
    setStep(next)
  }

  useModalBackButton(onClose)

  const current = cards[step]

  // 글 길이에 따라 큰 글씨 단계 — 짧을수록 더 크게(한 문장 무대)
  const sizeClass = (text: string) => (text.length <= 28 ? 'is-xl' : text.length <= 70 ? 'is-lg' : 'is-md')
  const headText = current ? current.title?.trim() || current.content : ''
  const bodyText = current && current.title?.trim() ? current.content : ''

  return (
    <div className="gd-im" role="dialog" aria-modal="true" aria-label="오늘의 중보">
      {/* ── 상단: 진행 세그먼트 + 방 이름 + 닫기 ── */}
      <div className="shrink-0 px-5 sm:px-8" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}>
        {cards.length > 0 && !done && (
          <div className="flex gap-1 mb-3">
            {cards.map((c, i) => (
              <div key={c.id} className="gd-im-seg flex-1">
                <span style={{ width: i < step ? '100%' : i === step ? '50%' : '0%' }} />
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="im-top truncate">
            오늘의 중보 <span aria-hidden="true">·</span> {groupName}
          </p>
          <button type="button" onClick={onClose} className="im-close" aria-label="닫기">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* ── 본문 ── */}
      {cardIds === null ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="im-note">기도제목을 모으는 중…</p>
        </div>
      ) : cards.length === 0 ? (
        // 진입 CTA에서 걸러지지만, 직접 열렸을 때의 안전망
        <div className="im-stage is-center">
          <h2 className="im-head is-xl">
            <span className="im-line">아직 품을</span>
            <span className="im-line" style={{ animationDelay: '90ms' }}>
              기도제목이 없어요
            </span>
          </h2>
          <p className="im-body">첫 기도제목이 올라오면 여기서 한 장씩 넘기며 함께 기도할 수 있어요</p>
          <div className="im-actions">
            <button type="button" onClick={onClose} className="im-cta">
              <span>돌아가기</span>
              <span className="im-cta-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      ) : done ? (
        /* ── 완료 화면 — 큰 문장으로 마무리 ── */
        <div key="done" className="im-stage is-center">
          <p className="im-kicker">오늘의 기도 완료</p>
          <h2 className="im-head is-xl">
            <span className="im-line">
              <em className="tabular-nums">{cards.length}개</em>의 기도를
            </span>
            <span className="im-line" style={{ animationDelay: '90ms' }}>
              품고 기도했어요
            </span>
          </h2>
          {digest && (
            <p className="im-body">
              오늘{' '}
              <b className="tabular-nums">
                {Math.max(digest.checkins_today, digest.my_checked_in ? 1 : 0, 1)}명
              </b>
              이 우리 방을 위해 기도했어요
            </p>
          )}
          <div className="im-actions">
            <button type="button" onClick={onClose} className="im-cta is-done">
              <span>마치기</span>
              <span className="im-cta-arrow" aria-hidden="true">
                <CheckIcon size={20} />
              </span>
            </button>
          </div>
        </div>
      ) : current ? (
        /* ── 기도제목 한 장 — 상자 없이 글이 주인공 ── */
        <div key={current.id} className="im-stage">
          <div className="im-scroll">
            <p className="im-kicker">
              <span className="im-who">
                {current.avatar_url ? (
                  <img src={current.avatar_url} alt="" />
                ) : (
                  <i aria-hidden="true">{(current.display_name || '?').charAt(0)}</i>
                )}
                {current.display_name === '익명' ? '익명의 기도' : `${current.display_name}님의 기도`}
              </span>
              <span className="im-ago">{current.time_ago}</span>
            </p>
            <h2 className={`im-head ${sizeClass(headText)}`}>
              <span className="im-line">{headText}</span>
            </h2>
            {bodyText && <p className="im-body">{bodyText}</p>}
          </div>

          <p className="im-count">
            {current.prayer_count > 0 ? (
              <>
                <b className="tabular-nums">{current.prayer_count}</b>명이 함께 기도했어요
                {current.is_prayed && <span className="im-mine"> · 나도 함께했어요</span>}
              </>
            ) : (
              '첫 번째로 함께 기도해 주세요'
            )}
          </p>

          {/* 하단 액션 */}
          <div className="im-actions" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
            <button type="button" onClick={() => advance(true)} className="im-cta">
              <span className="inline-flex items-center gap-2.5">
                <PrayIcon size={22} />
                {current.is_prayed ? '다시 기도했어요' : '기도했어요'}
              </span>
              <span className="im-cta-arrow" aria-hidden="true">→</span>
            </button>
            <div className="im-nav">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
              >
                ← 이전
              </button>
              <span className="tabular-nums">
                <b>{step + 1}</b> / {cards.length}
              </span>
              <button type="button" onClick={() => advance(false)}>
                건너뛰기 →
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default IntercessionMode
