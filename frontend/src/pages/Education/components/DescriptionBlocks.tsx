// 과정 설명 글(관리자가 쓴 평문)을 읽기 좋은 덩어리로 — 내용은 그대로, 모양만 정리한다.
//   [설립 취지]      → 소제목
//   · 항목 / - 항목  → 점 목록 (다음 줄이 빈 줄 없이 이어지면 같은 항목의 둘째 줄)
//   1. 항목 / 1) 항목 → 번호 목록
//   그 밖            → 문단
type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbers'; items: { no: string; text: string }[] }
  | { kind: 'para'; text: string }

const parseDescription = (text: string): Block[] => {
  const blocks: Block[] = []
  let gap = true // 바로 앞이 빈 줄(또는 시작)인지
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) {
      gap = true
      continue
    }
    const last = blocks[blocks.length - 1]
    const heading = line.match(/^\[(.+)\]$/)
    const bullet = line.match(/^[·•\-–]\s*(.+)$/)
    const number = line.match(/^(\d{1,2})[.)]\s+(.+)$/)
    if (heading) blocks.push({ kind: 'heading', text: heading[1] })
    else if (bullet) {
      if (last?.kind === 'bullets' && !gap) last.items.push(bullet[1])
      else blocks.push({ kind: 'bullets', items: [bullet[1]] })
    } else if (number) {
      if (last?.kind === 'numbers') last.items.push({ no: number[1], text: number[2] })
      else blocks.push({ kind: 'numbers', items: [{ no: number[1], text: number[2] }] })
    } else if (!gap && last?.kind === 'bullets') last.items[last.items.length - 1] += `\n${line}`
    else if (!gap && last?.kind === 'numbers') last.items[last.items.length - 1].text += `\n${line}`
    else if (!gap && last?.kind === 'para') last.text += `\n${line}`
    else blocks.push({ kind: 'para', text: line })
    gap = false
  }
  return blocks
}

// 줄 끝에 한두 글자("함", "등")만 홀로 내려가지 않게 — 마지막 짧은 말을 앞 낱말에 붙여 함께 넘긴다.
// (text-wrap: pretty 가 되는 브라우저는 CSS 가 한 번 더 고르게 나눈다)
const glueLastWord = (line: string) => {
  const words = line.split(' ')
  if (words.length < 3 || words[words.length - 1].length > 3) return line
  return `${words.slice(0, -1).join(' ')} ${words[words.length - 1]}`
}

// ── 눈여겨볼 말에 형광 밑줄 ─────────────────────────────────────────
// 처음 온 분이 놓치면 안 되는 '사실'만 규칙으로 집는다(내용은 그대로, 지어내지 않는다):
//   기간·횟수·나이·금액  "4주간" "최소 3개월" "2년 4학기" "4~7세" "10,000원"
//   때                  "주일 오후 2시" "오전 9:30" · 주기 "격월" "매주"
//   조건                "필수" "반드시"
// 관리자가 직접 고르고 싶으면 설명에 **이렇게** 감싸면 그 말도 같은 밑줄이 된다.
const NUM = String.raw`\d[\d,]*(?:\s?[~\-–]\s?\d[\d,]*)?`
const UNIT = '(?:주간|주차|주|개월|년|학기|학년|단계|시간|분|번|회|차례|명|세|월|일|원)'
const QTY = `(?:(?:최소|최대|총|약|매|각|만)\\s?)?${NUM}\\s?${UNIT}(?:간|씩|마다|\\s?이상|\\s?이하|\\s?이내|\\s?동안|\\s?과정)?`
const TIME = String.raw`(?:(?:매주\s?)?(?:주일|[월화수목금토]요일)\s?)?(?:오전|오후|저녁|새벽|낮)\s?\d{1,2}(?::\d{2}|시(?:\s?\d{1,2}분|\s?반)?)`
const FACT = new RegExp(`(${TIME}|${QTY}(?:\\s${QTY})*|격월|격주|매주|매월|매달|매일|필수|반드시)`, 'g')

const markFacts = (text: string, keyBase: string) =>
  text.split(FACT).map((part, i) => (i % 2 ? <mark key={`${keyBase}-${i}`}>{part}</mark> : part))

/** 한 줄 → 조각들. plain = 이미 굵은 항목 이름 줄(밑줄 없이 ** 표시만 걷는다) */
const emphasize = (line: string, plain = false) =>
  line.split(/\*\*(.+?)\*\*/g).flatMap((part, i) => {
    if (plain) return [part]
    return i % 2 ? [<mark key={`m-${i}`}>{part}</mark>] : markFacts(part, `f-${i}`)
  })

/** 관리자가 넣은 줄바꿈마다 한 줄 덩어리 — 줄마다 따로 줄 나눔이 정리된다. firstBold = 첫 줄은 항목 이름 */
const Lines = ({ text, firstBold = false }: { text: string; firstBold?: boolean }) => (
  <>
    {text.split('\n').map((line, i) => (
      <span key={i} className="edu-desc-line">
        {firstBold && i === 0 ? <b>{emphasize(glueLastWord(line), true)}</b> : emphasize(glueLastWord(line))}
      </span>
    ))}
  </>
)

export const DescriptionBlocks = ({ text }: { text: string }) => (
  <div className="edu-desc">
    {parseDescription(text).map((b, i) => {
      if (b.kind === 'heading') return <h4 key={i}>{b.text}</h4>
      if (b.kind === 'bullets')
        return (
          <ul key={i}>
            {b.items.map((t, j) => (
              <li key={j}>
                <Lines text={t} />
              </li>
            ))}
          </ul>
        )
      if (b.kind === 'numbers')
        return (
          <ol key={i}>
            {b.items.map((t, j) => (
              <li key={j}>
                <span className="edu-desc-no">{t.no}</span>
                {/* 첫 줄은 항목 이름 — 굵게, 이어지는 줄은 설명 */}
                <span>
                  <Lines text={t.text} firstBold />
                </span>
              </li>
            ))}
          </ol>
        )
      return (
        <p key={i}>
          <Lines text={b.text} />
        </p>
      )
    })}
  </div>
)
