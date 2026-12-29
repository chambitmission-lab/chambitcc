// 베타(config/site.mjs)의 '이번 주 기도' 카드 — 예배당 사진·공동 목표 300번(PrayerStatsWidget) 대신 등불 일곱 개.
// 사람이 적은 동안에도 비어 보이지 않게, 채울 숫자가 아니라 "기도한 날"을 보여 준다. 어느 카드를 그릴지는 HomeRightRail 이 고른다.

import artLight from '../../../../assets/situation-moods/anxious-light-sm.webp'
import artDark from '../../../../assets/situation-moods/anxious-dark-sm.webp'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { useTheme } from '../../../../contexts/ThemeContext'
import { useThemeArt } from '../../../../hooks/useThemeArt'
import { pairSrc, type ThemePair } from '../../../../utils/themeAssets'
import { useWeeklyPrayerStats } from './queries'
import { lampDays, type LampDay } from './weekLamps'
import './weekLamps.css'

const LAMP_ART: ThemePair = { light: artLight, dark: artDark }
const DOW_KO = ['월', '화', '수', '목', '금', '토', '일']
const DOW_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const Lamp = ({ state }: { state: LampDay['state'] }) => (
  <svg className={`wl-lamp is-${state}`} viewBox="0 0 24 34" width="24" height="34" aria-hidden>
    <path d="M8.5 6.5a3.5 3.5 0 0 1 7 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M7 10.5 9 7h6l2 3.5Z" fill="currentColor" />
    <rect className="wl-glass" x="6.8" y="11.5" width="10.4" height="14.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
    {state === 'lit' && <path className="wl-flame" d="M12 14.2c2 2.4 3 4 3 5.8a3 3 0 0 1-6 0c0-1.8 1-3.4 3-5.8Z" />}
    <rect x="5.5" y="27" width="13" height="2.6" rx="1.3" fill="currentColor" />
  </svg>
)

const WeekLampsWidget = () => {
  const { t, language } = useLanguage()
  const { theme } = useTheme()
  const artReady = useThemeArt(LAMP_ART)
  const { data } = useWeeklyPrayerStats()
  const ko = language !== 'en'

  const days = data?.daily?.length === 7 ? lampDays(data.daily, (new Date().getDay() + 6) % 7) : []
  const lit = days.filter((d) => d.state === 'lit').length
  const today = days.find((d) => d.isToday)

  const [lead, main] =
    lit === 0
      ? ko ? ['새 한 주가 열렸어요', '첫 등불을 켜 주세요'] : ['A new week has begun', 'Light the first lamp']
      : lit === 7
        ? ko ? ['이번 주 등불이', '모두 켜졌어요'] : ['This week,', 'every lamp is lit']
        : ko ? ['이번 주 등불', `${lit}개가 켜졌어요`] : ['This week,', lit === 1 ? '1 lamp is lit' : `${lit} lamps are lit`]

  const todayLine = today?.count
    ? ko ? `오늘은 기도 ${today.count.toLocaleString()}번이 등불을 밝혔어요` : `Lit today by ${today.count.toLocaleString()} ${today.count === 1 ? 'prayer' : 'prayers'}`
    : ko ? '오늘 한 사람이 기도하면 불이 켜져요' : "One prayer lights today's lamp"

  // 0 은 보이지 않는다 — 숫자가 생긴 칸만
  const stats = [
    { label: t('homeRailStatToday'), value: data?.prayers_today ?? 0 },
    { label: t('homeRailStatWeek'), value: data?.prayers_week ?? 0 },
    { label: t('homeRailStatAnswered'), value: data?.answered_week ?? 0 },
  ].filter((s) => s.value > 0)

  return (
    <section className="px-4 pt-3">
      <div className="feed-card overflow-hidden rounded-2xl">
        <div className="wl-art">
          <div className={`wl-art-img${artReady ? ' is-loaded' : ''}`} style={{ backgroundImage: `url(${pairSrc(LAMP_ART, theme)})` }} aria-hidden />
          <div className="absolute inset-x-4 top-3.5 z-[2]">
            <p className="text-[11.5px] font-bold text-[var(--text-body)]">{t('homeRailPrayerWeekTitle')}</p>
            <h3 className="mt-1.5 text-[20px] font-bold leading-[1.38] tracking-[-0.035em] text-ink-strong">
              {lead}
              <br />
              <strong className="wl-main font-extrabold">{main}</strong>
            </h3>
          </div>
        </div>
        <div className="px-4 pb-4 pt-2">
          {days.length > 0 && (
            <>
              <ul className="grid grid-cols-7">
                {days.map((d, i) => {
                  const label = (ko ? DOW_KO : DOW_EN)[i]
                  return (
                    <li key={d.date} className="flex flex-col items-center gap-1.5">
                      <Lamp state={d.state} />
                      <span className={`text-[11px] ${d.isToday ? 'font-extrabold text-ink-strong' : 'font-semibold text-[var(--text-muted)]'}`}>
                        {d.isToday ? t('homeRailToday') : label}
                      </span>
                      {d.state !== 'future' && (
                        <span className="sr-only">{d.state === 'lit' ? (ko ? '등불 켜짐' : 'lit') : (ko ? '꺼짐' : 'not lit')}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
              <p className="mt-3.5 text-center text-[13px] font-semibold text-[var(--text-body)]">{todayLine}</p>
            </>
          )}
          {stats.length > 0 && (
            <div className="mt-3.5 flex border-t border-[var(--card-border)] pt-3">
              {stats.map((s) => (
                <div key={s.label} className="min-w-0 flex-1 text-center">
                  <p className="truncate px-1 text-[11px] font-semibold text-[var(--text-muted)]">{s.label}</p>
                  <p className="mt-1 text-[17px] font-extrabold leading-none tabular-nums text-ink-strong">
                    {s.value.toLocaleString()}
                    <span className="ml-0.5 text-[11px] font-bold text-[var(--text-muted)]">{t('homeRailUnitCount')}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export { WeekLampsWidget }
