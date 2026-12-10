import { useEffect, useState } from 'react'

/** 숫자 굴림 — 값이 바뀔 때 한 번만 0 → 값으로 굴러간다 (반복 없음, 움직임 줄이기 설정이면 바로 표시).
 *  값마다 key 로 새로 그려 '0에서 출발'을 만든다 */
export const RollNumber = ({ value, className = '' }: { value: number; className?: string }) => (
  <span className={`edu-roll ${className}`}>
    <span className="sr-only">{value}</span>
    <Digits key={value} value={value} />
  </span>
)

const Digits = ({ value }: { value: number }) => {
  const [go, setGo] = useState(false)
  useEffect(() => {
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setGo(true))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [])
  return (
    <>
      {String(value)
        .split('')
        .map((ch, i) => (
          <span key={i} className="edu-roll-col" aria-hidden="true">
            <span className="edu-roll-strip" style={{ transform: `translateY(${go ? -Number(ch) * 10 : 0}%)`, transitionDelay: `${i * 70}ms` }}>
              {'0123456789'.split('').map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ))}
    </>
  )
}
