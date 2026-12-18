// /groups 성탄 장식의 그림 — 산타 모자·눈사람이 함께 쓰는 그라데이션 정의와 모자 그림(움직임·상태 없음).
import type { CSSProperties } from 'react'

/** 산타 모자·눈사람이 함께 쓰는 그라데이션·털 필터 — 화면에 한 번만 깐다 */
export const XmasDefs = () => (
  <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
    <defs>
      <radialGradient id="gxHatRed" cx="35%" cy="30%" r="80%">
        <stop offset="0" stopColor="#e94a40" />
        <stop offset="0.6" stopColor="#d02a27" />
        <stop offset="1" stopColor="#a3151a" />
      </radialGradient>
      <linearGradient id="gxFur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#f6f2ec" />
        <stop offset="1" stopColor="#ddd5ca" />
      </linearGradient>
      <radialGradient id="gxFurBall" cx="38%" cy="35%" r="70%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.7" stopColor="#f3eee7" />
        <stop offset="1" stopColor="#d8cfc3" />
      </radialGradient>
      <radialGradient id="gxSnowBody" cx="36%" cy="30%" r="72%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.65" stopColor="#f1f5fb" />
        <stop offset="1" stopColor="#c6d5ea" />
      </radialGradient>
      {/* 트리 발치 눈덩이 — 판 윗변 눈(nx-ledge)과 같은 색, 다크도 그 토큰을 따른다 */}
      {/* 둔덕 아랫변은 잘라 윗변 눈에 묻고, 양 끝은 옅어지며 사라진다 — 잘린 끝이 뾰족한 쐐기로 남지 않게 */}
      <linearGradient id="gxDriftFade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="250" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.2" stopColor="#fff" stopOpacity="1" />
        <stop offset="0.8" stopColor="#fff" stopOpacity="1" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <mask id="gxDriftMask" maskUnits="userSpaceOnUse" x="-10" y="-10" width="270" height="27">
        <rect x="-10" y="-10" width="270" height="27" fill="url(#gxDriftFade)" />
      </mask>
      {/* 위는 희게, 아래는 윗변 눈과 같은 밝기로 — 경계선 없이 이어진다 */}
      <linearGradient id="gxLump" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="nx-ledge__hi" />
        <stop offset="1" className="nx-ledge__mid" />
      </linearGradient>
      <linearGradient id="gxCarrot" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e9692a" />
        <stop offset="1" stopColor="#ffa94d" />
      </linearGradient>
      {/* 털 — 가장자리를 잘게 흔들어 복슬복슬하게 */}
      <filter id="gxFuzz" x="-15%" y="-25%" width="130%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
  </svg>
)

/** 산타 모자 그림(viewBox 0 0 64 56) — 가는 고깔이 솟았다가 끝이 뒤로 축 접혀 방울이 매달린다.
 *  반들거리는 광택 대신 천 주름·그늘로 — 헬멧처럼 보이지 않게(2026-12-16 "어색" 피드백) */
export const SantaHatArt = () => (
  <>
    {/* 몸통 */}
    <path d="M8 44 C10.5 31 16 18.5 25 10 C31 4.6 39 3 45 6.4 C50.4 9.6 54 15.6 55.4 23.6 C51.6 18.6 47.6 15.8 42.6 15.4 C41.8 25 43 34.6 47.4 44 Z" fill="url(#gxHatRed)" />
    {/* 접혀 내려온 끝의 안쪽 그늘 */}
    <path d="M42.6 15.4 C47.6 15.8 51.6 18.6 55.4 23.6 C52 21.2 48 19.6 43.4 19.2 Z" fill="#5e070c" opacity="0.45" />
    <path d="M42.6 15.4 C41.8 25 43 34.6 47.4 44 L43 44 C39.6 35 38.8 25.4 39.8 16.2 Z" fill="#6e0a10" opacity="0.42" />
    {/* 천 주름 */}
    <path d="M27 12 C29 21 29.6 31 28.4 42" stroke="#9c1218" strokeWidth="1.3" fill="none" opacity="0.4" strokeLinecap="round" />
    <path d="M35 8 C38.6 11 41 13.2 42.6 15.4" stroke="#9c1218" strokeWidth="1.1" fill="none" opacity="0.45" strokeLinecap="round" />
    <path d="M13.6 38 C15.4 29 19.6 20 26 13" stroke="#f0675d" strokeWidth="1.6" fill="none" opacity="0.5" strokeLinecap="round" />
    {/* 털 띠 + 방울 */}
    <g filter="url(#gxFuzz)">
      <path d="M3.6 47 C3.6 42.4 7.4 41 13 41.3 C23 41.8 35 41.8 46 40.8 C51.8 40.3 54.6 42.2 54.6 46.6 C54.6 51.2 51.4 53 45.6 52.8 C34.6 52.3 23 52.5 12 53.2 C6.6 53.6 3.6 51.6 3.6 47 Z" fill="url(#gxFur)" />
      <circle cx="56" cy="28" r="6.2" fill="url(#gxFurBall)" />
    </g>
    <path d="M8 50.4 C20 49.4 34 49.4 50 50.2" stroke="#cbbfb0" strokeWidth="1" fill="none" opacity="0.7" strokeLinecap="round" />
    <path d="M7.4 44.6 C12 43.6 18 44 22 44.2" stroke="#fff" strokeWidth="1.2" fill="none" opacity="0.9" strokeLinecap="round" />
    <circle cx="54.4" cy="26.2" r="1.6" fill="#fff" opacity="0.9" />
  </>
)

