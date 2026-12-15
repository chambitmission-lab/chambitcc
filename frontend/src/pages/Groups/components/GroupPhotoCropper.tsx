// 방의 얼굴 사진 자르기 — 동그란 틀 안에서 끌어 옮기고, 막대로 크게/작게 (2026-12-15)
// 결과는 정사각형 256px(WebP, 못 만들면 JPEG). EXIF 회전은 createImageBitmap 이 바로잡는다.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'

const OUT = 256
const MAX_ZOOM = 3

interface Props {
  file: File
  onCancel: () => void
  onDone: (blob: Blob) => void
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const GroupPhotoCropper = ({ file, onCancel, onDone }: Props) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [stage, setStage] = useState(280)
  const [zoom, setZoom] = useState(1)
  const [off, setOff] = useState({ x: 0, y: 0 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null)

  // 사진 읽기 — 화면용 blob 주소 + 그리기용 bitmap
  useEffect(() => {
    let alive = true
    const url = URL.createObjectURL(file)
    setSrc(url)
    createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      .then((bm) => {
        if (alive) setBitmap(bm)
        else bm.close()
      })
      .catch(() => alive && setError('이 사진은 열 수 없어요. 다른 사진을 골라 주세요'))
    return () => {
      alive = false
      URL.revokeObjectURL(url)
    }
  }, [file])

  useEffect(() => () => bitmap?.close(), [bitmap])

  // 틀 크기 — 화면 폭에 맞춘다
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => setStage(el.clientWidth || 280)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const w = bitmap?.width ?? 1
  const h = bitmap?.height ?? 1
  const base = stage / Math.min(w, h) // 틀을 꽉 채우는 배율
  const k = base * zoom
  const dw = w * k
  const dh = h * k

  const clampOff = (x: number, y: number, dW = dw, dH = dh) => ({
    x: clamp(x, stage - dW, 0),
    y: clamp(y, stage - dH, 0),
  })

  // 처음 열리면 가운데로
  useEffect(() => {
    if (!bitmap) return
    const b = stage / Math.min(bitmap.width, bitmap.height)
    setZoom(1)
    setOff({ x: (stage - bitmap.width * b) / 2, y: (stage - bitmap.height * b) / 2 })
  }, [bitmap, stage])

  const applyZoom = (next: number) => {
    const z = clamp(next, 1, MAX_ZOOM)
    const nk = base * z
    // 틀 가운데가 가리키던 사진 위 점을 그대로 둔다
    const cx = (stage / 2 - off.x) / k
    const cy = (stage / 2 - off.y) / k
    setZoom(z)
    setOff(clampOff(stage / 2 - cx * nk, stage / 2 - cy * nk, w * nk, h * nk))
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    // PC 글씨 크기(zoom) 아래서도 손가락만큼 움직이게 화면 px → 틀 px 로 맞춘다
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = rect.width ? stage / rect.width : 1
    setOff(clampOff(d.ox + (e.clientX - d.x) * ratio, d.oy + (e.clientY - d.y) * ratio))
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const handleDone = async () => {
    if (!bitmap) return
    setBusy(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = OUT
      canvas.height = OUT
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas')
      ctx.imageSmoothingQuality = 'high'
      const s = stage / k
      ctx.drawImage(bitmap, -off.x / k, -off.y / k, s, s, 0, 0, OUT, OUT)
      const encode = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.88))
      let blob = await encode('image/webp')
      if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg')
      if (!blob) throw new Error('encode')
      onDone(blob)
    } catch {
      setError('사진을 자르지 못했어요. 다시 해 볼까요?')
      setBusy(false)
    }
  }

  return createPortal(
    <div className="gs-backdrop gpc-backdrop" onClick={onCancel}>
      <div className="gr-room gs-sheet gpc-sheet" role="dialog" aria-modal="true" aria-label="사진 자르기" onClick={(e) => e.stopPropagation()}>
        <div className="gs-pad">
          <p className="gr-date">방의 얼굴</p>
          <h2 className="gr-head gpc-head">
            동그라미 안에
            <br />
            보일 만큼 맞춰 주세요
          </h2>

          <div
            ref={stageRef}
            className="gpc-stage"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={(e) => applyZoom(zoom - e.deltaY * 0.0015)}
          >
            {src && bitmap && (
              <img
                src={src}
                alt=""
                draggable={false}
                style={{ width: dw, height: dh, transform: `translate(${off.x}px, ${off.y}px)` }}
              />
            )}
            <span className="gpc-ring" aria-hidden="true" />
          </div>

          <label className="gpc-zoom">
            <span aria-hidden="true">작게</span>
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => applyZoom(Number(e.target.value))}
              aria-label="사진 크기"
            />
            <span aria-hidden="true">크게</span>
          </label>
          <p className="gs-hint !mt-3">손가락으로 끌어 옮길 수 있어요</p>
          {error && (
            <p className="gs-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="gs-foot">
          <button type="button" onClick={onCancel} className="gs-cancel">
            취소
          </button>
          <button type="button" onClick={() => void handleDone()} disabled={!bitmap || busy} className="gr-cta gs-save">
            <span>{busy ? '자르는 중…' : '이 사진으로'}</span>
            <span className="gr-cta-arrow" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default GroupPhotoCropper
