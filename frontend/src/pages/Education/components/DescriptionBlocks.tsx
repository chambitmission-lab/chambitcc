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

export const DescriptionBlocks = ({ text }: { text: string }) => (
  <div className="edu-desc">
    {parseDescription(text).map((b, i) => {
      if (b.kind === 'heading') return <h4 key={i}>{b.text}</h4>
      if (b.kind === 'bullets')
        return (
          <ul key={i}>
            {b.items.map((t, j) => (
              <li key={j}>{t}</li>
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
                  <b>{t.text.split('\n')[0]}</b>
                  {t.text.includes('\n') && `\n${t.text.slice(t.text.indexOf('\n') + 1)}`}
                </span>
              </li>
            ))}
          </ol>
        )
      return <p key={i}>{b.text}</p>
    })}
  </div>
)