/** 동그란 머리에 '쓰는' 산타 모자 — 원 중심 (0,0)·반지름 50 좌표계.
 *  털 띠가 원 윗면을 따라 휘어 감싸고, 그 위 원의 정수리는 고깔 속으로 들어간다. 띠 아래 원 위엔 옅은 그늘 */
export const HeadHatArt = ({ id }: { id: string }) => (
  <>
    <defs>
      <clipPath id={`${id}-head`}>
        <circle r="50" />
      </clipPath>
    </defs>
    {/* 띠 아래 머리 위 그늘 — 원 안에서만 */}
    <g clipPath={`url(#${id}-head)`}>
      <path d="M-50 -12 Q0 4 50 -12" transform="translate(0 -8)" stroke="#5a1a1a" strokeWidth="9" fill="none" opacity="0.16" strokeLinecap="round" />
    </g>
    <g transform="translate(0 -8)">
    {/* 고깔 — 정수리를 덮고 솟았다가 오른쪽으로 접혀 내려온다 */}
    <path d="M-47 -24 C-47 -58 -30 -86 -2 -91 C22 -95 42 -82 52 -60 C45 -67 35 -70 25 -68 C29 -52 35 -38 45 -24 Z" fill="url(#gxHatRed)" />
    <path d="M25 -68 C29 -52 35 -38 45 -24 L37 -24 C29.6 -38 24.4 -52 23.4 -67 Z" fill="#6e0a10" opacity="0.42" />
    <path d="M25 -68 C35 -70 45 -67 52 -60 C46 -63 38 -64.4 30 -64 Z" fill="#5e070c" opacity="0.4" />
    <path d="M-6 -88 C-2 -68 -1 -48 -3 -28" stroke="#9c1218" strokeWidth="1.8" fill="none" opacity="0.32" strokeLinecap="round" />
    <path d="M-38 -34 C-36 -56 -26 -74 -10 -84" stroke="#f0675d" strokeWidth="3" fill="none" opacity="0.42" strokeLinecap="round" />
    {/* 털 띠 — 머리 윗면 곡선을 따라 휜다 */}
    <g filter="url(#gxFuzz)">
      <path d="M-50 -26 Q0 -10 50 -26" stroke="url(#gxFur)" strokeWidth="15" fill="none" strokeLinecap="round" />
      <circle cx="55" cy="-55" r="10" fill="url(#gxFurBall)" />
    </g>
    <path d="M-44 -20 Q0 -6 44 -20" stroke="#cbbfb0" strokeWidth="1.4" fill="none" opacity="0.6" strokeLinecap="round" />
    <path d="M-44 -31 Q-26 -24 -10 -22" stroke="#fff" strokeWidth="1.8" fill="none" opacity="0.9" strokeLinecap="round" />
    <circle cx="52" cy="-59" r="2.6" fill="#fff" opacity="0.9" />
    </g>
  </>
)

/** 재생 버튼(지름 size)이 쓰는 산타 모자 — 버튼 안(position: relative)에 넣는다 */
export const HeadHat = ({ size }: { size: number }) => {
  const u = size / 100
  return (
    <span className="gx-playhat" style={{ width: 136 * u, height: 108 * u, left: -12 * u, top: -56 * u, transformOrigin: `${62 * u}px ${106 * u}px` } as CSSProperties} aria-hidden>
      <svg viewBox="-62 -106 136 108" width={136 * u} height={108 * u} overflow="visible">
        <HeadHatArt id={`gxph-${size}`} />
      </svg>
    </span>
  )
}
