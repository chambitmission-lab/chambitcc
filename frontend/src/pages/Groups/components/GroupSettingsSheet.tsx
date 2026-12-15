// 기도방 설정 시트 — 모든 멤버가 연다. 2026-12-15 한 문장 무대 문법으로 개편:
// 방 이름·소개는 큰 글씨 그대로 고치는 입력칸, 섹션은 잉크 선, 선택은 체크 원(색 말고 모양), 저장은 검은 막대
// 관리자: 방 정보 / 공개 설정 / 함께 기도 시간 / 위험 구역(삭제)
// 일반 멤버: 방 정보 읽기 + 기도방 나가기 (예전엔 멤버 탭 맨 아래에 숨어 있었다)
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { groupKeys, useUpdateGroup, useDeleteGroup, useLeaveGroup } from '../../../hooks/useGroups'
import { deleteGroupPhoto, uploadGroupPhoto } from '../../../api/group'
import { useSituationCategories } from '../../../hooks/useSituation'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { confirmDialog } from '../../../utils/confirmDialog'
import type { PrayerGroup, GroupVisibility } from '../../../types/prayer'
import { GroupFace } from '../GroupIcons'
import GroupFacePicker from './GroupFacePicker'
import type { FacePhoto } from './groupFace'
import { Kicker } from './GroupRoomUi'
import '../groupRoom.css'
import { showToast, toastFeedback } from '../../../utils/toast'

const VISIBILITY_OPTIONS: { value: GroupVisibility; label: string; desc: string }[] = [
  { value: 'private', label: '비공개', desc: '초대 코드·링크로만 들어올 수 있어요' },
  { value: 'approval', label: '승인제', desc: '둘러보기에 보이고, 신청을 승인하면 가입돼요' },
  { value: 'public', label: '공개', desc: '둘러보기에 보이고, 누구나 바로 가입할 수 있어요' },
]

const VISIBILITY_LABELS: Record<GroupVisibility, string> = {
  private: '비공개 · 초대로만',
  approval: '승인제 · 신청 후 승인',
  public: '공개 · 누구나 가입',
}

interface GroupSettingsSheetProps {
  group: PrayerGroup
  onClose: () => void
}

