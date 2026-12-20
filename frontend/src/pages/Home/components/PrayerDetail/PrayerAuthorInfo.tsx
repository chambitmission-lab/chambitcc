// 작성자 정보 컴포넌트
// 번역 버튼은 이 줄 오른쪽에 — 제목 줄에 두면 긴 제목이 버튼을 피해 꺾이고
// 번역 시 제목 길이 변화로 버튼이 튄다. "번역" 라벨이 붙은 필 버튼이라
// 작성자 국적으로 오인될 여지도 없다.
import type { CSSProperties } from 'react'
import LangFlag from '../../../../components/common/LangFlag'
import { getLanguageName } from '../../../../utils/languageFlags'
import { useLanguage } from '../../../../contexts/LanguageContext'
// 피드 카드와 동일한 아바타 스타일(feed-avatar/anon-avatar) — 목록↔상세 일관성
import { PastorIcon } from '../EmotionIcons'
import { glowHaloVars } from '../../../../components/common/glowHalo'
import '../PrayerArticle/PrayerHeader.css'
import type { PrayerEmotion } from '../../../../types/prayer'

// 감정 태그 이름 — PrayerComposer MOODS 와 같은 낱말(작성 시트 청크를 끌어오지 않으려고 여기 둔다)
const EMOTION_LABEL: Record<PrayerEmotion, [ko: string, en: string]> = {
  tired: ['지침', 'Weary'],
  anxious: ['불안', 'Anxious'],
  grateful: ['감사', 'Grateful'],
  sad: ['슬픔', 'Sad'],
  lonely: ['외로움', 'Lonely'],
  angry: ['분노', 'Angry'],
  hopeful: ['소망', 'Hopeful'],
  confused: ['혼란', 'Lost'],
}

interface PrayerAuthorInfoProps {
  prayerId: number
  displayName: string
  avatarUrl?: string | null
  /** 작성자 등불 레벨(0~10) — 피드와 같은 고정 후광 */
  glowLevel?: number
  timeAgo: string
  isOwner: boolean
  isPrivate?: boolean
  sharedWithPastor?: boolean
  hasTranslation: boolean
  showTranslation: boolean
  nextLanguage: string
  onTranslationToggle: () => void
  /** 감정 태그 — 이름 옆 작은 칩 */
  emotion?: PrayerEmotion | null
  /** 모달 머리(제목 띠 자리)에 앉을 때 — 아래 여백 없이 */
  inHeader?: boolean
}

