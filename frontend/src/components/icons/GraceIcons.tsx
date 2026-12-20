// 홈 "함께 나누는 은혜" 3행 전용 아이콘 — 잉크·수채 삽화(2026-12-20, 제미나이 원본을 오려 넣음).
//
// 그림은 public/images/home/grace/{jar,candles,door}-{light,dark}.webp (144px, 투명 바탕).
// 라이트·다크 판이 따로라 <img> 대신 배경 이미지로 그려 테마에 맞는 한 장만 받는다(GraceIcons.css).
// 예전: 클레이(3D-lite) 듀오톤 인라인 SVG — currentColor 하나로 칩 틴트에 맞췄다.
import React from 'react'
import './GraceIcons.css'

export type GraceIconName = 'thanksJar' | 'candles' | 'openDoor'

interface GraceIconProps {
  name: GraceIconName
  /** 32px 자리를 채우는 크기가 기본(뒤 색 타일은 2026-12-20 뺌 — 그림만 놓는다) */
  size?: number
  className?: string
  style?: React.CSSProperties
}

export const GraceIcon = ({ name, size = 32, className, style }: GraceIconProps) => (
  <span
    className={`grace-art grace-art--${name}${className ? ' ' + className : ''}`}
    style={{ width: size, height: size, ...style }}
    aria-hidden="true"
  />
)

export default GraceIcon
