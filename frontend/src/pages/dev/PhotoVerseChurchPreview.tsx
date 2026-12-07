import { useEffect, useRef, useState } from 'react'
import { CHURCH_SEASON_PHOTO } from '../../utils/themeAssets'
import { getNaturalSeason } from '../../utils/naturalSeason'
import type { NaturalSeason } from '../../utils/naturalSeason'
import {
  BACKGROUNDS,
  DEFAULT_CARD_STYLE,
  backgroundCss,
  createCardCanvas,
  drawVerseCard,
  ensureCardFonts,
} from '../Bible/PhotoVerse/photoVerseCanvas'
import type { CardRatioId, VerseCardStyle } from '../Bible/PhotoVerse/photoVerseCanvas'
import './photoVerseChurchPreview.css'

/**
 * /#/dev/photo-verse-church — 말씀 카드 감성 배경 첫 칸 '오늘의 참빛교회' 시안.
 * 홈 히어로의 계절 예배당 사진(사계절 × 낮·밤 8장)을 운영 캔버스(drawVerseCard)로 그대로 굽는다.
 */

const VERSE = { text: '참 빛 곧 세상에 와서 각 사람에게 비추는 빛이 있었나니', ref: '요한복음 1:9' }

type Time = 'day' | 'night'
const SEASONS: { id: NaturalSeason; name: string }[] = [
  { id: 'spring', name: '봄' },
  { id: 'summer', name: '여름' },
  { id: 'autumn', name: '가을' },
  { id: 'winter', name: '겨울' },
]
const RATIOS: { id: CardRatioId; name: string }[] = [
  { id: '1:1', name: '1:1 · 카톡·인스타' },
  { id: '4:5', name: '4:5 · 기본' },
  { id: '9:16', name: '9:16 · 스토리' },
]

const srcOf = (season: NaturalSeason, time: Time) =>
  time === 'night' ? CHURCH_SEASON_PHOTO[season].dark : CHURCH_SEASON_PHOTO[season].light

// 비율마다 십자가 탑·'참빛교회' 간판이 남도록 자를 자리와, 글이 건물 벽면에 앉을 자리
const PLACE: Record<string, Pick<VerseCardStyle, 'focus' | 'pos' | 'fontScale'>> = {
  '1:1': { focus: { x: 0.5, y: 0.08 }, pos: { x: 0.5, y: 0.74 }, fontScale: 0.052 },
  '4:5': { focus: { x: 0.5, y: 0.5 }, pos: { x: 0.5, y: 0.66 }, fontScale: 0.055 },
  '9:16': { focus: { x: 0.72, y: 0.5 }, pos: { x: 0.5, y: 0.62 }, fontScale: 0.062 },
}

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

const bake = (img: HTMLImageElement, ratio: CardRatioId, withText = true) => {
  const style: VerseCardStyle = { ...DEFAULT_CARD_STYLE, ratio, ...PLACE[ratio] }
  const canvas = createCardCanvas(img, 1080, 'none', ratio)
  drawVerseCard(canvas, img, withText ? VERSE.text : '', withText ? VERSE.ref : '', style)
  return canvas.toDataURL('image/jpeg', 0.92)
}

const PhotoVerseChurchPreview = () => {
  const now = new Date()
  const hour = now.getHours()
  const [season, setSeason] = useState<NaturalSeason>(getNaturalSeason(now))
  const [time, setTime] = useState<Time>(hour >= 7 && hour < 18 ? 'day' : 'night')
  const [cards, setCards] = useState<Record<string, string>>({})
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const fontsReady = useRef<Promise<void> | null>(null)

  useEffect(() => {
    let alive = true
    const run = async () => {
      fontsReady.current ??= ensureCardFonts(VERSE.text + VERSE.ref + '참빛교회')
      await fontsReady.current
      const img = await loadImg(srcOf(season, time))
      if (!alive) return
      setCards(Object.fromEntries(RATIOS.map((r) => [r.id, bake(img, r.id)])))
    }
    void run()
    return () => {
      alive = false
    }
  }, [season, time])

  useEffect(() => {
    const run = async () => {
      const out: Record<string, string> = {}
      for (const s of SEASONS)
        for (const t of ['day', 'night'] as Time[]) out[`${s.id}-${t}`] = bake(await loadImg(srcOf(s.id, t)), '1:1', false)
      setThumbs(out)
    }
    void run()
  }, [])

  const seasonName = SEASONS.find((s) => s.id === season)!.name

  return (
    <div className="pvc">
      <header className="pvc-head">
        <h1>말씀 카드 — 오늘의 참빛교회 배경</h1>
        <p>
          감성 배경 줄 첫 칸. 열었을 때의 계절·낮밤 예배당이 기본으로 깔립니다. 아래 카드는 운영 캔버스로 구운 실제
          결과물입니다.
        </p>
      </header>

      <section className="pvc-sec">
        <h2>1. 배경 줄에서 보이는 모습</h2>
        <div className="pvc-strip">
          <div className="pvc-chip is-on">
            <span className="pvc-chip__sw pvc-chip__sw--photo">
              {thumbs[`${season}-${time}`] && <img src={thumbs[`${season}-${time}`]} alt="" />}
            </span>
            <span className="pvc-chip__name">참빛교회</span>
          </div>
          {BACKGROUNDS.slice(0, 7).map((bg) => (
            <div key={bg.id} className="pvc-chip">
              <span className="pvc-chip__sw" style={{ background: backgroundCss(bg) }} />
              <span className="pvc-chip__name">{bg.nameKo}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="pvc-sec">
        <h2>
          2. 만들어진 카드 — {seasonName} {time === 'night' ? '밤' : '낮'}
        </h2>
        <div className="pvc-cards">
          {RATIOS.map((r) => (
            <figure key={r.id} className="pvc-card">
              {cards[r.id] ? <img src={cards[r.id]} alt="" /> : <div className="pvc-card__ph" />}
              <figcaption>{r.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="pvc-sec">
        <h2>3. 칸을 다시 누르면 — 계절·낮밤 고르기 (눌러 보세요)</h2>
        <div className="pvc-pick">
          {SEASONS.map((s) =>
            (['day', 'night'] as Time[]).map((t) => {
              const on = s.id === season && t === time
              return (
                <button
                  key={`${s.id}-${t}`}
                  type="button"
                  className={`pvc-pick__item ${on ? 'is-on' : ''}`}
                  onClick={() => {
                    setSeason(s.id)
                    setTime(t)
                  }}
                >
                  {thumbs[`${s.id}-${t}`] ? <img src={thumbs[`${s.id}-${t}`]} alt="" /> : <span className="pvc-card__ph" />}
                  <span>
                    {s.name} {t === 'night' ? '밤' : '낮'}
                  </span>
                </button>
              )
            }),
          )}
        </div>
      </section>
    </div>
  )
}

export default PhotoVerseChurchPreview
