import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TitleGlyph } from '../../../components/titles/TitleGlyph'
import { useTitleBackdropPosition, useTitleBackdropSrc } from '../../../components/titles/TitleBackdrop'
import { useEquippedTitle } from '../../../hooks/useTitles'
import { localizeTitle } from '../../../components/titles/titleI18n'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useUploadAvatar, useDeleteAvatar } from '../../../hooks/useProfile'
import { resizeImageToBlob } from '../../../utils/imageResize'
import { showToast } from '../../../utils/toast'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import type { GlowLevel } from '../../../types/achievement'
import { confirmDialog } from '../../../utils/confirmDialog'
import { formatDotDate } from '../../../utils/date'
import './ProfileHeader.css'

// 칭호 이름·소유자 이름 손글씨 — 아래 기도 수첩과 같은 서체(오기 전엔 Pretendard 폴백)
void ensureFontFamily('gaegu')

interface ProfileHeaderProps {
  username: string
  fullName: string
  avatarUrl?: string | null
  /** 예전 아바타 후광용 — 훈장 수첩에선 쓰지 않지만 호출부 계약은 유지한다 */
  glowLevel: GlowLevel
  /** 직분 — 관리자·교역자가 지정 (예: 장로). 이름 뒤에 붙는다 */
  churchTitle?: string | null
}

/**
 * 프로필 아이덴티티 — '명패'(2026-12-07, 시안 B).
 *
 * 장착 칭호 그림을 통째로 깔고(모바일 1:1, PC 5:2) 아랫단 어둠 위에 사람을 먼저 세운다:
 * 사진·이름을 크게, 칭호는 이름 아래 손글씨 한 줄, 희소성·받은 날은 한 문장.
 * 예전 '커버 무대 + 수여 훈장'은 훈장·등급 칩·희소성 막대·설명·소유자 상자가 가운데로 여섯 단
 * 쌓여 프로필인데 사람이 맨 아래로 밀렸다 — 훈장·설명은 칭호 도감(/garden)의 몫으로 넘겼다.
 * 사진 ✕·카메라·연필 세 단추는 '사진을 누르면 뜨는 메뉴' 하나로 합쳤다.
 * 숫자(포인트·스탯)는 아래 '나의 등불' 카드가 전담한다. 색 규칙은 ProfileHeader.css 머리말.
 */
const ProfileHeader = ({
  username,
  fullName,
  avatarUrl = null,
  churchTitle = null,
}: ProfileHeaderProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const uploadAvatar = useUploadAvatar()
  const deleteAvatar = useDeleteAvatar()
  const avatarBusy = uploadAvatar.isPending || deleteAvatar.isPending
  const backdropSrc = useTitleBackdropSrc()
  const backdropPosition = useTitleBackdropPosition()
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const { data: equipped } = useEquippedTitle()
  const text = equipped ? localizeTitle(equipped, language) : null
  const rarity = equipped?.rarity && equipped.rarity.member_count > 0 ? equipped.rarity : null
  const awardDate = equipped?.earned_at ? formatDotDate(equipped.earned_at) : ''
  const ownerName = fullName || username

  // 사진 메뉴 — 바깥을 누르거나 Esc 로 닫는다
  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 파일 재선택 허용
    if (!file || avatarBusy) return
    try {
      const resized = await resizeImageToBlob(file, 512)
      await uploadAvatar.mutateAsync(resized)
      showToast('프로필 사진을 등록했어요', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '사진 업로드에 실패했어요', 'error')
    }
  }

  const handleAvatarDelete = async () => {
    if (avatarBusy) return
    if (
      !(await confirmDialog({
        title: '프로필 사진 삭제',
        message: '프로필 사진을 삭제할까요?',
        description: '기본 아바타로 되돌아갑니다.',
        confirmText: '삭제',
        icon: 'delete_outline',
      }))
    )
      return
    try {
      await deleteAvatar.mutateAsync()
      showToast('프로필 사진을 삭제했어요', 'success')
    } catch {
      showToast('사진 삭제에 실패했어요', 'error')
    }
  }

  const pick = (run: () => void) => () => {
    setMenuOpen(false)
    run()
  }

  // 희소성·받은 날 한 문장 — "성도 49명 중 혼자 가진 칭호 · 2026.10.31"
  const rarityLine = rarity
    ? t(rarity.holder_count <= 1 ? 'phRarityAlone' : 'phRarityHeld')
        .replace('{m}', String(rarity.member_count))
        .replace('{h}', String(rarity.holder_count))
    : equipped?.category_label
  const meta = equipped ? [rarityLine, awardDate].filter(Boolean).join(' · ') : t('phEmptyLead')

  const hasArt = Boolean(equipped && backdropSrc)

  return (
    <section className={`ph ${hasArt ? '' : 'ph--plain'} ${equipped ? `ph--${equipped.tier}` : ''}`}>
      {/* 그림 — 그림 없는 칭호는 은은한 문양, 칭호 없음은 빈 밤 바탕 */}
      <div className="ph-art" aria-hidden>
        {hasArt ? (
          // prefetch.ts 가 진입 즉시 받아 둔 배너 — 캐시에 없더라도 LCP 후보라 우선순위를 올린다
          <img
            src={backdropSrc}
            alt=""
            draggable={false}
            fetchPriority="high"
            decoding="async"
            style={backdropPosition ? { objectPosition: backdropPosition } : undefined}
          />
        ) : equipped ? (
          <div className="ph-art__glyph">
            <TitleGlyph titleKey={equipped.key} fallback={equipped.icon} />
          </div>
        ) : null}
      </div>

      <div className="ph-plate">
        <div className="ph-avatar" ref={menuRef}>
          <button
            type="button"
            className="ph-avatar__pic"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={t('profileEdit')}
          >
            {avatarUrl ? <img src={avatarUrl} alt="" /> : <span aria-hidden>{ownerName.charAt(0).toUpperCase()}</span>}
          </button>
          <span className={`ph-avatar__cam material-icons-round ${avatarBusy ? 'animate-spin' : ''}`} aria-hidden>
            {avatarBusy ? 'autorenew' : 'photo_camera'}
          </span>
          {menuOpen && (
            <div className="ph-menu" role="menu">
              <button type="button" role="menuitem" disabled={avatarBusy} onClick={pick(() => fileInputRef.current?.click())}>
                <span className="material-icons-round" aria-hidden>photo_camera</span>
                {avatarUrl ? t('phAvatarChange') : t('phAvatarAdd')}
              </button>
              <button type="button" role="menuitem" onClick={pick(() => navigate('/account'))}>
                <span className="material-icons-round" aria-hidden>edit</span>
                {t('phNameEdit')}
              </button>
              {avatarUrl && (
                <button type="button" role="menuitem" className="is-quiet" disabled={avatarBusy} onClick={pick(handleAvatarDelete)}>
                  <span className="material-icons-round" aria-hidden>delete_outline</span>
                  {t('phAvatarDelete')}
                </button>
              )}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleAvatarFile}
          />
        </div>

        <div className="ph-who">
          <h2 className="ph-name">
            {ownerName}
            {churchTitle && <small>{churchTitle}</small>}
          </h2>
          {equipped && text && (
            <p className="ph-title">
              <TitleGlyph titleKey={equipped.key} fallback={equipped.icon} className="ph-title__glyph" />
              <span>{text.name}</span>
            </p>
          )}
          <p className="ph-meta">{meta}</p>
        </div>

        <button type="button" onClick={() => navigate('/garden')} className="ph-change">
          {equipped ? t('phChangeTitle') : t('phPickTitle')} ›
        </button>
      </div>
    </section>
  )
}

export default ProfileHeader
