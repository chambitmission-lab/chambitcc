// 행사 사진 풀스크린 뷰어 (Single Responsibility: 사진 크게 보기)
// 검은 액자 대신, 지금 사진의 색이 번진 빛(앰비언트) 위에 둥근 사진을 띄운다.
// 넘길 때 옆 사진은 살짝 작아지고 흐려져, 사진첩을 한 장씩 넘기는 느낌을 준다.
// 이동: 옆으로 쓸기 · ←/→ 키 · 좌우 버튼 · 사진 왼쪽/오른쪽 절반 클릭.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useEscapeKey } from '../../../hooks/useEscapeKey'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { formatEventDate } from './eventAlbumDate'
import { photoThumb } from '../../../types/eventAlbum'
import type { EventAlbumPhoto, EventAlbumPost } from '../../../types/eventAlbum'
import { useLanguage } from '../../../contexts/LanguageContext'

interface EventAlbumViewerProps {
  /** 예그리나(/yegrina)도 같은 뷰어를 쓴다 — 보여 주는 데 필요한 것만 받는다 */
  post: Pick<EventAlbumPost, 'title' | 'event_date' | 'tag' | 'caption' | 'photos'>
  initialIndex?: number
  /** 사진 곁에서 읽을 글 — 주면 PC 는 오른쪽, 휴대폰은 아래에 읽는 판을 두고 caption 은 쓰지 않는다 */
  reading?: ReactNode
  onClose: () => void
}

const focusPanel = (el: HTMLDivElement | null) => el?.focus({ preventScroll: true })

/** 점 표시로 보여 줄 최대 장수 — 넘으면 숫자만 */
const MAX_DOTS = 12

