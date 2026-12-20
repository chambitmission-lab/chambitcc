import { footprintArt, type FootprintArtName } from './footprintArt'

// 수채화 아이콘 — 라이트·다크 그림을 따로 깔고 테마로 하나만 보인다.
// sizes 를 실제 표시 크기로 주면 브라우저가 화면 배율에 맞는 파일(48~192w)을 고른다.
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
      sizes={`${size}px`}
      alt=""
      width={size}
      height={size}
      decoding="async"
      draggable={false}
      className={className}
    />
  )
}

const FootprintArt = ({ name, size = 44 }: { name: FootprintArtName; size?: number }) => (
  <span className="relative block" style={{ width: size, height: size }} aria-hidden="true">
    <ArtImg name={name} theme="light" size={size} className="block w-full h-full dark:hidden" />
    <ArtImg name={name} theme="dark" size={size} className="hidden w-full h-full dark:block" />
  </span>
)

export default FootprintArt
