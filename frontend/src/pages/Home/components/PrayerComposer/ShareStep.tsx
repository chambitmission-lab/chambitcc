// 기도제목 나누기 2단계 — "이렇게 올라가요" 미리보기를 보며 누구와·이름·마음을 고른다.
// 판정(누가 보는 글인가)과 문구는 본체가 정해 내려 주고, 여기는 그리기만 한다.
import type { CSSProperties } from 'react'
import { useLanguage } from '../../../../contexts/LanguageContext'
import type { PrayerEmotion } from '../../../../types/prayer'
import { ClosetIcon, LockIcon } from './composerIcons'
import { EMOTIONS, type EmotionMeta } from './composerCopy'

export interface AudienceOption {
  key: string
  label: string
  sub: string
  active: boolean
  pick: () => void
}

interface ShareStepProps {
  title: string
  content: string
  audienceOptions: AudienceOption[]
  /** 고른 공개 범위의 key·이름 — 목록에 없는 기도방(아직 불러오는 중)이면 비어 있다 */
  selectedKey?: string
  audienceLabel?: string
  /** 미리보기 아래 한 줄 — 이 글을 누가 보게 되는지 */
  notice: string
  /** 나만 보기 */
  onlyMe: boolean
  /** 목사님과 함께 */
  sharedWithPastor: boolean
  /** 성도에게는 없는 글(나만 보기·목사님과 함께) */
  secret: boolean
  isAnonymous: boolean
  setIsAnonymous: (next: boolean) => void
  emotion: PrayerEmotion | null
  setEmotion: (next: PrayerEmotion | null) => void
  meta: EmotionMeta | null
  accent: string
  isLoggedIn: boolean
  avatarUrl?: string | null
  previewName: string
  anonymousName: string
}

