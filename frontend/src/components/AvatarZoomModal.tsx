import { useEscapeKey } from '../hooks/useEscapeKey'
import { createPortal } from 'react-dom'
import type { CSSProperties } from 'react'
import { useModalBackButton } from '../hooks/useModalBackButton'
import { glowHaloVars, haloLevel, HALO_NAME_KEYS } from './common/glowHalo'
import { useLanguage } from '../contexts/LanguageContext'
import './AvatarZoomModal.css'

interface AvatarZoomModalProps {
  /** 확대해서 보여줄 프로필 사진 URL */
  src: string
  /** 사진 아래 표시할 이름 (선택) */
  name?: string
  /** 작성자 등불 레벨(0~10) — 1 이상이면 사진 둘레에 후광 (익명·별명이면 서버가 0) */
  glowLevel?: number | null
  onClose: () => void
}

/**
 * 프로필 사진 확대 라이트박스 (인스타그램식 탭-확대).
 *
 * 피드/상세 어디서든 아바타 이미지를 클릭했을 때 원본 사진을 크게 볼 수
 * 있게 한다. 배경 탭·ESC·안드로이드 뒤로가기로 닫힌다. 실제 업로드
 * 사진이 있을 때만 띄우고, 이니셜/익명 아바타에는 쓰지 않는다.
 */
const AvatarZoomModal = ({ src, name, glowLevel, onClose }: AvatarZoomModalProps) => {
  useModalBackButton(onClose)
  useEscapeKey(onClose)
  const { t } = useLanguage()
  const halo = glowHaloVars(glowLevel)
  const alt = name ? `${name} 프로필 사진` : '프로필 사진'

  return createPortal(
    <div
      className="avatar-zoom-backdrop fixed inset-0 z-[130] flex flex-col items-center justify-center bg-black/80 backdrop-blur-md p-8"
      // 포털은 React 트리(= 이 모달을 연 카드)를 따라 이벤트가 버블링되므로,
      // 배경 탭으로 닫을 때 전파를 막지 않으면 카드 onClick(상세보기)까지 열린다.
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-label={name ? `${name} 프로필 사진` : '프로필 사진'}
    >
      <figure
        className="avatar-zoom-figure m-0 flex flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {halo ? (
          // 등불 후광 — 사진 가장자리에서 안개처럼 퍼지는 고정 빛 (components/common/GlowHalo.css)
          <div className="glow-halo-zoom mb-6" style={{ ...halo, '--s': 'min(78vw, 340px)' } as CSSProperties}>
            <img src={src} alt={alt} className="rounded-full object-cover" draggable={false} />
            <span className="glow-halo-zoom__rim" aria-hidden />
          </div>
        ) : (
          <img
            src={src}
            alt={alt}
            className="h-[min(78vw,340px)] w-[min(78vw,340px)] rounded-full object-cover ring-1 ring-white/15 shadow-[0_20px_60px_-12px_rgba(0,0,0,0.7)]"
            draggable={false}
          />
        )}
        {name && (
          <figcaption className="flex flex-col items-center gap-2">
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-white/90">{name}</span>
            {halo && (
              // 등불 이름만 — 레벨 숫자·점수는 본인 프로필에서만 보인다
              <span className="glow-halo-chip" style={halo}>
                <i aria-hidden />
                {t(HALO_NAME_KEYS[haloLevel(glowLevel)])}
              </span>
            )}
          </figcaption>
        )}
      </figure>
    </div>,
    document.body,
  )
}

export default AvatarZoomModal
