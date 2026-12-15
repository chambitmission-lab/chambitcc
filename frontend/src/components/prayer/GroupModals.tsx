// 기도방 만들기/초대 코드로 들어가기 모달 — 2026-12-15 기도방 '한 문장 무대' 문법(gs-·gr-, groupRoom.css)
// 큰 글씨가 곧 입력칸, 섹션은 잉크 선, 선택은 체크 원, 마무리는 검은 막대
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { renderSVG } from 'uqr'
import { useQueryClient } from '@tanstack/react-query'
import { groupKeys, useCreateGroup, useJoinGroup } from '../../hooks/useGroups'
import { uploadGroupPhoto } from '../../api/group'
import { useSituationCategories } from '../../hooks/useSituation'
import { useLanguage } from '../../contexts/LanguageContext'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { showToast, toastFeedback } from '../../utils/toast'
import type { PrayerGroup, GroupVisibility } from '../../types/prayer'
import { groupInviteUrl } from '../../utils/inviteLink'
import { GroupFace, GroupGlyph } from '../../pages/Groups/GroupIcons'
import GroupFacePicker from '../../pages/Groups/components/GroupFacePicker'
import { NO_PHOTO, type FacePhoto } from '../../pages/Groups/components/groupFace'
import { BarCta, Kicker } from '../../pages/Groups/components/GroupRoomUi'
import '../../pages/Groups/groupRoom.css'

// 생성 템플릿 — 교회에서 실제로 만드는 모임 유형을 프리셋으로.
// 고르면 아이콘·설명이 채워져 3탭이면 방이 만들어진다
const TEMPLATES: {
  key: string
  label: string
  icon: string
  emoji: string
  namePlaceholder: string
  description: string
}[] = [
  {
    key: 'cell',
    label: '셀·구역',
    icon: '👥',
    emoji: '👥',
    namePlaceholder: '예: 3구역 사랑셀',
    description: '매주 모여 말씀과 삶을 나누고, 한 주간 서로의 기도제목을 품는 우리 셀이에요.',
  },
  {
    key: 'intercession',
    label: '중보기도팀',
    icon: '🙏',
    emoji: '🙏',
    namePlaceholder: '예: 새벽 중보기도팀',
    description: '맡겨주신 기도제목을 품고 매일 중보하는 방이에요. 응답의 기록이 쌓여가요.',
  },
  {
    key: 'newcomer',
    label: '새가족반',
    icon: '🌱',
    emoji: '🌱',
    namePlaceholder: '예: 2026 새가족 1기',
    description: '교회에 새로 오신 분들과 함께 첫걸음을 걷는 방이에요. 편하게 기도제목을 나눠요.',
  },
  {
    key: 'praise',
    label: '찬양팀',
    icon: '🎵',
    emoji: '🎵',
    namePlaceholder: '예: 호산나 찬양팀',
    description: '연습 일정과 섬김을 나누고, 예배를 위해 함께 기도하는 방이에요.',
  },
  {
    key: 'youth',
    label: '청년 소모임',
    icon: '🌟',
    emoji: '🌟',
    namePlaceholder: '예: 청년부 목요모임',
    description: '또래끼리 신앙과 일상을 나누는 소모임이에요. 부담 없이 함께해요.',
  },
]

const VISIBILITY_CHOICES: { value: GroupVisibility; label: string; desc: string }[] = [
  { value: 'private', label: '비공개', desc: '초대 코드·링크로만 들어올 수 있어요' },
  { value: 'approval', label: '승인제', desc: '둘러보기에 보이고, 신청을 승인하면 가입돼요' },
  { value: 'public', label: '공개', desc: '둘러보기에 보이고, 누구나 바로 가입할 수 있어요' },
]

// ── 공통 모달 셸 — 기도방 설정 시트와 같은 gs- 문법(2026-12-15) ──────────
interface ModalShellProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** PC(lg+)에서 넓은 2단 폼으로 쓰는 모달 — 모바일은 그대로 */
  wide?: boolean
}

