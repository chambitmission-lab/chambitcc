import { Fragment } from 'react'

/**
 * 안내 문장 — 글자가 주인공(기도방 '한 문장 무대'와 같은 문법).
 *
 * 첫 줄은 크고 굵은 한 문장으로 세우고, 나머지 줄은 한 단계 낮춰 받친다.
 * 문장 속에서 방문자가 실제로 쓰는 낱말만 색으로 건진다:
 *   · 「」로 묶은 말(내비에 칠 이름, 입구에서 할 말)
 *   · 호선·역, 그리고 숫자가 붙은 시간·거리·대수
 * 관리자가 고쳐 쓰는 문구라 규칙은 글자 모양만 본다 — 걸리는 낱말이 없으면 그냥 큰 문장이다.
 */
const KEY = /(「[^」]+」|\d+\s?호선(?:\s?[가-힣]+역)?|(?:약\s?)?\d+\s?(?:분|시간|대|km|m)(?![가-힣a-z]))/g

const withKeys = (line: string) =>
  line.split(KEY).map((part, i) =>
    i % 2 === 1 ? <em key={i}>{part}</em> : <Fragment key={i}>{part}</Fragment>,
  )

/** 한 줄짜리 — 줄을 나누지 않고 건질 낱말만 <em> 으로 감싼다(히어로 부제) */
export const KeyText = ({ text }: { text: string }) => <>{withKeys(text)}</>

const SayText = ({ text }: { text: string }) => {
  const [head, ...rest] = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (!head) return null

  return (
    <>
      <span className="visit-say-head">{withKeys(head)}</span>
      {rest.map((line, i) => (
        <span key={i} className="visit-say-rest">
          {withKeys(line)}
        </span>
      ))}
    </>
  )
}

export default SayText
