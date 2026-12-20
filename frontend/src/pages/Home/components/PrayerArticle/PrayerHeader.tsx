import { useState, type CSSProperties } from 'react'
import type { GroupColorTheme } from '../../../../utils/groupColors'
import { useLanguage } from '../../../../contexts/LanguageContext'
import AvatarZoomModal from '../../../../components/AvatarZoomModal'
import { glowHaloVars } from '../../../../components/common/glowHalo'
import { PastorIcon } from '../EmotionIcons'
import './PrayerHeader.css'

interface PrayerHeaderProps {
  prayerId: number
  displayName: string
  avatarUrl?: string | null
  /** 작성자 등불 레벨(0~10) — 1 이상이면 사진 둘레 고정 후광 */
  glowLevel?: number
  timeAgo: string
  groupName?: string
  /** 그룹 방 안 피드처럼 모든 카드가 같은 그룹이면 이름은 숨긴다 (색 정체성은 유지) */
  showGroupName?: boolean
  colorTheme: GroupColorTheme
  /** 나만 보는 기도 — 이름 옆에 자물쇠 칩 */
  isPrivate?: boolean
  /** 목사님과 함께 — 자물쇠 대신 목양 칩 (작성자·목회자에게만 내려오는 카드) */
  sharedWithPastor?: boolean
}

