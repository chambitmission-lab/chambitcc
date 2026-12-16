// 그룹 "우리" 탭 — 멤버 목록·초대(QR 포함)·가입 신청 처리·리더 케어 신호
// 2026-12-15 한 문장 무대 개편: 첫머리 "N명이 서로를 위해 기도하고 있어요", 멤버 목록 = 중보 릴레이 순서
// 관리자 액션(이양·내보내기)은 행마다 상시 노출하지 않고, 멤버를 탭하면 뜨는 시트로.
// 나가기는 설정 시트로 이전됐다.
import { Suspense, lazy, useMemo, useState } from 'react'
import { renderSVG } from 'uqr'
import {
  useGroupMembers,
  useKickMember,
  useTransferAdmin,
  useAddGroupMembers,
  useJoinRequests,
  useDecideJoinRequest,
  useGroupCare,
} from '../../../hooks/useGroups'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import MemberSearchInput from '../../../components/common/MemberSearchInput'
import { showToast, toastFeedback } from '../../../utils/toast'
import { groupInviteUrl } from '../../../utils/inviteLink'
import { getCurrentUser } from '../../../utils/auth'
import type { CapsuleRecipient } from '../../../types/timeCapsule'
import type { PrayerGroup, GroupMember } from '../../../types/prayer'
import { confirmDialog } from '../../../utils/confirmDialog'
import { BarCta, Kicker, RoomAvatar, Stage } from './GroupRoomUi'
import { relayIndex, relayOrder } from '../utils/relay'

// 초대 쪽지 시트 — 누를 때만 받는다 (손글씨 글꼴·종이 그림도 같이)
const InviteNoteSheet = lazy(() => import('./inviteNote/InviteNoteSheet'))

interface GroupMembersTabProps {
  group: PrayerGroup
}

const MemberAvatar = ({ member }: { member: GroupMember }) =>
  member.avatar_url ? (
    <img
      src={member.avatar_url}
      alt=""
      className="shrink-0 w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-white/[0.1]"
    />
  ) : (
    <div className="shrink-0 w-10 h-10 rounded-full bg-[var(--brand-soft-strong)] flex items-center justify-center text-[14px] font-bold text-brand">
      {(member.display_name || '?').charAt(0)}
    </div>
  )

