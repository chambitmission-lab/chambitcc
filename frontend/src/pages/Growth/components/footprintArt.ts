// /growth "지금까지의 발자취" 6칸 수채화 아이콘(제미나이 시트 → docs/growth-footprint-icons.py)
// 라이트·다크 한 벌씩. 배경은 알파로 빠져 있어 카드 위에 그대로 얹힌다.
// 같은 폴더의 hero-*.webp(히어로 그림)는 빼고 발자취 6종만
const files = import.meta.glob<string>(
  '../../../assets/growth/{prayer,intercession,answered,verses,note,thanks}-*.webp',
  {
    eager: true,
    import: 'default',
  },
)

export type FootprintArtName =
  | 'prayer'
  | 'intercession'
  | 'answered'
  | 'verses'
  | 'note'
  | 'thanks'

export const footprintArt = (name: FootprintArtName, theme: 'light' | 'dark') =>
  files[`../../../assets/growth/${name}-${theme}.webp`]
