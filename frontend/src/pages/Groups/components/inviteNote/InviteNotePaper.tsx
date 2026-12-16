// 초대 쪽지 미리보기 — 서버가 그릴 카드(280×320 기준)와 같은 자리에 같은 손글씨를 얹는다.
// 종이는 서버 종이 그림을 줄인 것(assets/groups/invite-paper.webp). 줄 나눔·글씨 크기도 서버 fit_line 과 같은 규칙.
import { useEffect, useMemo, useState } from 'react'
import paperUrl from '../../../../assets/groups/invite-paper.webp'
import { ensureFontFamily } from '../../../../utils/deferredFonts'
import { inkChars, vocative } from './inviteNoteText'
import './inviteNote.css'

const BASE_W = 280
const BASE_H = 320
const TEXT_W = 210
const PEN = '"Nanum Pen Script"'
const SIZES: [number, number][] = [
  [29, 3],
  [26, 4],
  [23, 4],
]

let measureCtx: CanvasRenderingContext2D | null = null
const measure = (text: string, size: number) => {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * size * 0.55
  measureCtx.font = `${size}px ${PEN}`
  return measureCtx.measureText(text).width
}

const wrap = (text: string, size: number): string[] => {
  const lines: string[] = []
  let cur = ''
  for (const word of text.split(' ')) {
    const cand = cur ? `${cur} ${word}` : word
    if (measure(cand, size) <= TEXT_W) {
      cur = cand
      continue
    }
    if (cur) lines.push(cur)
    cur = ''
    for (const ch of Array.from(word)) {
      if (measure(cur + ch, size) > TEXT_W && cur) {
        lines.push(cur)
        cur = ch
      } else cur += ch
    }
  }
  if (cur) lines.push(cur)
  return lines
}

const fit = (text: string): [number, string[]] => {
  for (const [size, max] of SIZES) {
    const lines = wrap(text, size)
    if (lines.length <= max) return [size, lines]
  }
  const [size, max] = SIZES[SIZES.length - 1]
  const lines = wrap(text, size).slice(0, max)
  let last = lines[max - 1] ?? ''
  while (last && measure(`${last}…`, size) > TEXT_W) last = last.slice(0, -1)
  lines[max - 1] = `${last}…`
  return [size, lines]
}

const Ink = ({ text, seed }: { text: string; seed: string }) => (
  <>
    {inkChars(text, seed).map((c, i) => (
      <span key={i} className="inote-ch" style={{ transform: `rotate(${c.rotate}deg) translateY(${c.dy}px)`, opacity: c.opacity }}>
        {c.ch}
      </span>
    ))}
  </>
)

// 삐뚤게 그은 네모 세 가지 (서버 BOX_PATHS 와 같은 점)
const BOX_PATHS = [
  'M2 3 L14.5 1.8 L15.2 14.6 L2.6 15.3 L2 3 L2.4 5',
  'M1.8 2.2 L15 2.8 L14.4 15 L2.2 14.2 Z',
  'M2.4 1.9 L14.8 2.6 L15.4 14.2 L1.9 15.1 L2.1 4',
]

interface InviteNotePaperProps {
  recipient: string
  line: string
  choices: string[]
  sender: string
  footerName: string
  footerRest: string
  pen: 'blue' | 'black'
  /** 화면에 그릴 폭(px) */
  width: number
}

const InviteNotePaper = ({ recipient, line, choices, sender, footerName, footerRest, pen, width }: InviteNotePaperProps) => {
  const [fontReady, setFontReady] = useState(false)
  useEffect(() => {
    let alive = true
    ensureFontFamily('nanumPen')
      .then(() => document.fonts?.load(`29px ${PEN}`))
      .catch(() => {})
      .finally(() => alive && setFontReady(true))
    return () => {
      alive = false
    }
  }, [])

  // fontReady 가 바뀌면 다시 잰다 (폰트가 오기 전 폭은 대체 글꼴 기준이라 틀리다)
  const [size, lines] = useMemo(() => {
    void fontReady
    return fit(line)
  }, [line, fontReady])
  const scale = width / BASE_W
  const seed = line

  return (
    <div className={`inote-frame inote-pen-${pen}`} style={{ width, height: (width * BASE_H) / BASE_W }} aria-hidden="true">
      <div className="inote-board" style={{ transform: `scale(${scale})` }}>
        <div className="inote-tilt">
          <img src={paperUrl} alt="" className="inote-paperimg" draggable={false} />
          <div className="inote-text">
            <div className="inote-row inote-soft" style={{ fontSize: 21 }}>
              <Ink text={vocative(recipient)} seed={`${seed}r`} />
            </div>
            {lines.map((l, i) => (
              <div key={i} className="inote-row" style={{ fontSize: size }}>
                <span className={i === lines.length - 1 ? 'inote-under' : undefined}>
                  <Ink text={l} seed={`${seed}${i}`} />
                </span>
              </div>
            ))}
            <div className="inote-row inote-boxes" style={{ fontSize: 24 }}>
              {choices.slice(0, 3).map((c, i) => (
                <span key={i} className="inote-choice">
                  <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true">
                    <path d={BOX_PATHS[i]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <Ink text={c} seed={`${seed}c${i}`} />
                </span>
              ))}
            </div>
            <div className="inote-row inote-sign" style={{ fontSize: 21 }}>
              <span className="inote-soft inote-arrow">
                <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true">
                  <path d="M22 15 C 16 14, 10 11, 5 3 M3 9 L5 3 L10 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                하나만!
              </span>
              {sender && (
                <span>
                  <Ink text={`- ${sender}`} seed={`${seed}s`} />
                </span>
              )}
            </div>
          </div>
          <div className="inote-foot">
            <b>{footerName}</b>
            {footerRest}
          </div>
        </div>
      </div>
    </div>
  )
}

export default InviteNotePaper