const ModalShell = ({ title, onClose, children, wide }: ModalShellProps) => {
  // 뒤로가기 → 모달만 닫기 (Create/Join 공통)
  useModalBackButton(onClose)

  return (
    <div className="gs-backdrop" onClick={onClose}>
      <div
        className={`gr-room gs-sheet ${wide ? 'is-admin' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gs-top">
          <p className="gs-top-title">{title}</p>
          <button type="button" onClick={onClose} className="gr-icon" aria-label="닫기">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// 무대 첫머리 — 큰 문장 두세 줄
const Head = ({ kicker, lines }: { kicker?: string; lines: ReactNode[] }) => (
  <div className="gs-hero">
    {kicker && <p className="gr-date">{kicker}</p>}
    <h2 className="gr-head gs-head">
      {lines.map((l, i) => (
        <span key={i} className="gr-line" style={{ animationDelay: `${i * 90}ms` }}>
          {l}
        </span>
      ))}
    </h2>
  </div>
)

const SubmitBar = ({ label, busyLabel, busy, disabled, onCancel, cancelLabel }: {
  label: string
  busyLabel: string
  busy: boolean
  disabled: boolean
  onCancel: () => void
  cancelLabel: string
}) => (
  <div className="gs-foot">
    <button type="button" onClick={onCancel} className="gs-cancel">
      {cancelLabel}
    </button>
    <button type="submit" disabled={disabled} className="gr-cta gs-save">
      <span>{busy ? busyLabel : label}</span>
      <span className="gr-cta-arrow" aria-hidden="true">
        →
      </span>
    </button>
  </div>
)

// ── Create Group ──────────────────────────────────────
interface CreateGroupModalProps {
  isOpen: boolean
  onClose: () => void
}

export const CreateGroupModal = ({ isOpen, onClose }: CreateGroupModalProps) => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState('🙏')
  const [photo, setPhoto] = useState<FacePhoto>(NO_PHOTO)
  const [themeCategoryId, setThemeCategoryId] = useState<number | null>(null)
  const [visibility, setVisibility] = useState<GroupVisibility>('private')
  const [templateKey, setTemplateKey] = useState<string | null>(null)
  const [createdGroup, setCreatedGroup] = useState<PrayerGroup | null>(null)
  const [errorMessage, setErrorMessage] = useState('')

  const createMutation = useCreateGroup()
  const queryClient = useQueryClient()
  const [photoUploading, setPhotoUploading] = useState(false)
  const { data: themeCategories } = useSituationCategories()

  const template = TEMPLATES.find((tpl) => tpl.key === templateKey) ?? null

  // 생성 완료 화면의 QR — 초대 링크를 그 자리에서 찍어 바로 가입
  const createdInviteCode = createdGroup?.invite_code
  const inviteQr = useMemo(
    () => (createdInviteCode ? renderSVG(groupInviteUrl(createdInviteCode), { ecc: 'M', border: 2 }) : null),
    [createdInviteCode],
  )

  if (!isOpen) return null

  // 템플릿 선택 — 아이콘·설명을 프리셋으로 채운다 (이미 직접 쓴 설명은 덮지 않음)
  const applyTemplate = (key: string) => {
    const tpl = TEMPLATES.find((x) => x.key === key)
    if (!tpl) return
    if (templateKey === key) {
      setTemplateKey(null)
      return
    }
    setTemplateKey(key)
    setIcon(tpl.icon)
    const isPresetDesc = TEMPLATES.some((x) => x.description === description)
    if (!description.trim() || isPresetDesc) {
      setDescription(tpl.description)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')
    try {
      const result = await createMutation.mutateAsync({
        name,
        description,
        icon,
        theme_category_id: themeCategoryId,
        visibility,
      })
      let created = result.data
      // 방의 얼굴 사진 — 방이 생긴 뒤에 올린다. 실패해도 방은 열렸으니 아이콘으로 두고 알려 준다
      if (photo.blob) {
        setPhotoUploading(true)
        try {
          const { photo_url } = await uploadGroupPhoto(created.id, photo.blob)
          created = { ...created, photo_url }
          void queryClient.invalidateQueries({ queryKey: groupKeys.all })
        } catch {
          showToast('사진은 올리지 못했어요. 기도방 설정에서 다시 올려 주세요', 'error')
        } finally {
          setPhotoUploading(false)
        }
      }
      setCreatedGroup(created)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ''
      if (message.includes('이미 존재하는 그룹 이름')) {
        setErrorMessage(t('groupExistsError'))
      } else {
        setErrorMessage(message || t('groupCreateFailed'))
      }
    }
  }

  const handleCopyCode = async () => {
    if (!createdGroup?.invite_code) return
    try {
      await navigator.clipboard.writeText(createdGroup.invite_code)
      showToast(t('inviteCodeCopied'), 'success')
    } catch {
      showToast('복사에 실패했습니다', 'error')
    }
  }

  const handleShareLink = async () => {
    if (!createdGroup?.invite_code) return
    const url = groupInviteUrl(createdGroup.invite_code)
    const text = `'${createdGroup.name}' 기도방에 초대해요!\n함께 기도제목을 나누고, 응답이 쌓이는 걸 지켜봐요.\n\n${url}\n\n앱을 설치했다면 [내 그룹 → 초대 코드로 참여]에 코드 ${createdGroup.invite_code} 를 입력해도 돼요.`
    if (navigator.share) {
      try {
        // 주소는 text 안에 이미 있다 — url·title 을 같이 넘기면 카톡이 제목과 주소를 한 번 더 붙인다
        await navigator.share({ text })
        return
      } catch {
        /* 사용자가 취소 — 폴백 없이 종료 */
        return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      showToast('초대 링크를 복사했어요. 카톡에 붙여넣어 보내주세요!', 'success')
    } catch {
      showToast('복사에 실패했어요. 초대 코드를 직접 알려주세요: ' + createdGroup.invite_code, 'error')
    }
  }

  const handleClose = () => {
    setName('')
    setDescription('')
    setIcon('🙏')
    setPhoto(NO_PHOTO)
    setThemeCategoryId(null)
    setVisibility('private')
    setTemplateKey(null)
    setCreatedGroup(null)
    setErrorMessage('')
    onClose()
  }

  // 생성 완료 → 방으로 바로 이동해 첫 기도제목·첫 모임으로 이어지게
  const handleGoToGroup = () => {
    const id = createdGroup?.id
    handleClose()
    if (id) navigate(`/groups/${id}`)
  }

  if (createdGroup) {
    /* ── 다 만들었어요 — 방 이름 크게, 초대 코드 더 크게 ── */
    return (
      <ModalShell title="기도방이 열렸어요" onClose={handleClose}>
        <div className="gs-scroll">
          <div className="gs-pad">
            <div className="gs-hero">
              <span className="gs-glyph">
                <GroupFace icon={createdGroup.icon || '👥'} photoUrl={createdGroup.photo_url} size={28} />
              </span>
              <p className="gr-date !mt-4">방금 열린 기도방</p>
              <h2 className="gs-name-read !mt-1">{createdGroup.name}</h2>
              <p className="gs-facts">이제 함께할 사람을 불러 볼까요?</p>
            </div>

            {createdGroup.invite_code && (
              <section className="gr-sec gs-sec">
                <Kicker>초대 코드</Kicker>
                <p className="gr-code tabular-nums" aria-label={`초대 코드 ${createdGroup.invite_code}`}>
                  {createdGroup.invite_code.split('').map((c, i) => (
                    <span key={i} style={{ animationDelay: `${i * 60}ms` }}>
                      {c}
                    </span>
                  ))}
                </p>
                <p className="gr-note">이 코드를 알려주거나, 모임 자리에서 QR을 보여주세요</p>
                <div className="gr-invite">
                  <BarCta label="초대 링크 보내기" onClick={() => void handleShareLink()} />
                  <button type="button" className="gr-btn-ghost gr-btn-lg" onClick={() => void handleCopyCode()}>
                    코드 복사
                  </button>
                </div>
                {inviteQr && (
                  <div className="gr-qr">
                    <div dangerouslySetInnerHTML={{ __html: inviteQr }} />
                    <p>카메라로 찍으면 바로 들어와요 · 우리 탭에서 언제든 다시 볼 수 있어요</p>
                  </div>
                )}
              </section>
            )}

            <section className="gr-sec gs-sec">
              <Kicker>이렇게 시작해 보세요</Kicker>
              <ol className="gs-steps">
                <li>
                  <b>1</b>함께할 사람을 초대하고
                </li>
                <li>
                  <b>2</b>첫 기도제목을 나누고
                </li>
                <li>
                  <b>3</b>첫 모임 날짜도 잡아 보세요
                </li>
              </ol>
            </section>
          </div>
        </div>
        <div className="gs-foot">
          <button type="button" onClick={handleGoToGroup} className="gr-cta is-done gs-save !flex-1">
            <span>기도방으로 들어가기</span>
            <span className="gr-cta-arrow" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </ModalShell>
    )
  }

  return (
    <ModalShell title="새 기도방 만들기" onClose={handleClose} wide>
      <form onSubmit={handleSubmit} className="gs-form">
        <div className="gs-scroll">
          <div className="gs-pad gs-grid">
            <div>
              {/* 이름·소개 — 큰 글씨 그대로 적는다 */}
              <div className="gs-hero">
                <span className="gs-glyph">
                  <GroupFace icon={icon} photoUrl={photo.url} size={28} />
                </span>
                <label className="gs-label" htmlFor="gc-name">
                  방 이름
                </label>
                <input
                  id="gc-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setErrorMessage('')
                  }}
                  placeholder={template?.namePlaceholder ?? '방 이름을 지어 주세요'}
                  required
                  maxLength={50}
                  autoComplete="off"
                  className="gs-name-input"
                />
                {errorMessage && (
                  <p className="gs-error" role="alert">
                    {errorMessage}
                  </p>
                )}
                <label className="gs-label" htmlFor="gc-desc">
                  한 줄 소개
                </label>
                <textarea
                  id="gc-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  maxLength={200}
                  placeholder="어떤 마음으로 모이는 방인지 적어 주세요"
                  className="gs-desc-input"
                />
                <p className="gs-count tabular-nums">{description.length}/200</p>
              </div>

              {/* 템플릿 — 고르면 아이콘·소개가 채워져 이름만 적으면 완성 */}
              <section className="gr-sec gs-sec">
                <Kicker right={<span className="gr-only">고르면 소개가 채워져요</span>}>어떤 모임인가요</Kicker>
                <div className="gs-themes">
                  {TEMPLATES.map((tpl) => {
                    const active = templateKey === tpl.key
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        onClick={() => applyTemplate(tpl.key)}
                        className={active ? 'is-on is-ink' : ''}
                        aria-pressed={active}
                      >
                        <GroupGlyph emoji={tpl.emoji} size={18} />
                        {tpl.label}
                      </button>
                    )
                  })}
                </div>
              </section>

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
            </div>

            <div className="gs-col-right">
              {/* 공개 설정 */}
              <section className="gr-sec gs-sec">
                <Kicker>누가 들어올 수 있나요</Kicker>
                <div className="gs-choices" role="radiogroup">
                  {VISIBILITY_CHOICES.map((opt) => {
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

              {/* 기도방 테마 — 고르면 그 상황의 말씀이 방에 매일 보인다 */}
              {themeCategories && themeCategories.length > 0 && (
                <section className="gr-sec gs-sec">
                  <Kicker right={<span className="gr-only">선택</span>}>이 방은 이럴 때 모여요</Kicker>
                  <p className="gs-hint !mt-2">고르면 매일 그 마음에 맞는 말씀이 방에 함께 보여요</p>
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
          </div>
        </div>

        <SubmitBar
          label="기도방 열기"
          busyLabel="여는 중…"
          busy={createMutation.isPending || photoUploading}
          disabled={!name.trim() || createMutation.isPending || photoUploading}
          onCancel={handleClose}
          cancelLabel={t('cancel')}
        />
      </form>
    </ModalShell>
  )
}

// ── Join Group ────────────────────────────────────────
interface JoinGroupModalProps {
  isOpen: boolean
  onClose: () => void
}

export const JoinGroupModal = ({ isOpen, onClose }: JoinGroupModalProps) => {
  const { t } = useLanguage()
  const [inviteCode, setInviteCode] = useState('')

  const joinMutation = useJoinGroup(toastFeedback({ success: '그룹에 가입했습니다', error: '그룹 가입에 실패했습니다' }))

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await joinMutation.mutateAsync({ invite_code: inviteCode })
      setInviteCode('')
      onClose()
    } catch (error) {
      console.error('그룹 가입 실패:', error)
    }
  }

  const handleClose = () => {
    setInviteCode('')
    onClose()
  }

  return (
    <ModalShell title="초대 코드로 들어가기" onClose={handleClose}>
      <form onSubmit={handleSubmit} className="gs-form">
        <div className="gs-scroll">
          <div className="gs-pad">
            <Head lines={['받은 초대 코드를', '적어 주세요']} />
            <label className="gs-label !mt-0" htmlFor="gj-code">
              초대 코드
            </label>
            <input
              id="gj-code"
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              required
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="gs-code-input"
            />
            <p className="gs-hint">기도방 관리자에게 받은 코드예요. 초대 링크를 눌렀다면 저절로 들어가져요.</p>
          </div>
        </div>
        <SubmitBar
          label="들어가기"
          busyLabel="들어가는 중…"
          busy={joinMutation.isPending}
          disabled={!inviteCode.trim() || joinMutation.isPending}
          onCancel={handleClose}
          cancelLabel={t('cancel')}
        />
      </form>
    </ModalShell>
  )
}
