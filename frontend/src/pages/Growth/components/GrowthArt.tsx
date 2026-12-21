import { useTheme } from '../../../contexts/ThemeContext'
import { footprintArt, type FootprintArtName } from './footprintArt'

// 수채화 아이콘 — 지금 테마 그림 한 장만 렌더한다.
// (둘 다 깔고 dark:hidden 으로 가리면 <img> 는 display:none 이어도 내려받아 반대 테마까지 받는다)
// sizes 를 실제 표시 크기로 주면 브라우저가 화면 배율에 맞는 파일(48~192w)을 고른다.
// 단 PC(배율 1 모니터)는 표시 크기 그대로면 48w 를 골라, 글씨 크기 확대(--az zoom)·브라우저 확대 때
// 늘어나 흐려진다 — PC 폭에선 두 배 크기로 알려 한 단계 큰 파일을 받게 한다.
const ArtImg = ({
  name,
  theme,
  size,
  className,
}: {
  name: FootprintArtName
  theme: 'light' | 'dark'
  size: number
  className: string
}) => {
  const art = footprintArt(name, theme)
  if (!art) return null
  return (
    <img
      src={art.src}
      srcSet={art.srcSet}
      sizes={`(min-width: 1024px) ${size * 2}px, ${size}px`}
      alt=""
      width={size}
      height={size}
      decoding="async"
      draggable={false}
      className={className}
    />
  )
}

const FootprintArt = ({ name, size = 44 }: { name: FootprintArtName; size?: number }) => {
  const { theme } = useTheme()
  const active = theme === 'dark' ? 'dark' : 'light'
  return (
    <span className="relative block" style={{ width: size, height: size }} aria-hidden="true">
      {/* key — 테마가 바뀌면 옛 그림을 새 src 로 갈아끼우지 않고 새로 그린다(받는 동안 옛 테마 그림이 남지 않게) */}
      <ArtImg key={active} name={name} theme={active} size={size} className="block w-full h-full" />
    </span>
  )
}

export default FootprintArt
