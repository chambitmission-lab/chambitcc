import { useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGrowthSummary, useGrowthRecentDays } from '../../../hooks/useGrowth'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { buildRecentCells, cellLevel } from './growthFootprints'
import { SproutIcon, StreakFlameIcon } from '../../../components/icons/GrowthIcons'
import FootprintArt from '../../Growth/components/GrowthArt'
import { hasFootprintArt } from '../../Growth/components/footprintArt'
import './GrowthHook.css'
import { tokenStore } from '../../../utils/tokenStore'

/**
 * 성장 링 = 붓으로 한 번에 그은 잉크 동그라미(/growth 발자국 달력 잉크 얼룩과 같은 문법, 필터 없음).
 * 시작은 굵고 끝으로 갈수록 가늘어지는 닫힌 도형을 미리 계산해 두고, 진행률은 마스크(원 스트로크)로 드러낸다.
 * svg 가 -90도 돌아가 있어 각도 0(3시) = 화면의 12시, 시계 방향.
 */
// 손떨림 — 반지름이 살짝 출렁인다
const inkMid = (a: number) => 25.6 + Math.sin(a * 3 + 0.7) * 0.45 + Math.sin(a * 7 + 2.1) * 0.2
// 붓 굵기 — 처음 눌렀다가(굵게) 끝에서 들린다(가늘게), 중간에 한 번 숨을 쉰다
// (5.6→2.5 로 굵게 했더니 꽉 찬 도넛처럼 보여 그림을 눌렀다 — 가는 붓으로)
const inkWidth = (a: number) => 3.5 - (a / (Math.PI * 2)) * 2.1 + Math.sin(a * 2.3 + 0.4) * 0.3
/** 다 채우면 한 바퀴가 닫힌다 — 틈(0.95)과 튄 잔점은 60px 크기에선 깨진 것처럼 보여 뺐다 */
const INK_SWEEP = 1

const INK_RING = (() => {
  const N = 40
  const f = (n: number) => n.toFixed(2)
  const outer: string[] = []
  const inner: string[] = []
  const track: string[] = []
  for (let i = 0; i <= N; i++) {
    const p = i / N
    const a = p * Math.PI * 2
    const mid = inkMid(a)
    const th = inkWidth(a)
    const c = Math.cos(a)
    const s = Math.sin(a)
    outer.push(`${f(30 + c * (mid + th / 2))} ${f(30 + s * (mid + th / 2))}`)
    inner.push(`${f(30 + c * (mid - th / 2))} ${f(30 + s * (mid - th / 2))}`)
    track.push(`${f(30 + c * mid)} ${f(30 + s * mid)}`)
  }
  return {
    body: `M${outer.join(' L')} L${inner.reverse().join(' L')}Z`,
    track: `M${track.join(' L')}Z`,
  }
})()

/** 발자국 스트립 일수 — 2주면 "요즘의 리듬"이 보이고 카드 한 줄에 들어간다 */
const STRIP_DAYS = 14

/**
 * 프로필 → 신앙 여정(/growth) 진입 카드.
 *
 * "함께한 지 N일째" 한 줄만 있으면 그 N일이 무엇으로 채워졌는지 알 수 없어
 * 숫자가 붕 뜬다. 그래서 (1) 자기 최고 연속 기록 대비 지금을 보여주는 성장 링과
 * (2) 최근 2주 발자국 스트립을 함께 둔다 — 카드 안에서 "얼마나, 어떤 리듬으로"가
 * 같이 읽히게.
 */
