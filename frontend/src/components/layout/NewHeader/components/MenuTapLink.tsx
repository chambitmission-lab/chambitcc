import type { ReactNode } from 'react'
import { createPath, useLocation, useNavigate } from 'react-router-dom'

/* 모바일 전체 메뉴 전용 이동 버튼 — <a href> 가 아니라서 크롬이 화면 아래에 주소 말풍선을 띄우지 않는다.
   폰 크롬은 손가락이 링크 위에 잠깐 머물기만 해도(스크롤 시작 등) 호버로 보고 주소를 띄운다.
   폰에는 새 탭 열기(Ctrl+클릭)가 없어 잃는 게 없다. PC 메뉴는 그대로 <Link> 를 쓴다.
   role="link" — 스크린리더에는 여전히 링크로 읽힌다 */
interface MenuTapLinkProps {
  to: string
  className?: string
  children: ReactNode
  onClick?: () => void
  onPointerEnter?: () => void
  onPointerDown?: () => void
  onFocus?: () => void
}

const MenuTapLink = ({ to, onClick, children, ...rest }: MenuTapLinkProps) => {
  const navigate = useNavigate()
  const location = useLocation()
  return (
    <button
      type="button"
      role="link"
      onClick={() => {
        onClick?.()
        // <Link> 와 같게 — 지금 보고 있는 화면을 다시 누르면 기록을 쌓지 않는다(뒤로가기 두 번 방지)
        navigate(to, { replace: createPath(location) === to })
      }}
      {...rest}
    >
      {children}
    </button>
  )
}

export default MenuTapLink