const GroupSettingsSheet = ({ group, onClose }: GroupSettingsSheetProps) => {
  const navigate = useNavigate()
  const update = useUpdateGroup(toastFeedback({ success: '그룹 정보를 수정했어요', error: '그룹 수정에 실패했습니다' }))
  const remove = useDeleteGroup(toastFeedback({ success: '그룹을 삭제했어요', error: '그룹 삭제에 실패했습니다' }))
  const leave = useLeaveGroup(toastFeedback({ success: '그룹에서 탈퇴했습니다', error: '그룹 탈퇴에 실패했습니다' }))
  const { data: themeCategories } = useSituationCategories()

  const [name, setName] = useState(group.name)
  const [description, setDescription] = useState(group.description ?? '')
  const [icon, setIcon] = useState(group.icon || '🙏')
  const [photo, setPhoto] = useState<FacePhoto>({ url: group.photo_url ?? null, blob: null })
  const [photoBusy, setPhotoBusy] = useState(false)
  const queryClient = useQueryClient()
  const [themeCategoryId, setThemeCategoryId] = useState<number | null>(group.theme?.id ?? null)
  const [visibility, setVisibility] = useState<GroupVisibility>(group.visibility ?? 'private')
  const [prayerTimeOn, setPrayerTimeOn] = useState(!!group.prayer_time)
  const [prayerTime, setPrayerTime] = useState(group.prayer_time || '21:00')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useModalBackButton(onClose)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    // 방의 얼굴 사진 — 새로 골랐으면 올리고, 빼기로 했으면 내린다. 실패하면 시트를 닫지 않는다
    const photoChanged = !!photo.blob || (!!group.photo_url && !photo.url)
    if (photoChanged) {
      setPhotoBusy(true)
      try {
        if (photo.blob) await uploadGroupPhoto(group.id, photo.blob)
        else await deleteGroupPhoto(group.id)
      } catch (err) {
        showToast(err instanceof Error && err.message ? err.message : '사진을 바꾸지 못했어요', 'error')
        setPhotoBusy(false)
        return
      }
      setPhotoBusy(false)
      void queryClient.invalidateQueries({ queryKey: groupKeys.all })
    }
    try {
      await update.mutateAsync({
        groupId: group.id,
        data: {
          name: name.trim(),
          description,
          icon,
          // 0 = 테마 해제
          theme_category_id: themeCategoryId ?? 0,
          visibility,
          prayer_time: prayerTimeOn ? prayerTime : '',
        },
      })
      onClose()
    } catch {
      /* 토스트는 훅에서 처리 */
    }
  }

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(group.id)
      navigate('/groups')
    } catch {
      /* 토스트는 훅에서 처리 */
    }
  }

  const handleLeave = async () => {
    if (
      !(await confirmDialog({
        title: '기도방 나가기',
        message: '이 기도방에서 나가시겠어요?',
        description: '다시 들어오려면 초대 코드가 필요해요.',
        confirmText: '나가기',
        icon: 'logout',
      }))
    )
      return
    try {
      await leave.mutateAsync(group.id)
      navigate('/groups')
    } catch {
      /* 토스트는 훅에서 처리 */
    }
  }

  const closeIcon = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )

  return (
    <div className="gs-backdrop" onClick={onClose}>
      <div
        className={`gr-room gs-sheet ${group.is_admin ? 'is-admin' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="기도방 설정"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gs-top">
          <p className="gs-top-title">기도방 설정</p>
          <button type="button" onClick={onClose} className="gr-icon" aria-label="닫기">
            {closeIcon}
          </button>
        </div>

        {!group.is_admin ? (
          /* ── 일반 멤버 — 방 정보 읽기 + 나가기 ── */
          <div className="gs-scroll">
            <div className="gs-pad">
              <div className="gs-hero">
                <span className="gs-glyph">
                  <GroupFace icon={group.icon} photoUrl={group.photo_url} size={28} />
                </span>
                <h2 className="gs-name-read">{group.name}</h2>
                {group.description && <p className="gr-desc">{group.description}</p>}
                <p className="gs-facts">
                  <b className="tabular-nums">{group.member_count}</b>명이 함께해요
                  {group.prayer_count > 0 && (
                    <>
                      {' · '}
                      <b className="tabular-nums">{group.prayer_count}</b>개의 기도
                    </>
                  )}
                </p>
              </div>

              <dl className="gs-info">
                <InfoRow label="공개 설정" value={VISIBILITY_LABELS[group.visibility ?? 'private']} />
                {group.theme && <InfoRow label="기도방 테마" value={group.theme.name} />}
                <InfoRow label="함께 기도 시간" value={group.prayer_time ? `매일 ${group.prayer_time}` : '정하지 않았어요'} />
              </dl>
              <p className="gs-hint">방 정보는 관리자만 바꿀 수 있어요</p>

              <section className="gr-sec gs-sec">
                <Kicker>나의 참여</Kicker>
                <button type="button" onClick={handleLeave} disabled={leave.isPending} className="gs-danger-row">
                  <span>{leave.isPending ? '나가는 중…' : '이 기도방 나가기'}</span>
                  <span aria-hidden="true">→</span>
                </button>
                <p className="gs-hint">나가면 다시 들어올 때 초대 코드가 필요해요</p>
              </section>
            </div>
          </div>
        ) : (
          /* ── 관리자 — 글자가 곧 입력칸. PC(lg+)는 2단 ── */
          <form onSubmit={handleSave} className="gs-form">
            <div className="gs-scroll">
              <div className="gs-pad gs-grid">
                <div>
                  {/* 이름·소개 — 큰 글씨 그대로 고친다 */}
                  <div className="gs-hero">
                    <span className="gs-glyph">
                      <GroupFace icon={icon} photoUrl={photo.url} size={28} />
                    </span>
                    <label className="gs-label" htmlFor="gs-name">
                      방 이름
                    </label>
                    <input
                      id="gs-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      maxLength={50}
                      placeholder="방 이름을 지어 주세요"
                      className="gs-name-input"
                    />
                    <label className="gs-label" htmlFor="gs-desc">
                      한 줄 소개
                    </label>
                    <textarea
                      id="gs-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={2}
                      maxLength={200}
                      placeholder="어떤 마음으로 모이는 방인지 적어 주세요"
                      className="gs-desc-input"
                    />
                    <p className="gs-count tabular-nums">{description.length}/200</p>
                  </div>

                  <section className="gr-sec gs-sec">
                    <Kicker right={<span className="gr-only">사진도 돼요</span>}>방의 얼굴</Kicker>
                    <GroupFacePicker
                      icon={icon}
                      onIconChange={setIcon}
                      photo={photo}
                      onPhotoChange={setPhoto}
                      visibility={visibility}
                    />
                  </section>

                  {themeCategories && themeCategories.length > 0 && (
                    <section className="gr-sec gs-sec">
                      <Kicker right={<span className="gr-only">하나만 · 다시 누르면 해제</span>}>
                        이 방은 이럴 때 모여요
                      </Kicker>
                      <div className="gs-themes">
                        {themeCategories.map((cat) => {
                          const active = themeCategoryId === cat.id
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setThemeCategoryId(active ? null : cat.id)}
                              className={active ? 'is-on' : ''}
                              style={active ? { backgroundColor: cat.color, borderColor: cat.color } : undefined}
                              aria-pressed={active}
                            >
                              <span className="material-icons-round" style={active ? undefined : { color: cat.color }}>
                                {cat.icon}
                              </span>
                              {cat.name}
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )}
                </div>

                <div className="gs-col-right">
                  {/* ── 공개 설정 — 큰 글자 선택지 ── */}
                  <section className="gr-sec gs-sec">
                    <Kicker>누가 들어올 수 있나요</Kicker>
                    <div className="gs-choices" role="radiogroup">
                      {VISIBILITY_OPTIONS.map((opt) => {
                        const active = visibility === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setVisibility(opt.value)}
                            className={active ? 'is-on' : ''}
                          >
                            <span className="gs-check" aria-hidden="true">
                              {active && (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="gs-choice-label">{opt.label}</span>
                              <span className="gs-choice-desc">{opt.desc}</span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  {/* ── 함께 기도 시간 — 스위치 + 큰 시각 ── */}
                  <section className="gr-sec gs-sec">
                    <Kicker>함께 기도 시간</Kicker>
                    <label className="gs-switch-row">
                      <span>
                        <span className="gs-choice-label">매일 같은 시간에 기도해요</span>
                        <span className="gs-choice-desc">정한 시각에 모두에게 알림이 가요</span>
                      </span>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={prayerTimeOn}
                        onChange={(e) => setPrayerTimeOn(e.target.checked)}
                        className="gs-switch"
                      />
                    </label>
                    {prayerTimeOn && (
                      <div className="gs-time">
                        <span>매일</span>
                        <input
                          type="time"
                          value={prayerTime}
                          onChange={(e) => setPrayerTime(e.target.value)}
                          onClick={(e) => e.currentTarget.showPicker?.()}
                          aria-label="함께 기도 시각"
                        />
                      </div>
                    )}
                  </section>

                  {/* ── 위험 구역 ── */}
                  <section className="gr-sec gs-sec">
                    <Kicker>기도방 지우기</Kicker>
                    <p className="gs-hint !mt-2">
                      관리자가 방을 나가려면 먼저 <b>우리</b> 탭에서 다른 멤버에게 관리자를 넘겨 주세요.
                    </p>
                    {confirmDelete ? (
                      <div className="gs-confirm">
                        <p>정말 지울까요? 멤버와 기도 기록이 모두 사라지고 되돌릴 수 없어요.</p>
                        <div>
                          <button type="button" onClick={() => setConfirmDelete(false)} className="gs-confirm-no">
                            그만둘게요
                          </button>
                          <button type="button" onClick={handleDelete} disabled={remove.isPending} className="gs-confirm-yes">
                            {remove.isPending ? '지우는 중…' : '지울게요'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setConfirmDelete(true)} className="gs-danger-row">
                        <span>이 기도방 삭제하기</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    )}
                  </section>
                </div>
              </div>
            </div>

            {/* 푸터 — 검은 막대 저장 */}
            <div className="gs-foot">
              <button type="button" onClick={onClose} className="gs-cancel">
                취소
              </button>
              <button type="submit" disabled={!name.trim() || update.isPending || photoBusy} className="gr-cta gs-save">
                <span>{update.isPending || photoBusy ? '저장하는 중…' : '저장하기'}</span>
                <span className="gr-cta-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="gs-info-row">
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
)

export default GroupSettingsSheet
