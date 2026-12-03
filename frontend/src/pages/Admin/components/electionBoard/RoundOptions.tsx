import { useState } from 'react'
import { dateTriggerClass } from '../../../../components/common/ComposerFields'
import DatePicker from '../../../../components/common/DatePicker'
import TimePicker from '../../../../components/common/TimePicker'
import { closesAtLabel, remainingLabel, toLocalInputValue } from '../../../Election/electionShared'
import { chipBtn } from './boardStyles'

// ── 회차 옵션 (예약 마감·알림) ─────────────────────────────────────────

const QUICK_CLOSES: { label: string; minutes: number }[] = [
  { label: '30분 뒤', minutes: 30 },
  { label: '1시간 뒤', minutes: 60 },
  { label: '2시간 뒤', minutes: 120 },
  { label: '3시간 뒤', minutes: 180 },
]

type Mode = 'manual' | number | 'custom'

/** 지금부터 1시간 뒤를 30분 단위로 올림 — '시각 정하기'를 처음 눌렀을 때 미리 채워 두는 값 */
const defaultCustom = (): string => {
  const d = new Date(Date.now() + 60 * 60000)
  d.setSeconds(0, 0)
  const m = d.getMinutes()
  if (m % 30) d.setMinutes(m + (30 - (m % 30)))
  return toLocalInputValue(d)
}

const todayStr = () => toLocalInputValue(new Date()).slice(0, 10)

/**
 * 예약 마감 고르기 — 빠른 칩(직접 마감·30분·1·2·3시간 뒤) + '시각 정하기'.
 * 네이티브 datetime-local(연·월·일·시·분을 칸마다 굴리기) 대신 앱 공통 달력 + 30분 간격 시간 목록.
 * 값은 datetime-local(로컬 시각) 문자열, 없으면 ''
 */
export const ClosesPicker = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const [mode, setMode] = useState<Mode>(value ? 'custom' : 'manual')
  const [date = '', time = ''] = value ? value.split('T') : []
  const iso = value ? new Date(value).toISOString() : null
  const left = iso ? remainingLabel(iso) : null

  const pickQuick = (minutes: number) => {
    setMode(minutes)
    onChange(toLocalInputValue(new Date(Date.now() + minutes * 60000)))
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            setMode('manual')
            onChange('')
          }}
          className={chipBtn(mode === 'manual')}
        >
          직접 마감
        </button>
        {QUICK_CLOSES.map((q) => (
          <button key={q.minutes} type="button" onClick={() => pickQuick(q.minutes)} className={chipBtn(mode === q.minutes)}>
            {q.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setMode('custom')
            if (!value) onChange(defaultCustom())
          }}
          className={chipBtn(mode === 'custom')}
        >
          시각 정하기
        </button>
      </div>

      {mode === 'custom' ? (
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_132px] gap-2">
          <DatePicker
            value={date}
            minDate={todayStr()}
            onChange={(d) => onChange(d ? `${d}T${time || '12:00'}` : '')}
            className={dateTriggerClass}
          />
          <TimePicker value={time} onChange={(t) => onChange(`${date || todayStr()}T${t}`)} className={dateTriggerClass} />
        </div>
      ) : null}

      <p className="mt-2 text-[15px] font-semibold tabular-nums break-keep">
        {!iso ? (
          <span className="text-ink-muted">마감 시각을 정하지 않아요 — 현황판에서 직접 마감을 눌러요</span>
        ) : left ? (
          <span className="text-ink">
            <b className="text-brand">{closesAtLabel(iso)}</b>에 자동으로 마감돼요 <span className="text-ink-muted">· {left} 뒤</span>
          </span>
        ) : (
          <span className="text-rose-600 dark:text-rose-300">이미 지난 시각이에요 — 다시 골라 주세요</span>
        )}
      </p>
    </div>
  )
}

export const Toggle = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: string }) => (
  <label className="flex items-center gap-3 py-1 break-keep text-[15.5px] font-semibold text-ink cursor-pointer">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="shrink-0 w-[22px] h-[22px] accent-[var(--brand)]" />
    {children}
  </label>
)
