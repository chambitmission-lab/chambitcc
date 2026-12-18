/**
 * 묵상 말씀에서 '새길 한 줄'(형광펜)을 고른다 — 백엔드 필드 없이 규칙으로.
 * 1) 말씀을 숨 쉬는 자리(연결 어미 뒤, 2~4어절)마다 끊고
 * 2) 오늘의 질문·해설과 두 글자 조각이 가장 많이 겹치는 줄을 고른다
 * 3) 겹침이 없으면 가운데 줄. 말씀이 한두 줄뿐이면 칠하지 않는다.
 */
const BREAK_ENDS = ['되', '라', '니', '고', '며', '서', '매', '나', '면', '다']

export function splitPhrases(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur: string[] = []
  for (const w of words) {
    cur.push(w)
    const bare = w.replace(/[.,;:!?"'”’)]+$/, '')
    const ends = BREAK_ENDS.some((e) => bare.endsWith(e)) || bare !== w
    if ((ends && cur.length >= 2) || cur.length >= 4) {
      out.push(cur.join(' '))
      cur = []
    }
  }
  // 한 어절만 남으면 홀로 두지 않고 앞줄에 붙인다
  if (cur.length === 1 && out.length) out[out.length - 1] += ` ${cur[0]}`
  else if (cur.length) out.push(cur.join(' '))
  return out
}

const bigrams = (s: string) => {
  const t = s.replace(/[^가-힣]/g, '')
  const set = new Set<string>()
  for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2))
  return set
}

export function pickKeyPhrase(verse: string, context: string): string | null {
  const lines = splitPhrases(verse)
  if (lines.length < 3) return null
  const ctx = bigrams(context)
  const mid = Math.floor((lines.length - 1) / 2)
  let best = mid
  let bestScore = 0
  lines.forEach((l, i) => {
    let score = 0
    bigrams(l).forEach((b) => {
      if (ctx.has(b)) score++
    })
    // 동점이면 가운데에 가까운 줄
    if (score > bestScore || (score === bestScore && score > 0 && Math.abs(i - mid) < Math.abs(best - mid))) {
      best = i
      bestScore = score
    }
  })
  return lines[best]
}
