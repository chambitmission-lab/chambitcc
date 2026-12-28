import { describe, expect, it } from 'vitest'
import { radioSourceOf } from '../../../api/bibleRadio'
import { shareEntryHash } from '../../../utils/shareEntry'
import { RADIO_SERIES } from './catalog'
import { kakaoCard, radioReturnPath, readPath, sceneCard, sceneStart } from './radioShare'

const tracks = RADIO_SERIES.flatMap((s) => s.tracks)
const cards = import.meta.glob('../../../../public/images/radio-card/*.jpg')
const jpgs = import.meta.glob('../../../../public/images/radio-share/*.jpg')

describe('장면 하나 보내기', () => {
  // 편성이나 예고 문장을 고치면 이 파일도 바뀐다 — npx vitest run src/pages/Bible/Radio -u 로 다시 만들고 함께 커밋한다
  it('미리보기 표(functions/_lib/radioScenes.js)가 지금 편성과 같다', async () => {
    const rows = tracks.map((t) => {
      const c = sceneCard(t)
      return '  ' + JSON.stringify(t.key) + ': ' + JSON.stringify([c.title, c.description, c.image]) + ','
    })
    const text = '// radioShare.test.ts 가 만든다 — 손으로 고치지 말 것. 토막 열쇠 → [카드 제목, 설명, 그림]\nexport default {\n' + rows.join('\n') + '\n}\n'
    await expect(text).toMatchFileSnapshot('../../../../functions/_lib/radioScenes.js')
  })
  it('카드 그림이 모두 구워져 있다', () => {
    const have = new Set(Object.keys(jpgs).map((p) => p.split('/').pop()))
    for (const t of tracks) expect(have, t.key).toContain(sceneCard(t).image + '.jpg')
  })
  // 예고 문장·그림·색을 고치면 카드 이름이 바뀐다 — python scripts/gen-radio-card.py 로 다시 굽고 함께 커밋한다
  it('카톡 카드가 장면마다 지금 문장으로 구워져 있다', () => {
    const have = new Set(Object.keys(cards).map((p) => p.split('/').pop()))
    for (const t of tracks) expect(have, t.key).toContain(kakaoCard(t).image.split('/').pop())
  })
  it('십자가 장면은 양이 외치지 않는다', () => {
    const button = (key: string) => kakaoCard(tracks.find((t) => t.sceneKey === key)!).button
    expect(button('42_23_32')).toBe('이 장면 듣기')
    expect(button('19_23')).toBe('이 장면 듣기')
    expect(button('1_3_1')).toBe('무슨 일인데?')
  })
  it('짧은 주소는 그 장면으로 열리고, 모르는 장면은 라디오 첫 화면으로', () => {
    for (const t of tracks) {
      const hash = shareEntryHash('/r/' + t.key)!
      expect(sceneStart(hash.split('?')[1])?.key).toBe(t.key)
    }
    expect(shareEntryHash('/r2/x.jpg')).toBeNull()
    expect(sceneStart('scene=99_1')).toBeNull()
  })
  it('본문을 읽고 돌아오면 듣던 채널의 그 장면이고, 들어온 길로 세지 않는다', () => {
    const joseph = tracks.find((t) => t.key === '1_37_12')!
    expect(readPath(joseph, 'today')).toBe('/bible/1/37?verse=12&from=radio&scene=1_37_12&in=today')
    const back = radioReturnPath(joseph.key, 'today').split('?')[1]
    expect(sceneStart(back)).toMatchObject({ key: joseph.key, channel: 'today', resumed: true })
    expect(sceneStart(radioReturnPath(joseph.key, 'story').split('?')[1])?.channel).toBe('story')
    expect(radioSourceOf(null, back)).toBeNull()
    expect(radioSourceOf(null, 'scene=1_37_12')).toBe('scene')
  })
})
