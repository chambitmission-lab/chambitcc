// /growth 제미나이 펜 선+수채 아이콘(docs/growth-footprint-icons.py 로 생성)
// 라이트·다크 × 48/96/144/192px. 배경은 알파로 빠져 있어 카드 위에 그대로 얹힌다.
// 한 장을 브라우저가 크게 줄이면 가는 선이 계단지므로, 크기별로 미리 줄여 두고 srcSet 으로 고른다.
// 같은 폴더의 hero-*.webp(히어로 그림)는 빼고 아이콘만
// ?no-inline — 48px 파일은 4KB 미만이라 그대로 두면 Vite 가 base64 로 /growth 청크에 박는다
// (16장 ≈ 64KB, 쓰는 건 한 테마·한 배율뿐). 따로 파일로 내보내 필요한 것만 받게 한다.
const files = import.meta.glob<string>(
  '../../../assets/growth/{prayer,intercession,answered,verses,note,thanks,meditation,streak,day,time,read,community,game}-*.webp',
  {
    eager: true,
    import: 'default',
    query: '?no-inline',
  },
)

export type FootprintArtName =
  | 'prayer'
  | 'intercession'
  | 'answered'
  | 'verses'
  | 'note'
  | 'thanks'
  | 'meditation'
  | 'streak'
  | 'day'
  | 'time'
  | 'read'
  | 'community'
  | 'game'

const WIDTHS = [48, 96, 144, 192] as const

const url = (name: FootprintArtName, theme: 'light' | 'dark', w: number): string | undefined =>
  files[`../../../assets/growth/${name}-${theme}-${w}.webp`]

/** 그림 파일이 아직 없으면 undefined — 부르는 쪽이 선 아이콘으로 대신한다 */
export const footprintArt = (name: FootprintArtName, theme: 'light' | 'dark') => {
  const src = url(name, theme, 96)
  if (!src) return undefined
  const srcSet = WIDTHS.map((w) => {
    const u = url(name, theme, w)
    return u ? `${u} ${w}w` : null
  })
    .filter(Boolean)
    .join(', ')
  return { src, srcSet }
}

export const hasFootprintArt = (name: FootprintArtName) =>
  Boolean(footprintArt(name, 'light') && footprintArt(name, 'dark'))

/** 발자취 영역(TimelineDomain) → 그림 */
export const DOMAIN_ART: Record<string, FootprintArtName> = {
  prayer: 'prayer',
  bible: 'verses',
  devotional: 'meditation',
  thanks: 'thanks',
  community: 'community',
  game: 'game',
}

/** 이번 달 vs 지난 달 (MonthDelta.key) → 그림 */
export const DELTA_ART: Record<string, FootprintArtName> = {
  prayers: 'prayer',
  intercessions: 'intercession',
  verses_read: 'verses',
  thanks: 'thanks',
  meditations: 'meditation',
}