const PrayerHeader = ({
  prayerId,
  displayName,
  avatarUrl = null,
  glowLevel = 0,
  timeAgo,
  groupName,
  showGroupName = true,
  colorTheme,
  isPrivate = false,
  sharedWithPastor = false,
}: PrayerHeaderProps) => {
  const { t } = useLanguage()
  const [showAvatarZoom, setShowAvatarZoom] = useState(false)
  // 익명 기도는 아바타를 튀지 않게(뉴트럴) 처리 — 브랜드/그룹 색 미사용
  const isAnonymous = displayName === '익명' || displayName === 'Anonymous'
  // 익명 표시 이름 — "익명" 대신 마 6:6의 골방 기도자 (데이터 값은 그대로 둔다)
  const shownName = isAnonymous ? t('anonymousDisplayName') : displayName
  // 익명 아바타 링 컬러 — 기도별로 고정되도록 id 기반, 골든앵글로 색상 분산
  const anonRing = `hsl(${Math.round((prayerId * 137.508) % 360)} 62% 58%)`
  // 그룹이 없으면 기존 브랜드 스타일 사용
  const useGroupColor = !!groupName && !isAnonymous
  // 등불 후광 — 익명이면 서버가 0 을 내리지만 한 번 더 막는다
  const halo = isAnonymous ? undefined : glowHaloVars(glowLevel)

  // 인스타그램 피드 헤더 벤치마크 — "이름 · 시간" 한 줄 메타.
  // 아바타는 굵은 링 대신 1px 헤어라인 + 숨 쉬는 후광(PrayerHeader.css)으로
  // 은은하게 주인공 스포트라이트를 준다. 그룹 기도는 그룹 컬러 후광.
  return (
    <>
    <div className="px-4 py-2.5 lg:py-3 flex items-center justify-between">
      <div className="flex items-center gap-2.5 lg:gap-3 min-w-0">
        <div className={halo ? 'glow-halo' : 'shrink-0'} style={halo}>
          {isAnonymous ? (
            <div
              className="anon-avatar w-9 h-9 lg:w-[calc(40px*var(--fs,1))] lg:h-[calc(40px*var(--fs,1))] rounded-full bg-gray-100 dark:bg-white/[0.06] flex items-center justify-center text-gray-400 dark:text-gray-500"
              style={{ '--anon-ring': anonRing } as CSSProperties}
            >
              <span className="material-icons-outlined text-[18px] lg:text-[length:calc(20px*var(--fs,1))]">person</span>
            </div>
          ) : avatarUrl ? (
            // 실제 업로드 사진만 탭하면 확대(인스타그램식). 카드 전체 클릭
            // (상세 이동)과 겹치므로 전파를 막고 라이트박스를 연다.
            <span
              className="feed-avatar cursor-zoom-in"
              role="button"
              tabIndex={0}
              aria-label={`${shownName} 프로필 사진 보기`}
              onClick={(e) => {
                e.stopPropagation()
                setShowAvatarZoom(true)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  e.stopPropagation()
                  setShowAvatarZoom(true)
                }
              }}
              style={
                useGroupColor
                  ? ({ '--avatar-glow': colorTheme.glow } as CSSProperties)
                  : undefined
              }
            >
              <img
                src={avatarUrl}
                alt=""
                loading="lazy"
                className="feed-avatar-img"
              />
            </span>
          ) : useGroupColor ? (
            <div
              className="w-9 h-9 lg:w-[calc(40px*var(--fs,1))] lg:h-[calc(40px*var(--fs,1))] rounded-full backdrop-blur-md border-2 flex items-center justify-center text-xs lg:text-[length:calc(14px*var(--fs,1))] font-bold"
              style={{
                background: colorTheme.gradient,
                borderColor: colorTheme.primary,
                boxShadow: colorTheme.shadow,
                color: '#5D4E37'
              }}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
          ) : (
            <div className="w-9 h-9 lg:w-[calc(40px*var(--fs,1))] lg:h-[calc(40px*var(--fs,1))] rounded-full brand-gradient flex items-center justify-center text-xs lg:text-[length:calc(14px*var(--fs,1))] font-bold shadow-[0_2px_10px_var(--brand-glow)]">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className={`text-[13.5px] lg:text-[length:calc(15.5px*var(--fs,1))] tracking-[-0.015em] truncate ${
            isAnonymous
              ? 'font-medium text-gray-500 dark:text-gray-400 lg:text-gray-600 dark:lg:text-gray-300'
              : 'font-semibold text-ink-strong'
          }`}>
            {shownName}
          </span>
          <span className="text-[11.5px] text-gray-400 dark:text-gray-500 shrink-0 lg:text-[length:calc(13.5px*var(--fs,1))] lg:text-gray-500 dark:lg:text-gray-400">
            · {timeAgo}
          </span>
          {groupName && showGroupName && (
            <span
              className="text-[11.5px] lg:text-[length:calc(13.5px*var(--fs,1))] font-semibold truncate"
              style={{ color: colorTheme.accent }}
            >
              · {groupName}
            </span>
          )}
          {sharedWithPastor ? (
            <span className="shrink-0 self-center inline-flex items-center gap-0.5 px-1.5 py-0.5 lg:px-2 lg:py-1 rounded-full bg-[var(--brand-soft-strong)] text-[10px] lg:text-[length:calc(12px*var(--fs,1))] font-bold leading-none text-[var(--brand)] lg:[&>svg]:w-[calc(13px*var(--fs,1))] lg:[&>svg]:h-[calc(13px*var(--fs,1))]">
              <PastorIcon size={11} />
              {t('pastorPrayerBadge')}
            </span>
          ) : isPrivate && (
            <span className="shrink-0 self-center inline-flex items-center gap-0.5 px-1.5 py-0.5 lg:px-2 lg:py-1 rounded-full bg-[var(--brand-soft-strong)] text-[10px] lg:text-[length:calc(12px*var(--fs,1))] font-bold leading-none text-[var(--brand)] lg:[&>svg]:w-[calc(13px*var(--fs,1))] lg:[&>svg]:h-[calc(13px*var(--fs,1))]">
              <span className="material-icons-outlined text-[11px] lg:text-[length:calc(13px*var(--fs,1))] leading-none">lock</span>
              {t('privatePrayerBadge')}
            </span>
          )}
        </div>
      </div>
    </div>

    {showAvatarZoom && avatarUrl && (
      <AvatarZoomModal
        src={avatarUrl}
        name={shownName}
        glowLevel={halo ? glowLevel : 0}
        onClose={() => setShowAvatarZoom(false)}
      />
    )}
   </>
  )
}

export default PrayerHeader