const EventAlbumViewer = ({ post, initialIndex = 0, reading, onClose }: EventAlbumViewerProps) => {
  const { t, language } = useLanguage()
  const [photoOnly, setPhotoOnly] = useState(false)
  const split = reading !== undefined && !photoOnly
  const scrollRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(initialIndex)
  // 키를 연달아 누르면 스크롤이 끝나기 전에 다음 목표가 와야 해서, 목표 장은 ref 로 따로 든다
  const targetRef = useRef(initialIndex)
  // 버튼·키·점으로 부드럽게 넘기는 동안엔 스크롤 중간값으로 장 번호를 되돌리지 않는다
  // (안 그러면 4 → 3 → 4 로 숫자·점·빛이 깜빡인다)
  const glidingRef = useRef(false)
  const glideTimerRef = useRef<number | null>(null)
  const endGlide = useCallback(() => {
    glidingRef.current = false
    if (glideTimerRef.current !== null) {
      window.clearTimeout(glideTimerRef.current)
      glideTimerRef.current = null
    }
  }, [])
  useEffect(() => endGlide, [endGlide])
  // 첫 그림이 뜨면 살며시 떠오르게
  const [entered, setEntered] = useState(false)
  const total = post.photos.length

  useModalBackButton(onClose)
  useEscapeKey(onClose)

  // 탭한 사진에서 열리도록 첫 렌더에 위치를 맞춘다 (애니메이션 없이 즉시)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = initialIndex * el.clientWidth
    const id = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(id)
  }, [initialIndex])

  // 읽는 판을 여닫거나 창 크기가 바뀌면 사진 칸 폭이 달라진다 — 보던 장에 다시 맞춘다
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      el.scrollLeft = targetRef.current * el.clientWidth
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el || el.clientWidth === 0) return
    if (glidingRef.current) {
      // 목표 장에 닿으면 끝 — 그 전의 중간값은 흘려보낸다
      if (Math.abs(el.scrollLeft - targetRef.current * el.clientWidth) < 2) endGlide()
      return
    }
    const next = Math.round(el.scrollLeft / el.clientWidth)
    if (next !== index) setIndex(next)
    // 손으로 넘겨 멈춘 자리를 목표로 삼는다 (부드러운 이동 중 중간값은 무시)
    if (Math.abs(el.scrollLeft - next * el.clientWidth) < 2) targetRef.current = next
  }

  const goTo = useCallback(
    (next: number) => {
      const el = scrollRef.current
      if (!el) return
      const clamped = Math.min(total - 1, Math.max(0, next))
      if (clamped === targetRef.current) return
      targetRef.current = clamped
      setIndex(clamped)
      endGlide()
      glidingRef.current = true
      // 도착 신호를 못 받는 경우(창 크기 변경 등)에도 풀리도록
      glideTimerRef.current = window.setTimeout(endGlide, 1200)
      el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' })
    },
    [total, endGlide],
  )
  const go = useCallback((dir: 1 | -1) => goTo(targetRef.current + dir), [goTo])

  useEffect(() => {
    if (total < 2) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        go(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        go(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, total])

  return (
    <div
      className={`fixed inset-0 z-[130] bg-[#0b0b0d] flex flex-col overflow-hidden ${split ? 'lg:flex-row' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
    >
      {/* 앰비언트 빛 — 지금 사진을 크게 흐려 깔고, 장이 바뀌면 천천히 갈아 끼운다(앞뒤 장만 싣는다) */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {post.photos.map((photo, i) =>
          Math.abs(i - index) <= 1 ? (
            <img
              key={photo.id}
              // 70px 로 흐려 까는 빛이라 작은 사본이면 충분하다 (큰 원본을 전체 화면에 흐리면 GPU 가 무겁다)
              src={photoThumb(photo)}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-[70px] saturate-[1.6] transition-opacity duration-700 ease-out"
              style={{ opacity: i === index ? 0.55 : 0 }}
            />
          ) : null,
        )}
        {/* 가장자리는 어둡게 눌러 사진에 시선이 모이게 */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.15)_0%,rgba(0,0,0,0.7)_100%)]" />
      </div>

      <div className={`relative flex min-h-0 min-w-0 flex-col ${split ? 'h-[42%] shrink-0 lg:h-auto lg:flex-1 lg:shrink' : 'flex-1'}`}>
      {/* 헤더 — 닫기 · 행사 이름 · 날짜 (읽는 판이 있으면 제목은 거기 있다) */}
      <div
        className="relative z-10 shrink-0 flex items-center gap-3 px-4 lg:px-6 pb-3"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('newsClose')}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-md text-white transition-colors"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <div className={split ? 'hidden' : 'min-w-0'}>
          <p className="text-white text-[15px] lg:text-[17px] font-bold tracking-[-0.02em] truncate">{post.title}</p>
          <p className="text-white/60 text-[12px] lg:text-[13px] truncate">
            {formatEventDate(post.event_date, t)}
            {post.tag && ` · ${post.tag}`}
          </p>
        </div>
        {reading !== undefined && (
          <button
            type="button"
            onClick={() => setPhotoOnly(!photoOnly)}
            className="ml-auto h-11 shrink-0 rounded-full bg-black/45 px-5 text-[16px] font-bold text-white transition-colors hover:bg-black/65"
          >
            {photoOnly ? (language === 'ko' ? '글 함께 보기' : 'Show text') : language === 'ko' ? '사진만 크게' : 'Photo only'}
          </button>
        )}
        {total > 1 && (
          <span className={`${reading === undefined ? 'ml-auto' : ''} shrink-0 px-3 h-8 inline-flex items-center rounded-full bg-white/10 backdrop-blur-md text-white/90 text-[12.5px] font-bold tabular-nums`}>
            {index + 1} / {total}
          </span>
        )}
      </div>

      {/* 사진 — 왼쪽 절반을 누르면 이전, 오른쪽 절반을 누르면 다음 장 */}
      <div className="relative z-10 flex-1 min-h-0">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          // 넘어가는 도중 손·휠로 직접 밀면 다시 스크롤 위치를 따른다
          onTouchStart={endGlide}
          onWheel={endGlide}
          onClick={(e) => {
            if (total < 2) return
            const rect = e.currentTarget.getBoundingClientRect()
            go(e.clientX - rect.left < rect.width / 2 ? -1 : 1)
          }}
          className={`absolute inset-0 flex overflow-x-auto snap-x snap-mandatory scrollbar-hide ${total > 1 ? 'cursor-pointer' : ''}`}
        >
          {post.photos.map((photo, i) => {
            const active = i === index
            return (
              <div
                key={photo.id}
                className={`flex-shrink-0 w-full h-full snap-center flex items-center justify-center px-4 py-2 lg:py-4 ${split ? 'lg:px-10' : 'lg:px-24'}`}
              >
                <ViewerPhoto
                  photo={photo}
                  alt={`${post.title} ${i + 1} / ${total}`}
                  near={Math.abs(i - index) <= 1}
                  eager={Math.abs(i - initialIndex) <= 1}
                  shown={active && entered}
                />
              </div>
            )
          })}
        </div>

        {total > 1 && (
          <>
            <NavButton dir={-1} disabled={index === 0} label={t('newsEaPrevPhoto')} onClick={() => go(-1)} />
            <NavButton dir={1} disabled={index === total - 1} label={t('newsEaNextPhoto')} onClick={() => go(1)} />
          </>
        )}
      </div>

      {/* 아래 — 점 표시(인스타그램식) + 캡션 */}
      <div
        className="relative z-10 shrink-0 px-5 lg:px-6 pt-3"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
      >
        {total > 1 && total <= MAX_DOTS && (
          <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label={t('newsEaPhotoCount').replace('{n}', String(total))}>
            {post.photos.map((photo, i) => (
              <button
                key={photo.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`${i + 1} / ${total}`}
                onClick={() => goTo(i)}
                className="p-1"
              >
                <span
                  className={`block h-[6px] rounded-full transition-all duration-300 ${
                    i === index ? 'w-[18px] bg-white' : 'w-[6px] bg-white/35 hover:bg-white/60'
                  }`}
                />
              </button>
            ))}
          </div>
        )}
        {post.caption && reading === undefined && (
          <p className="mx-auto mt-3 max-w-[680px] text-center text-white/80 text-[13.5px] lg:text-[15px] leading-[1.7] whitespace-pre-wrap max-h-24 overflow-y-auto">
            {post.caption}
          </p>
        )}
      </div>
      </div>

      {split && (
        <div
          // 열자마자 ↑↓ 키로 글을 내릴 수 있게
          ref={focusPanel}
          tabIndex={0}
          role="region"
          aria-label={post.title}
          className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-t-3xl bg-[var(--surface-container)] px-6 pb-16 pt-7 outline-none lg:w-[46%] lg:max-w-[720px] lg:flex-none lg:rounded-none lg:px-14 lg:pb-20 lg:pt-14"
        >
          {reading}
        </div>
      )}
    </div>
  )
}

// 사진 한 장 — 큰 사진이 오는 동안 격자에서 이미 받아 둔 작은 사본을 그 자리에 먼저 보인다.
// 큰 사진은 보는 장과 앞뒤 장만 미리 받는다. 사본이 없는 사진은 예전처럼 원본만 쓴다.
const ViewerPhoto = ({ photo, alt, near, eager, shown }: { photo: EventAlbumPhoto; alt: string; near: boolean; eager: boolean; shown: boolean }) => {
  const thumb = photo.thumb_url && photo.thumb_url !== photo.url ? photo.thumb_url : null
  const [ready, setReady] = useState(thumb === null)
  useEffect(() => {
    if (ready || !near) return
    let alive = true
    const full = new Image()
    const done = () => alive && setReady(true)
    full.src = photo.url
    // 그릴 준비까지 끝난 뒤에 바꿔야 깜빡이지 않는다. 실패해도 원본으로 넘겨 브라우저가 알아서 하게 둔다
    full.decode().then(done, done)
    return () => {
      alive = false
    }
  }, [ready, near, photo.url])
  // 크기를 알면 큰 사진이 놓일 자리와 똑같이, 모르면 칸에 가득 맞춘다
  const sized = photo.width && photo.height ? { width: photo.width, height: photo.height } : null
  return (
    <img
      src={ready || !thumb ? photo.url : thumb}
      alt={alt}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={!ready && sized ? sized : undefined}
      className={[
        'object-contain select-none',
        ready
          ? 'max-w-full max-h-full rounded-[14px] lg:rounded-[20px] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.75),0_0_0_1px_rgba(255,255,255,0.06)]'
          : sized ? 'max-w-full max-h-full' : 'w-full h-full',
        'transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
        shown ? 'scale-100 opacity-100' : 'scale-[0.94] opacity-40',
      ].join(' ')}
    />
  )
}

// 좌우 이동 버튼 — 유리 원판, 끝 장에서는 감춘다
const NavButton = ({
  dir,
  disabled,
  label,
  onClick,
}: {
  dir: 1 | -1
  disabled: boolean
  label: string
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className={[
      'absolute top-1/2 -translate-y-1/2 z-10 w-11 h-11 lg:w-12 lg:h-12 rounded-full flex items-center justify-center',
      'bg-white/85 hover:bg-white text-[#191f28] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.5)]',
      'transition-[opacity,transform] duration-200 hover:scale-105 active:scale-95',
      dir === -1 ? 'left-4 lg:left-8' : 'right-4 lg:right-8',
      disabled ? 'opacity-0 pointer-events-none' : 'opacity-100',
      // 모바일은 손으로 넘기므로 버튼을 숨긴다
      'max-lg:hidden',
    ].join(' ')}
  >
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === -1 ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
    </svg>
  </button>
)

export default EventAlbumViewer