const GroupMembersTab = ({ group }: GroupMembersTabProps) => {
  const groupId = group.id
  const { data: membersData, isLoading, isError } = useGroupMembers(groupId, group.is_member)
  const members = membersData?.data.items ?? []

  const kick = useKickMember(toastFeedback({ success: '멤버를 내보냈어요', error: '멤버 내보내기에 실패했습니다' }))
  const transfer = useTransferAdmin(toastFeedback({ success: '관리자 권한을 이양했어요', error: '권한 이양에 실패했습니다' }))
  const addMembers = useAddGroupMembers(toastFeedback({ error: '멤버 추가에 실패했습니다' }))
  const decideRequest = useDecideJoinRequest(toastFeedback<unknown, { approve: boolean }>({ success: (_data, { approve }) => (approve ? '가입을 승인했어요' : '가입 신청을 거절했어요'), error: '신청 처리에 실패했습니다' }))

  // 승인제 그룹의 가입 신청 (관리자만 조회)
  const { data: requestsData } = useJoinRequests(
    groupId,
    group.is_admin && group.visibility === 'approval',
  )
  const joinRequests = requestsData?.data.items ?? []

  // 리더 케어 신호 (관리자만)
  const { data: careData } = useGroupCare(groupId, group.is_admin)
  const careMembers = careData?.data.items ?? []

  const [invitedIds, setInvitedIds] = useState<number[]>([])
  const [copied, setCopied] = useState(false)
  const [showQR, setShowQR] = useState(false)
  // 관리자가 탭한 멤버 — 액션 시트(이양·내보내기) 대상
  const [selectedMember, setSelectedMember] = useState<GroupMember | null>(null)

  const myUsername = getCurrentUser().username

  const inviteUrl = group.invite_code ? groupInviteUrl(group.invite_code) : null
  const qrSvg = useMemo(
    () => (inviteUrl && showQR ? renderSVG(inviteUrl, { ecc: 'M', border: 2 }) : null),
    [inviteUrl, showQR],
  )

  const handleCopy = async () => {
    if (!group.invite_code) return
    try {
      await navigator.clipboard.writeText(group.invite_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      showToast('복사에 실패했어요. 코드를 직접 알려주세요: ' + group.invite_code, 'error')
    }
  }

  const [showNote, setShowNote] = useState(false)

  const handleInviteUser = async (user: CapsuleRecipient) => {
    try {
      const res = await addMembers.mutateAsync({ groupId, userIds: [user.id] })
      setInvitedIds((prev) => [...prev, user.id])
      if (res.data.added_count > 0) {
        showToast(`${user.display_name}님을 기도방에 초대했어요`, 'success')
      } else {
        showToast(`${user.display_name}님은 이미 멤버예요`, 'info')
      }
    } catch {
      /* 토스트는 훅에서 처리 */
    }
  }

  const handleKick = async (member: GroupMember) => {
    if (
      !(await confirmDialog({
        title: '멤버 내보내기',
        message: `${member.display_name}님을 그룹에서 내보낼까요?`,
        description: '다시 들어오려면 초대 코드가 필요해요.',
        confirmText: '내보내기',
        icon: 'person_remove',
      }))
    )
      return
    setSelectedMember(null)
    kick.mutate({ groupId, userId: member.user_id })
  }

  const handleTransfer = async (member: GroupMember) => {
    if (
      !(await confirmDialog({
        title: '관리자 권한 이양',
        message: `${member.display_name}님에게 관리자 권한을 이양할까요?`,
        description:
          '이양하면 나는 일반 멤버가 되고, 초대 코드·멤버 관리는 새 관리자만 할 수 있어요.',
        confirmText: '이양',
        tone: 'warning',
        icon: 'admin_panel_settings',
      }))
    )
      return
    setSelectedMember(null)
    transfer.mutate({ groupId, newAdminUserId: member.user_id })
  }

  if (!group.is_member) {
    return (
      <Stage kicker={group.name} lines={['멤버만', '볼 수 있어요']}>
        <p className="gr-desc">관리자에게 초대 링크나 초대 코드를 받아 참여해주세요.</p>
      </Stage>
    )
  }

  // 멤버 목록 = 중보 릴레이 순서(가입순). 이번 주·다음 주 차례를 이름 아래에 적는다
  const ordered = relayOrder(members)
  const ri = relayIndex(ordered.length)
  const count = members.length > 0 ? members.length : group.member_count

  return (
    <div>
      {/* ── 첫머리 문장 ── */}
      <Stage
        kicker={group.name}
        lines={[
          <>
            <em className="tabular-nums">{count}명</em>이
          </>,
          '서로를 위해',
          '기도하고 있어요',
        ]}
      >
        {ordered.length > 0 && (
          <div className="gr-who">
            <span className="gr-stack">
              {ordered.slice(0, 10).map((m) => (
                <RoomAvatar key={m.id} name={m.display_name} url={m.avatar_url} size={40} />
              ))}
            </span>
            {ordered.length > 10 && <span className="gr-chip-more">외 {ordered.length - 10}명</span>}
          </div>
        )}
        {group.description && <p className="gr-desc">{group.description}</p>}
      </Stage>

      {/* ── 가입 신청 (관리자 + 승인제 방) ── */}
      {group.is_admin && joinRequests.length > 0 && (
        <section className="gr-sec">
          <Kicker right={<span className="gr-only">관리자만 보여요</span>}>가입 신청 {joinRequests.length}</Kicker>
          {joinRequests.map((req) => (
            <div key={req.id} className="gr-req">
              <RoomAvatar name={req.display_name} url={req.avatar_url} size={48} />
              <div className="flex-1 min-w-0">
                <p className="gr-mname">
                  <span>{req.display_name}</span>
                </p>
                {req.message && <p className="gr-msub">“{req.message}”</p>}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="gr-btn-ghost"
                  disabled={decideRequest.isPending}
                  onClick={() => decideRequest.mutate({ groupId, requestId: req.id, approve: false })}
                >
                  거절
                </button>
                <button
                  type="button"
                  className="gr-btn"
                  disabled={decideRequest.isPending}
                  onClick={() => decideRequest.mutate({ groupId, requestId: req.id, approve: true })}
                >
                  승인
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ── 리더 케어 신호 (관리자만 — 외부 비노출 목양 힌트) ── */}
      {group.is_admin && careMembers.length > 0 && (
        <section className="gr-sec">
          <Kicker right={<span className="gr-only">관리자만 보여요</span>}>요즘 소식이 뜸한 멤버</Kicker>
          <p className="gr-note">안부 연락 한 번 어떠세요?</p>
          <div className="gr-care">
            {careMembers.map((m) => (
              <div key={m.user_id}>
                {m.days_inactive != null ? (
                  <p className="gr-care-n tabular-nums">
                    {m.days_inactive}
                    <small>일째</small>
                  </p>
                ) : (
                  <p className="gr-care-n">
                    <small>기록 없음</small>
                  </p>
                )}
                <p className="gr-care-name">{m.display_name}님</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── 멤버 (릴레이 순서) ── */}
      <section className="gr-sec">
        <Kicker>릴레이 순서 · 들어온 순서대로 한 주씩</Kicker>
        {isLoading ? (
          <span className="gr-spinner" />
        ) : isError ? (
          <p className="gr-note">멤버 목록을 불러오지 못했어요. 잠시 후 다시 열어주세요.</p>
        ) : (
          <ul className="gr-mlist">
            {ordered.map((m, i) => {
              const isMe = !!myUsername && m.username === myUsername
              // 관리자만, 나·다른 관리자가 아닌 멤버 행을 누르면 액션 시트가 뜬다
              const actionable = group.is_admin && !isMe && !m.is_admin
              const now = i === ri
              const next = ri >= 0 && ordered.length > 2 && i === (ri + 1) % ordered.length
              const joined = new Date(m.joined_at)
              const sub = now
                ? '이번 주 기도 대상이에요'
                : next
                  ? '다음 주 차례예요'
                  : `${joined.getFullYear()}년 ${joined.getMonth() + 1}월부터 함께`
              const row = (
                <>
                  <RoomAvatar name={m.display_name} url={m.avatar_url} size={44} />
                  <div className="flex-1 min-w-0">
                    <p className="gr-mname">
                      <span>{m.display_name}</span>
                      {isMe && <span className="gr-me">나</span>}
                    </p>
                    <p className="gr-msub">{sub}</p>
                  </div>
                  {m.is_admin && <span className="gr-pill">관리자</span>}
                  {actionable && (
                    <svg className="gr-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  )}
                </>
              )
              return (
                <li key={m.id}>
                  {actionable ? (
                    <button
                      type="button"
                      onClick={() => setSelectedMember(m)}
                      className={`gr-mrow ${now ? 'is-now' : ''}`}
                    >
                      {row}
                    </button>
                  ) : (
                    <div className={`gr-mrow ${now ? 'is-now' : ''}`}>{row}</div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* ── 친구 부르기 (관리자만 — 초대 코드는 관리자에게만 내려온다) ── */}
      {group.is_admin && group.invite_code && (
        <section className="gr-sec">
          <Kicker
            right={
              <button type="button" className="gr-link" onClick={handleCopy}>
                {copied ? '복사했어요' : '코드 복사'}
              </button>
            }
          >
            친구 부르기 · 초대 코드
          </Kicker>
          <p className="gr-code tabular-nums" aria-label={`초대 코드 ${group.invite_code}`}>
            {group.invite_code.split('').map((c, i) => (
              <span key={i} style={{ animationDelay: `${i * 60}ms` }}>
                {c}
              </span>
            ))}
          </p>
          <p className="gr-note">이 코드를 알려주거나, 모임 자리에서 QR을 보여주세요</p>
          <div className="gr-invite">
            <BarCta label="초대 쪽지 보내기" onClick={() => setShowNote(true)} />
            <button
              type="button"
              className="gr-btn-ghost gr-btn-lg"
              aria-expanded={showQR}
              onClick={() => setShowQR((v) => !v)}
            >
              {showQR ? 'QR 닫기' : 'QR 보여주기'}
            </button>
          </div>

          {/* QR — 모임 자리에서 화면을 보여주면 그 자리에서 바로 가입 */}
          {qrSvg && (
            <div className="gr-qr">
              <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <p>
                카메라로 찍으면 바로 초대장이 열려요
              </p>
            </div>
          )}

          {/* 앱 사용자 바로 초대 */}
          <div className="mt-6">
            <Kicker>앱 사용자 바로 초대</Kicker>
            <div className="mt-2.5">
              <MemberSearchInput
                excludeIds={invitedIds}
                onPick={handleInviteUser}
                placeholder="이름을 검색해 바로 초대해요"
                emptyHint="앱에서 찾을 수 없어요. 아직 가입 전이라면 위 초대 링크를 보내주세요."
              />
            </div>
          </div>
        </section>
      )}

      {/* 나가기는 상단 설정으로 이동 — 조용한 안내 한 줄만 남긴다 */}
      <p className="gr-leave">기도방 나가기는 오른쪽 위 설정에서 할 수 있어요</p>

      {/* 멤버 액션 시트 (관리자 전용) — 이양·내보내기 */}
      {selectedMember && (
        <MemberActionSheet
          member={selectedMember}
          busy={transfer.isPending || kick.isPending}
          onTransfer={() => void handleTransfer(selectedMember)}
          onKick={() => void handleKick(selectedMember)}
          onClose={() => setSelectedMember(null)}
        />
      )}

      {showNote && group.invite_code && (
        <Suspense fallback={null}>
          <InviteNoteSheet group={group} onClose={() => setShowNote(false)} />
        </Suspense>
      )}
    </div>
  )
}

// ── 멤버 액션 시트 — 행에 상시 노출되던 버튼 대신, 탭한 멤버에게만 조용히 뜬다 ──
const MemberActionSheet = ({
  member,
  busy,
  onTransfer,
  onKick,
  onClose,
}: {
  member: GroupMember
  busy: boolean
  onTransfer: () => void
  onKick: () => void
  onClose: () => void
}) => {
  useModalBackButton(onClose)
  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[110] flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm bg-background-light dark:bg-card-dark rounded-t-3xl sm:rounded-3xl border border-black/[0.04] dark:border-white/[0.08] p-5 pb-8 sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <MemberAvatar member={member} />
          <div className="min-w-0">
            <p className="text-[14.5px] font-bold text-ink-strong truncate">{member.display_name}</p>
            <p className="text-[11.5px] text-gray-400 dark:text-white/40">멤버</p>
          </div>
        </div>
        <div className="space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={onTransfer}
            className="w-full flex items-center gap-3 px-4 h-12 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-soft-strong)] text-brand text-[13px] font-bold text-left transition-colors hover:bg-[var(--brand-soft-strong)] disabled:opacity-50"
          >
            관리자 권한 이양하기
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onKick}
            className="w-full flex items-center gap-3 px-4 h-12 rounded-2xl bg-red-50/70 dark:bg-red-500/[0.08] border border-red-100 dark:border-red-400/25 text-red-500 dark:text-red-300 text-[13px] font-bold text-left transition-colors hover:bg-red-50 dark:hover:bg-red-500/[0.12] disabled:opacity-50"
          >
            그룹에서 내보내기
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-2xl text-gray-500 dark:text-white/55 text-[13px] font-semibold hover:bg-gray-100 dark:hover:bg-white/[0.05] transition-colors"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}

export default GroupMembersTab
