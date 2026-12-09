// /account 아이덴티티 카드 배경 숫자 — "함께한 날수"를 큰 숫자로 깔아 둔다.
// 자리마다 0~9 띠를 두 바퀴 세워 두고, 열릴 때 한 바퀴 돌아 제 숫자에 멈춘다(주행계).
// 왼쪽 자리부터 조금씩 늦게 출발하고 오른쪽 자리일수록 오래 굴러, 마지막 자리가 "톡" 하고 앉는다.
// 색은 theme.css 토큰(--account-days-*)만 쓴다 — 라이트=푸른 잉크, 다크=금빛.
import { useEffect, useState } from 'react'

const CELLS = Array.from({ length: 20 }, (_, i) => i % 10)

const inkStyle = {
  backgroundImage: 'linear-gradient(180deg, var(--account-days-top), var(--account-days-bottom))',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
} as const

export default function TogetherDaysNumeral({
  days,
  unit,
  className = '',
}: {
  days: number
  unit: string
  className?: string
}) {
  const digits = String(days).split('').map(Number)
  const [rolled, setRolled] = useState(false)
  const [reduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    if (reduced) return
    // 첫 프레임은 0에 그려 두고, 다음 프레임에 목표로 보내야 transition이 걸린다
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setRolled(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [reduced])

  const settled = reduced || rolled
  const last = digits.length - 1

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute select-none font-extrabold leading-none tabular-nums ${className}`}
    >
      <div className="flex items-end">
        {digits.map((d, i) => {
          const duration = 1.15 + i * 0.32
          const delay = 0.12 + i * 0.07
          return (
            <span key={i} className="relative block h-[1em] overflow-hidden" style={{ marginRight: '-0.06em' }}>
              <span
                className="block will-change-transform"
                style={{
                  transform: `translateY(-${settled ? 10 + d : 0}em)`,
                  transition: reduced
                    ? 'none'
                    : `transform ${duration}s cubic-bezier(.16,.84,.26,1.06) ${delay}s`,
                }}
              >
                {CELLS.map((n, k) => (
                  <span key={k} className="block h-[1em]" style={inkStyle}>
                    {n}
                  </span>
                ))}
              </span>
            </span>
          )
        })}
        {/* 단위 — 마지막 자리가 앉은 뒤에 살짝 따라 들어온다. 숫자 아랫단은 카드 밖으로 잘리므로 단위만 올려 둔다 */}
        <span
          className="mb-[0.34em] ml-[0.12em] text-[0.24em] tracking-[-0.02em]"
          style={{
            ...inkStyle,
            opacity: settled ? 1 : 0,
            transform: settled ? 'none' : 'translateY(0.3em)',
            transition: reduced
              ? 'none'
              : `opacity .5s ease ${1.15 + last * 0.39}s, transform .5s ease ${1.15 + last * 0.39}s`,
          }}
        >
          {unit}
        </span>
      </div>
    </div>
  )
}
