// 기도제목 카드 한 장 — 교회가 연말에 나눠 주는 종이 카드 모양 그대로(제목 띠 · 주제 말씀 · 교구/지구/구역 · 이름 · 1~4 · 기타).
// 성도 작성 화면·교역자 대리 등록(편집)과 교역자 상세(읽기)가 같은 종이를 쓴다.
import { useId } from 'react'
import type { PrayerCardCampaign, PrayerCardContent } from '../../api/prayerCard'
import { useLanguage } from '../../contexts/LanguageContext'
import { campaignTitle, ITEM_KEYS } from './prayerCardUtils'

const lineInput =
  'w-full min-w-0 bg-transparent border-0 border-b border-gray-300 dark:border-white/20 px-1 py-1.5 text-[15px] text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-brand transition-colors'

const PlaceField = ({
  label,
  value,
  readOnly,
  onChange,
}: {
  label: string
  value: string | null
  readOnly: boolean
  onChange: (v: string) => void
}) => (
  <label className="flex items-end gap-1.5 min-w-0 flex-1">
    {readOnly ? (
      <span className="flex-1 min-w-0 min-h-[34px] border-b border-gray-300 dark:border-white/20 px-1 py-1.5 text-center text-[15px] text-ink-strong truncate">
        {value}
      </span>
    ) : (
      <input className={`${lineInput} text-center`} value={value ?? ''} maxLength={30} onChange={(e) => onChange(e.target.value)} />
    )}
    <span className="shrink-0 pb-1.5 text-[13px] font-semibold text-gray-600 dark:text-white/60">{label}</span>
  </label>
)

interface Props {
  campaign: Pick<PrayerCardCampaign, 'year' | 'title' | 'theme_text' | 'theme_ref' | 'guide'>
  value: PrayerCardContent
  onChange?: (next: PrayerCardContent) => void
  /** 읽기 전용 — 교역자 상세 */
  readOnly?: boolean
}

const PrayerCardPaper = ({ campaign, value, onChange, readOnly = false }: Props) => {
  const uid = useId()
  const { t, language } = useLanguage()
  const set = <K extends keyof PrayerCardContent>(key: K, v: PrayerCardContent[K]) => onChange?.({ ...value, [key]: v })
  const rows: { key: (typeof ITEM_KEYS)[number] | 'etc'; label: string }[] = [
    ...ITEM_KEYS.map((k, i) => ({ key: k, label: String(i + 1) })),
    { key: 'etc', label: t('pcEtc') },
  ]

  return (
    <article className="rounded-2xl overflow-hidden bg-white dark:bg-card-dark border border-gray-200 dark:border-white/[0.08] shadow-sm">
      {/* 제목 띠 */}
      <header className="bg-[#4a4f5a] dark:bg-white/[0.08] px-5 py-3.5 text-center">
        <h2 className="text-[20px] lg:text-[24px] font-extrabold text-white tracking-[-0.02em]">{campaignTitle(campaign, language, t('pcYearTitle'))}</h2>
      </header>

      <div className="px-5 pt-4 pb-5 space-y-4">
        {campaign.theme_text ? (
          <p className="text-center text-[15px] lg:text-[17px] font-bold text-ink-strong leading-snug break-keep [text-wrap:balance]">
            “{campaign.theme_text}”
            {campaign.theme_ref ? (
              <span className="ml-1 inline-block whitespace-nowrap text-[11.5px] font-medium text-gray-500 dark:text-white/50 align-middle">({campaign.theme_ref})</span>
            ) : null}
          </p>
        ) : null}

        {/* 교구 · 지구 · 구역 / 이름 */}
        <div className="space-y-2.5">
          <div className="flex gap-3">
            <PlaceField label={t('pcParish')} value={value.parish} readOnly={readOnly} onChange={(v) => set('parish', v)} />
            <PlaceField label={t('pcZone')} value={value.zone} readOnly={readOnly} onChange={(v) => set('zone', v)} />
            <PlaceField label={t('pcCell')} value={value.cell} readOnly={readOnly} onChange={(v) => set('cell', v)} />
          </div>
          <label className="flex items-end gap-2">
            <span className="shrink-0 pb-1.5 text-[13px] font-semibold text-gray-600 dark:text-white/60">{t('pcName')}</span>
            {readOnly ? (
              <span className="flex-1 border-b border-gray-300 dark:border-white/20 px-1 py-1.5 text-[15px] font-bold text-ink-strong">
                {value.name}
              </span>
            ) : (
              <input
                className={`${lineInput} font-bold`}
                value={value.name}
                maxLength={50}
                placeholder={t('pcNamePlaceholder')}
                onChange={(e) => set('name', e.target.value)}
              />
            )}
          </label>
        </div>

        {campaign.guide ? (
          <p className="text-[12.5px] text-gray-600 dark:text-white/60 leading-relaxed whitespace-pre-line break-keep [text-wrap:pretty]">※ {campaign.guide}</p>
        ) : null}

        {/* 기도제목 표 */}
        <div className="rounded-xl overflow-hidden border border-gray-300 dark:border-white/15">
          <div className="bg-[#4a4f5a] dark:bg-white/[0.08] py-2 text-center text-[14px] font-bold text-white">{t('pcYearItems').replace('{year}', String(campaign.year))}</div>
          {rows.map(({ key, label }) => {
            const text = value[key]
            const id = `${uid}-${key}`
            return (
              <div key={key} className="flex border-t border-gray-300 dark:border-white/15">
                <label
                  htmlFor={id}
                  className="shrink-0 w-11 flex items-center justify-center bg-gray-100 dark:bg-white/[0.05] text-[15px] font-bold text-gray-600 dark:text-white/65 border-r border-gray-300 dark:border-white/15"
                >
                  {key === 'etc' ? <span className="whitespace-nowrap text-[13.5px] tracking-[-0.02em]">{label}</span> : label}
                </label>
                {readOnly ? (
                  <p className="flex-1 min-h-[64px] px-3.5 py-3 text-[14.5px] text-ink-strong leading-relaxed whitespace-pre-wrap break-words">
                    {text?.trim() ? text : <span className="text-gray-400 dark:text-white/30">—</span>}
                  </p>
                ) : (
                  <textarea
                    id={id}
                    rows={key === 'etc' ? 3 : 2}
                    maxLength={2000}
                    value={text ?? ''}
                    placeholder={key === 'etc' ? t('pcEtcPlaceholder') : ''}
                    onChange={(e) => set(key, e.target.value)}
                    className="flex-1 min-w-0 resize-y min-h-[64px] px-3.5 py-3 bg-transparent text-[14.5px] text-ink-strong leading-relaxed placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:bg-[var(--brand-soft)] transition-colors"
                  />
                )}
              </div>
            )
          })}
        </div>

        {/* 심방 원함 */}
        {readOnly ? (
          value.wants_visit ? (
            <p className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--brand-soft)] text-brand text-[13px] font-bold">
              <span className="material-icons-outlined text-[16px]">home</span>{t('pcWantsVisit')}
            </p>
          ) : null
        ) : (
          <label className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl border border-gray-200 dark:border-white/10 cursor-pointer has-[:checked]:border-brand has-[:checked]:bg-[var(--brand-soft)] transition-colors">
            <input
              type="checkbox"
              checked={value.wants_visit}
              onChange={(e) => set('wants_visit', e.target.checked)}
              className="w-5 h-5 accent-[var(--brand)]"
            />
            <span className="text-[14px] font-semibold text-ink-strong">{t('pcWantsVisit')}</span>
          </label>
        )}
      </div>
    </article>
  )
}

export default PrayerCardPaper