const PrayerAuthorInfo = ({
  prayerId,
  displayName,
  avatarUrl = null,
  glowLevel = 0,
  timeAgo,
  isOwner,
  isPrivate = false,
  sharedWithPastor = false,
  hasTranslation,
  showTranslation,
  nextLanguage,
  onTranslationToggle,
  emotion = null,
  inHeader = false,
}: PrayerAuthorInfoProps) => {
  const { t, language } = useLanguage()
  const emotionLabel = emotion && EMOTION_LABEL[emotion] ? EMOTION_LABEL[emotion][language === 'ko' ? 0 : 1] : null
  // 익명 기도는 아바타를 튀지 않게(뉴트럴) 처리 — 브랜드 색 미사용
  const isAnonymous = displayName === '익명' || displayName === 'Anonymous'
  // 익명 표시 이름 — "익명" 대신 마 6:6의 골방 기도자 (데이터 값은 그대로 둔다)
  const shownName = isAnonymous ? t('anonymousDisplayName') : displayName
  // 익명 아바타 링 컬러 — 피드와 같은 공식(id 기반 골든앵글)이라 목록↔상세 색이 일치
  const anonRing = `hsl(${Math.round((prayerId * 137.508) % 360)} 62% 58%)`
  const halo = isAnonymous ? undefined : glowHaloVars(glowLevel)
  return (
    <div className={`pd-author flex items-center justify-between gap-3 min-w-0 ${inHeader ? 'flex-1' : 'mb-6'}`}>
      <div className="flex items-center gap-3 min-w-0">
        {/* 피드 PrayerHeader와 동일한 아바타 — 화면 간 일관성 */}
        <div className={halo ? 'glow-halo' : 'shrink-0'} style={halo}>
          {isAnonymous ? (
            <div
              className="anon-avatar w-9 h-9 lg:w-[calc(40px*var(--fs,1))] lg:h-[calc(40px*var(--fs,1))] rounded-full bg-gray-100 dark:bg-white/[0.06] flex items-center justify-center text-gray-400 dark:text-gray-500"
              style={{ '--anon-ring': anonRing } as CSSProperties}
            >
              <span className="material-icons-outlined text-[18px] lg:text-[length:calc(20px*var(--fs,1))]">person</span>
            </div>
          ) : avatarUrl ? (
            <span className="feed-avatar">
              <img src={avatarUrl} alt="" className="feed-avatar-img" />
            </span>
          ) : (
            <div className="w-9 h-9 lg:w-[calc(40px*var(--fs,1))] lg:h-[calc(40px*var(--fs,1))] rounded-full brand-gradient flex items-center justify-center text-xs lg:text-[length:calc(14px*var(--fs,1))] font-bold shadow-[0_2px_10px_var(--brand-glow)]">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex flex-col min-w-0">
          <p className={`text-sm lg:text-[length:calc(16px*var(--fs,1))] leading-none mb-1 lg:mb-1.5 flex items-center gap-1.5 ${
            isAnonymous
              ? 'font-medium text-gray-500 dark:text-gray-400 lg:text-gray-600 dark:lg:text-gray-300'
              : 'font-semibold text-ink-strong'
          }`}>
            <span className="truncate">{shownName}</span>
            {sharedWithPastor ? (
              <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--brand-soft-strong)] text-[10px] lg:text-[length:calc(12px*var(--fs,1))] lg:px-2 lg:py-1 font-bold leading-none text-[var(--brand)] lg:[&>svg]:w-[calc(13px*var(--fs,1))] lg:[&>svg]:h-[calc(13px*var(--fs,1))]">
                <PastorIcon size={11} />
                {t('pastorPrayerBadge')}
              </span>
            ) : isPrivate ? (
              <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--brand-soft-strong)] text-[10px] lg:text-[length:calc(12px*var(--fs,1))] lg:px-2 lg:py-1 font-bold leading-none text-[var(--brand)]">
                <span className="material-icons-outlined text-[11px] lg:text-[length:calc(13px*var(--fs,1))] leading-none">lock</span>
                {t('privatePrayerBadge')}
              </span>
            ) : isOwner && (
              <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-[var(--brand-soft-strong)] text-[10px] lg:text-[length:calc(12px*var(--fs,1))] lg:px-2 lg:py-1 font-bold leading-none text-[var(--brand)]">
                {t('pdMyPrayer')}
              </span>
            )}
            {emotionLabel && (
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[10.5px] lg:text-[length:calc(12.5px*var(--fs,1))] lg:px-2.5 lg:py-1 font-semibold leading-none text-[var(--brand)]">
                {emotionLabel}
              </span>
            )}
          </p>
          <p className="text-[11px] lg:text-[length:calc(13.5px*var(--fs,1))] text-gray-500 dark:text-gray-400">{timeAgo}</p>
        </div>
      </div>

      {hasTranslation && (
        <button
          onClick={onTranslationToggle}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-light dark:bg-white/[0.05] border border-border-light dark:border-white/[0.08] rounded-full text-xs lg:text-[length:calc(14px*var(--fs,1))] lg:px-3.5 lg:py-2 font-semibold text-gray-700 dark:text-gray-300 hover:bg-[var(--brand-soft)] transition-colors duration-300"
          aria-label={
            showTranslation ? t('pdShowOriginal') : t('pdTranslateTo').replace('{lang}', getLanguageName(nextLanguage))
          }
        >
          <LangFlag code={nextLanguage} className="rounded-[2px]" />
          <span>{showTranslation ? t('pdShowOriginal') : t('pdTranslate')}</span>
        </button>
      )}
    </div>
  )
}

export default PrayerAuthorInfo