const GrowthHook = () => {
  const navigate = useNavigate()
  const maskId = useId()
  // PC 우측 레일 — 모니터 거리에선 60px 링 속 옅은 수채 새싹이 잘 안 보여 링·그림을 키우고 흰 받침을 깐다
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const hasToken = !!tokenStore.getAccess()
  const { data } = useGrowthSummary(hasToken)
  const { data: recent } = useGrowthRecentDays(STRIP_DAYS, hasToken)
  const summary = data?.data
  const { t, language } = useLanguage()

  const days = summary?.days_together ?? 0
  const hasActivity = !!summary?.has_activity
  const streak = summary?.streak
  const current = streak?.current ?? 0
  const best = Math.max(streak?.best ?? 0, current)

  const cells = buildRecentCells(recent?.data?.events, STRIP_DAYS)
  const activeDays = cells.filter(c => c.count > 0).length

  const teaser = hasActivity
    ? (language === 'en' ? `Day ${days} together` : `함께한 지 ${days}일째`)
    : t('growthHookEmpty')

  // 링 채움 = 지금 연속 기록 / 자기 최고 기록. 최고 기록을 갱신 중이면 꽉 찬다.
  const ringPct = best > 0 ? Math.min(100, (current / best) * 100) : 0
  const R = 26
  const CIRC = 2 * Math.PI * R
  // 붓이 멈춘 자리 — 마스크가 반듯하게 자른 끝을 둥글게 덮는다
  const sweep = (ringPct / 100) * INK_SWEEP
  const endA = sweep * Math.PI * 2
  const endCap = {
    cx: 30 + Math.cos(endA) * inkMid(endA),
    cy: 30 + Math.sin(endA) * inkMid(endA),
    r: inkWidth(endA) / 2,
  }

  const streakLine = language === 'en'
    ? current > 0
      ? `${current}-day streak · best ${best}`
      : `${activeDays} active days in ${STRIP_DAYS}`
    : current > 0
      ? `${current}일 연속 · 최고 ${best}일`
      : `최근 ${STRIP_DAYS}일 중 ${activeDays}일 기록`

  return (
    <div className="px-4 py-3">
      <button
        type="button"
        onClick={() => navigate('/growth')}
        className="
          group relative w-full overflow-hidden text-left
          rounded-2xl px-5 py-4
          bg-white/80 dark:bg-card-dark
          border border-gray-200/70 dark:border-white/[0.08]
          shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_24px_var(--brand-soft)]
          transition-[box-shadow,border-color] duration-200
          hover:shadow-md hover:border-[var(--brand-soft-strong)]
        "
      >
        <div className="hidden dark:block absolute inset-0 bg-gradient-to-b from-white/[0.05] via-transparent to-white/[0.02] pointer-events-none" />
        <div
          className="pointer-events-none absolute -top-8 -right-8 w-28 h-28 rounded-full bg-[var(--brand-soft-strong)] blur-2xl"
          aria-hidden="true"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold text-brand mb-1">
              {t('growthHookLabel')}
            </div>
            <div className="text-[16px] font-bold text-ink-strong leading-snug tracking-[-0.015em]">
              {teaser}
            </div>
            {hasActivity ? (
              <div className="mt-1.5 flex items-center gap-1 text-[12px] font-semibold text-gray-500 dark:text-white/60">
                {current > 0 && (
                  <span
                    className={`gh-flame${streak?.active_today ? ' is-lit' : ''}`}
                    aria-hidden="true"
                  >
                    {/* /growth '연속 활동'과 같은 촛불 그림 — 음수 여백으로 줄 높이는 그대로 */}
                    {hasFootprintArt('streak') ? (
                      <span className="-my-1.5 -ml-0.5">
                        <FootprintArt name="streak" size={24} />
                      </span>
                    ) : (
                      <StreakFlameIcon size={14} />
                    )}
                  </span>
                )}
                <span>{streakLine}</span>
              </div>
            ) : (
              <div className="text-[12px] text-gray-500 dark:text-white/55 mt-1">
                {t('growthHookSub')}
              </div>
            )}
          </div>

          {/* 성장 링 — 자기 최고 연속 기록 대비 현재. 가운데 새싹은 카드의 정체성 */}
          <div className={`shrink-0 relative ${isDesktop ? 'w-[80px] h-[80px] -mr-1' : 'w-[60px] h-[60px]'}`}>
            {isDesktop && <span className="gh-ring-disc" aria-hidden="true" />}
            <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90" aria-hidden="true">
              {/* 아직 안 채운 자리 — 연필로 흐리게 그어 둔 밑그림 */}
              <path className="gh-ink-track" d={INK_RING.track} />
              {ringPct > 0 && (
                <>
                  <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="60" height="60">
                    <circle
                      className="gh-ring-fill"
                      cx="30"
                      cy="30"
                      r={R}
                      fill="none"
                      stroke="#fff"
                      strokeWidth="16"
                      strokeDasharray={CIRC}
                      strokeDashoffset={CIRC * (1 - sweep)}
                    />
                  </mask>
                  <g mask={`url(#${maskId})`}>
                    {/* 번짐 — 같은 모양을 조금 키워 옅게 */}
                    <path className="gh-ink-bleed" d={INK_RING.body} />
                    <path className="gh-ink-body" d={INK_RING.body} />
                  </g>
                  {/* 붓을 처음 댄 자리 — 잉크가 고여 조금 더 굵다 */}
                  <circle className="gh-ink-body" cx={30 + inkMid(0)} cy="30" r={inkWidth(0) / 2 + 0.2} />
                  <circle className="gh-ink-body gh-ink-end" cx={endCap.cx} cy={endCap.cy} r={endCap.r} />
                </>
              )}
            </svg>
            <span
              className="absolute inset-0 flex items-center justify-center text-brand"
              aria-hidden="true"
            >
              {hasFootprintArt('meditation') ? (
                <FootprintArt name="meditation" size={isDesktop ? 50 : 34} />
              ) : (
                <SproutIcon size={isDesktop ? 36 : 26} />
              )}
            </span>
          </div>
        </div>

        {/* 최근 2주 발자국 — "173일"에 실체를 준다. 칸이 순차적으로 피어난다 */}
        {hasActivity && (
          <div className="relative mt-3.5">
            <div className="flex items-center gap-[3px]">
              {cells.map((cell, i) => (
                <span
                  key={cell.date}
                  className="gh-cell"
                  data-level={cellLevel(cell.count)}
                  data-today={cell.isToday}
                  style={{ animationDelay: `${i * 28}ms` }}
                  aria-hidden="true"
                />
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-gray-400 dark:text-white/40">
              <span>
                {language === 'en' ? `Last ${STRIP_DAYS} days` : `최근 ${STRIP_DAYS}일`}
              </span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-brand">
                {language === 'en' ? 'See journey' : '여정 보기'}
                <span className="material-icons-round text-[14px] transition-transform group-hover:translate-x-0.5">
                  chevron_right
                </span>
              </span>
            </div>
          </div>
        )}
      </button>
    </div>
  )
}

export default GrowthHook