export const ShareStep = ({
  title,
  content,
  audienceOptions,
  selectedKey,
  audienceLabel,
  notice,
  onlyMe,
  sharedWithPastor,
  secret,
  isAnonymous,
  setIsAnonymous,
  emotion,
  setEmotion,
  meta,
  accent,
  isLoggedIn,
  avatarUrl,
  previewName,
  anonymousName,
}: ShareStepProps) => {
  const { t, language } = useLanguage()
  const ko = language === 'ko'

  return (
    <section className="pc2-step flex-1 px-5 lg:px-14 pt-2 lg:pt-3 lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-12">
      {/* 미리보기 */}
      <div className="min-w-0">
        <p className="pc-jua text-[14px] lg:text-[16px] text-ink-muted mb-2 lg:mb-3">
          {ko ? '이렇게 올라가요' : 'How it will look'}
        </p>
        <article
          className="rounded-[20px] lg:rounded-[22px] border p-4 lg:p-6 bg-[var(--surface)] shadow-[0_10px_30px_-16px_rgba(25,23,34,0.35)] transition-colors"
          style={{ borderColor: meta ? `color-mix(in srgb, ${accent} 35%, var(--card-border))` : 'var(--card-border)' }}
        >
          <div className="flex items-center gap-3">
            {onlyMe || isAnonymous || !avatarUrl ? (
              <span
                className="shrink-0 w-10 h-10 lg:w-12 lg:h-12 rounded-full flex items-center justify-center text-[16px] lg:text-[19px] font-bold"
                style={{
                  background: onlyMe ? 'var(--brand-soft-strong)' : isAnonymous ? 'var(--surface-container-high)' : 'var(--brand)',
                  color: onlyMe ? 'var(--brand)' : isAnonymous ? 'var(--text-muted)' : 'var(--on-brand)',
                }}
              >
                {onlyMe ? <LockIcon size={18} /> : isAnonymous ? <ClosetIcon size={18} /> : previewName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <img src={avatarUrl} alt="" className="shrink-0 w-10 h-10 lg:w-12 lg:h-12 rounded-full object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p key={onlyMe ? 'me' : previewName} className="thanks-swap pc-jua truncate text-[16px] lg:text-[19px] text-ink-strong">
                {onlyMe ? t('privatePrayerPreviewName') : previewName}
              </p>
              <p className="text-[12px] lg:text-[14px] text-ink-muted">
                {ko ? '방금' : 'just now'} · {audienceLabel}
              </p>
            </div>
            {meta && (
              <span
                key={meta.key}
                className="thanks-swap pc-jua shrink-0 px-2.5 py-1 rounded-full text-[13px] lg:text-[15px]"
                style={{ color: accent, background: `color-mix(in srgb, ${accent} 12%, transparent)` }}
              >
                {ko ? meta.label : meta.labelEn}
              </span>
            )}
          </div>
          {title.trim() && (
            <p className="mt-3 lg:mt-4 text-[15.5px] lg:text-[19px] font-bold leading-snug text-ink-strong break-words line-clamp-1">{title}</p>
          )}
          <p className={`${title.trim() ? 'mt-1' : 'mt-3 lg:mt-4'} text-[15px] lg:text-[17.5px] leading-[1.7] text-ink-body break-keep break-words whitespace-pre-wrap line-clamp-4 lg:line-clamp-6`}>
            {content}
          </p>
        </article>
        <p
          key={`${selectedKey}-${isAnonymous}`}
          className="thanks-swap mt-3 lg:mt-4 text-[13px] lg:text-[15.5px] leading-snug"
          style={{ color: secret ? 'var(--brand)' : 'var(--text-muted)' }}
        >
          {notice}
        </p>
      </div>

      {/* 고르기 */}
      <div className="min-w-0 pt-6 lg:pt-0 pb-2">
        <p className="pc-jua text-[14px] lg:text-[16px] text-ink-muted">{t('prayerVisibilityLabel')}</p>
        <div className="mt-1 lg:mt-2 flex flex-col" role="radiogroup" aria-label={t('prayerVisibilityLabel')}>
          {audienceOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={opt.active}
              onClick={opt.pick}
              className={`pc2-aud${opt.active ? ' on' : ''}`}
            >
              <b className="pc-jua">{opt.label}</b>
              <small className="pc-jua">{opt.sub}</small>
            </button>
          ))}
        </div>

        {/* 이름 숨기기 — 남에게 보이는 기도일 때만(목사님께도 가릴 수 있다). 지금 상태를 글로 함께 보여 준다 */}
        {isLoggedIn && !onlyMe ? (
          <label className="pc2-anon">
            <span className="min-w-0 flex-1">
              <b className="pc-jua">{ko ? '이름 숨기기' : 'Hide my name'}</b>
              <small key={String(isAnonymous)} className="thanks-swap pc-jua">
                {isAnonymous
                  ? sharedWithPastor
                    ? ko ? '목사님께도 이름이 가려져요' : 'Hidden even from the pastor'
                    : ko ? "지금은 '골방 기도자'로 올라가요" : `Posting as "${anonymousName}"`
                  : sharedWithPastor
                    ? ko ? '목사님께는 내 이름이 보여요' : 'The pastor will see your name'
                    : ko ? '지금은 내 이름이 보여요' : 'Your name is shown'}
              </small>
            </span>
            <em className={`pc-jua${isAnonymous ? ' on' : ''}`}>
              {isAnonymous ? (ko ? '숨김' : 'Hidden') : (ko ? '보임' : 'Shown')}
            </em>
            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
            <i className="pc2-switch" aria-hidden="true" />
          </label>
        ) : onlyMe ? (
          <p className="pc2-skip pc-jua">
            {ko ? '나만 보는 기도라 이름은 따로 정하지 않아도 돼요' : 'Only you can see this, so no name needed'}
          </p>
        ) : null}

        {/* 지금 마음 — 낱말 한 줄. 고르면 그 마음 색 글씨로 */}
        <div className="mt-5 lg:mt-7 flex items-baseline justify-between">
          <p className="pc-jua text-[14px] lg:text-[16px] text-ink-muted">{ko ? '지금 마음' : 'Your heart now'}</p>
          <p className="text-[12px] lg:text-[14px] text-ink-muted">{ko ? '골라도 되고 안 골라도 돼요' : 'optional'}</p>
        </div>
        <div className="pc2-moods mt-2">
          {EMOTIONS.map((item, i) => {
            const active = emotion === item.key
            return (
              <span key={item.key}>
                {i > 0 && <i aria-hidden="true">·</i>}
                <button
                  type="button"
                  onClick={() => setEmotion(active ? null : item.key)}
                  aria-pressed={active}
                  className={`pc-jua${active ? ' on' : ''}`}
                  style={{ '--hue': item.hue } as CSSProperties}
                >
                  {ko ? item.label : item.labelEn}
                </button>
              </span>
            )
          })}
        </div>
        <p
          key={emotion ?? 'none'}
          className="thanks-swap mt-2 text-[12.5px] lg:text-[15px] leading-snug"
          style={{ color: meta ? accent : 'var(--text-muted)' }}
        >
          {meta
            ? ko ? meta.hint : meta.hintEn
            : ko ? '골라두면 주간 기도 스토리에 마음의 흐름이 담겨요' : 'Pick one — it shapes your weekly prayer story'}
        </p>
      </div>
    </section>
  )
}
