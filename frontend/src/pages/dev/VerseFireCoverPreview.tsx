import { useState } from 'react'
import VerseSceneFire from '../Home/components/VerseSceneFire'
import '../Home/components/DailyMeditationCard.css'

/**
 * /#/dev/verse-fire-cover — 홈 말씀 카드 겨울 밤 장면(다크)의 모닥불 비교 시안.
 * 그림 속 멈춘 불꽃을 그대로 둘지(지금), 덮개로 흐릴지 나란히 본다.
 * "움직이는 불 잠깐 끄기"로 덮개가 그림에 남기는 자국만 따로 볼 수 있다.
 */
const VERSE = {
  text: '그가 임하시는 날을 누가 능히 당하며 그가 나타나는 때에 누가 능히 서리요 그는 금을 연단하는 자의 불과 표백하는 자의 잿물과 같을 것이라',
  ref: '말라기 3:2',
}

const VARIANTS: { key: string; cover?: boolean; rich?: boolean; title: string; note: string }[] = [
  { key: 'now', title: '지금', note: '그림 속 불이 그대로 — 움직이는 불 뒤에 멈춘 불꽃이 비친다' },
  { key: 'cover', cover: true, title: '덮개', note: '멈춘 불꽃 윤곽만 흐려 잉걸불 빛으로 남긴다 — 주변 눈밭 밝기는 그대로' },
  { key: 'rich', cover: true, rich: true, title: '덮개 + 불 개선', note: '혀 셋이 따로 놀고 끝이 떨어져 나간다 · 가끔 "탁" 튀며 번쩍 · 밑동은 가만히' },
]

export default function VerseFireCoverPreview() {
  const [fireOff, setFireOff] = useState(false)
  const [wide, setWide] = useState(false)
  return (
    <div className="dark" style={{ minHeight: '100vh', background: '#0b1220', color: '#e8ecf4', padding: '24px 16px 80px' }}>
      <style>{`.vfc-fire-off .meditation-verse-fire { visibility: hidden; }`}</style>
      <div style={{ maxWidth: wide ? 760 : 400, margin: '0 auto' }} className={fireOff ? 'vfc-fire-off' : undefined}>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 6px' }}>모닥불 — 그림 속 멈춘 불 덮개 시안</h1>
        <div style={{ display: 'flex', gap: 8, margin: '12px 0 20px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setFireOff(v => !v)} style={btn(fireOff)}>
            {fireOff ? '움직이는 불 다시 켜기' : '움직이는 불 잠깐 끄기'}
          </button>
          <button
            type="button"
            onClick={() => document.querySelectorAll('.meditation-verse-fire').forEach(el => el.dispatchEvent(new Event('mvf-pop')))}
            style={btn(false)}
          >
            지금 "탁" 튀기기
          </button>
          <button type="button" onClick={() => setWide(v => !v)} style={btn(wide)}>
            {wide ? '휴대폰 폭으로' : 'PC 폭으로'}
          </button>
        </div>
        {VARIANTS.map(v => (
          <section key={v.key} style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{v.title}</div>
            <div style={{ fontSize: 14, opacity: 0.75, margin: '2px 0 10px' }}>{v.note}</div>
            <blockquote className="meditation-verse-quote is-winter is-art-ready is-long">
              <VerseSceneFire cover={v.cover} rich={v.rich} />
              <div className="meditation-verse-body">
                <p className="meditation-verse-text">{VERSE.text}</p>
                <cite className="meditation-verse-reference">— {VERSE.ref}</cite>
              </div>
            </blockquote>
          </section>
        ))}
      </div>
    </div>
  )
}

function btn(on: boolean): React.CSSProperties {
  return {
    padding: '10px 14px',
    borderRadius: 12,
    fontSize: 14,
    fontWeight: 600,
    border: '1px solid rgba(255,255,255,0.18)',
    background: on ? '#3182f6' : 'rgba(255,255,255,0.06)',
    color: '#fff',
  }
}
