import { describe, expect, it } from 'vitest'
import { CHANNEL_NAMES, RADIO_SERIES, WEEK_STARTS, holyWeekDay, radioSeasonOf, visibleGroups } from './catalog'
import { CHANNEL_SCENES, channelArt, colorAfter, hasPoster, posterOf } from './posters'
import { emptyTaste, firstPick, learn, planNext, reviveTaste, segmentOf, type TunerCtx } from './tuner'

const ctx = (advent = false, r = 0.9, weekDay: number | null = null): TunerCtx => ({ advent, weekDay, rand: () => r })
const track = (seriesId: string, i = 0) => RADIO_SERIES.find((s) => s.id === seriesId)!.tracks[i]

describe('편성표', () => {
  it('장 열쇠가 겹치지 않는다', () => {
    const keys = RADIO_SERIES.flatMap((s) => s.tracks.map((t) => t.key))
    expect(new Set(keys).size).toBe(keys.length)
  })
  it('쓰임새 열쇠는 서버가 받는 "<책>_<장>" 꼴이고, 토막 구간은 앞뒤가 맞는다', () => {
    for (const t of RADIO_SERIES.flatMap((s) => s.tracks)) {
      expect(t.eventKey).toMatch(/^\d{1,2}_\d{1,3}$/)
      if (t.range) expect(t.range[0]).toBeLessThan(t.range[1])
      if (t.kind !== 'psalm') expect(t.lead.length).toBeGreaterThan(5)
    }
  })
  it('토막마다 예고(그림·한 줄)가 있다', () => {
    for (const t of RADIO_SERIES.flatMap((s) => s.tracks)) {
      expect(hasPoster(t.sceneKey), t.key).toBe(true)
      const p = posterOf(t)
      expect(p.img, t.key).toBeTruthy()
      expect(p.hook.length, t.key).toBeLessThanOrEqual(3)
    }
  })
  it('쓰임새에 보내는 장면 열쇠는 서버가 받는 꼴이고, 같은 묶음 안에서 겹치지 않는다', () => {
    for (const s of RADIO_SERIES) {
      for (const t of s.tracks) expect(t.sceneKey).toMatch(/^\d{1,2}_\d{1,3}(_\d{1,3})?$/)
      expect(new Set(s.tracks.map((t) => t.sceneKey)).size).toBe(s.tracks.length)
    }
  })
  it('이웃한 장은 색이 겹치지 않는다', () => {
    for (let c = 0; c < 6; c++) expect(colorAfter(c, c)).not.toBe(c)
  })
  it('성탄 이야기 채널은 철에만 보인다', () => {
    expect(visibleGroups({ advent: true, week: false }).flatMap((g) => g.channels)).toContain('advent')
    expect(visibleGroups({ advent: false, week: false }).flatMap((g) => g.channels)).not.toContain('advent')
  })
  it('채널마다 꼭 한 묶음에 들고, 고르기 그림이 있다', () => {
    const grouped = visibleGroups({ advent: true, week: true }).flatMap((g) => g.channels)
    expect([...grouped].sort()).toEqual(Object.keys(CHANNEL_NAMES).sort())
    for (const c of grouped) {
      for (const key of CHANNEL_SCENES[c]) expect(hasPoster(key), key).toBe(true)
      for (const a of channelArt(c)) expect(a.img, c).toBeTruthy()
    }
  })
})

describe('처음 틀 것', () => {
  it('대림절엔 성탄 이야기부터, 아니면 이야기부터', () => {
    expect(firstPick('today', emptyTaste(), ctx(true)).track.seriesId).toBe('advent')
    const p = firstPick('today', emptyTaste(), ctx(false))
    expect(p.track.kind).toBe('story')
    expect(p.track.seriesId).not.toBe('advent')
  })
  it('듣던 묶음이 있으면 거기서 잇는다', () => {
    const taste = learn(emptyTaste(), track('joseph', 0), 'done', 300, 300)
    expect(firstPick('today', taste, ctx(true)).track.key).toBe(track('joseph', 1).key)
  })
  it('채널을 고르면 그 채널 안에서만', () => {
    expect(firstPick('psalm', emptyTaste(), ctx()).track.seriesId).toBe('psalms')
  })
})

describe('다음에 틀 것', () => {
  it('끝까지 들으면 같은 이야기의 다음 장', () => {
    const plan = planNext('today', track('joseph', 0), emptyTaste(), ctx())
    expect(plan.onDone.track.key).toBe(track('joseph', 1).key)
  })
  it('넘기면 다른 갈래로', () => {
    const plan = planNext('today', track('joseph', 0), emptyTaste(), ctx())
    expect(plan.onSkip.track.kind).not.toBe('story')
  })
  it('이야기가 끝나면 다른 묶음으로 — 가끔은 다른 갈래', () => {
    const joseph = RADIO_SERIES.find((s) => s.id === 'joseph')!
    const lastTrack = joseph.tracks[joseph.tracks.length - 1]
    const explore = planNext('today', lastTrack, emptyTaste(), ctx(false, 0.1))
    expect(explore.onDone.track.kind).not.toBe('story')
    expect(explore.onDone.track.seriesId).not.toBe('joseph')
    const stay = planNext('today', lastTrack, emptyTaste(), ctx(false, 0.9))
    expect(stay.onDone.track.seriesId).not.toBe('joseph')
  })
  it('묶음이 하나뿐인 채널에선 넘기면 다음 장', () => {
    const plan = planNext('psalm', track('psalms', 0), emptyTaste(), ctx())
    expect(plan.onSkip.track.key).toBe(track('psalms', 1).key)
  })
  it('옛이야기 채널에선 넘기면 다음 이야기', () => {
    const plan = planNext('story', track('joseph', 0), emptyTaste(), ctx())
    expect(plan.onSkip.track.seriesId).toBe('moses')
  })
  it('‘성경에 이런 일이’는 한 채널에서 한 편씩 이어지고, 이름은 따옴표로 묶어 말한다', () => {
    const first = firstPick('wonder', emptyTaste(), ctx())
    expect(first.track.key).toBe(track('wonder', 0).key)
    expect(first.why).toBe('‘성경에 이런 일이’를 처음부터 들려드려요')
    expect(planNext('wonder', first.track, emptyTaste(), ctx()).onSkip.track.key).toBe(track('wonder', 1).key)
  })
  it('에스더 채널은 순서대로 이어지고, 옛이야기 채널엔 섞이지 않는다', () => {
    const first = firstPick('esther', emptyTaste(), ctx()).track
    expect(first.key).toBe(track('esther', 0).key)
    const plan = planNext('esther', first, emptyTaste(), ctx())
    expect(plan.onDone.track.key).toBe(track('esther', 1).key)
    expect(plan.onSkip.track.key).toBe(track('esther', 1).key)
    expect(planNext('story', track('ruth', 0), emptyTaste(), ctx()).onSkip.track.seriesId).toBe('joseph')
  })
  it('성경 한 바퀴는 창세기에서 요한계시록까지 순서대로 잇고, 끝나면 처음으로', () => {
    const tour = RADIO_SERIES.find((s) => s.id === 'tour')!.tracks
    expect(tour.map((t) => t.stage?.at)).toEqual(tour.map((_, i) => i + 1))
    expect(tour.map((t) => t.ref).filter((_, i) => i === 0 || i === tour.length - 1)).toEqual(['창세기 1:1-31', '요한계시록 21:1-7'])
    const plan = planNext('tour', tour[0], emptyTaste(), ctx())
    expect([plan.onDone.track.key, plan.onSkip.track.key]).toEqual([tour[1].key, tour[1].key])
    expect(planNext('tour', tour[tour.length - 1], emptyTaste(), ctx()).onDone.track.key).toBe(tour[0].key)
    const taste = learn(emptyTaste(), tour[4], 'done', 60, 60)
    expect(firstPick('tour', taste, ctx()).track.key).toBe(tour[5].key)
  })
  it('약속의 실은 구약 다음에 늘 그 짝인 신약이 온다 — 넘겨도 마찬가지', () => {
    const tracks = RADIO_SERIES.find((s) => s.id === 'promise')!.tracks
    expect(tracks.length % 2).toBe(0)
    for (let i = 0; i < tracks.length; i += 2) {
      const [ot, nt] = [tracks[i], tracks[i + 1]]
      expect([ot.book < 40, nt.book >= 40, ot.stage?.at === nt.stage?.at], ot.key).toEqual([true, true, true])
      const plan = planNext('promise', ot, emptyTaste(), ctx())
      expect([plan.onDone.track.key, plan.onSkip.track.key]).toEqual([nt.key, nt.key])
    }
  })
  it('다윗의 노래는 사건 다음에 늘 그 짝인 시편이 온다 — 넘겨도 마찬가지', () => {
    const tracks = RADIO_SERIES.find((s) => s.id === 'song')!.tracks
    expect(tracks.length).toBe(16)
    for (let i = 0; i < tracks.length; i += 2) {
      const [event, psalm] = [tracks[i], tracks[i + 1]]
      expect([event.kind, psalm.kind, psalm.book, event.stage?.at === psalm.stage?.at], event.key).toEqual(['story', 'psalm', 19, true])
      const plan = planNext('song', event, emptyTaste(), ctx())
      expect([plan.onDone.track.key, plan.onSkip.track.key]).toEqual([psalm.key, psalm.key])
    }
  })
  it('비유와 그 자리는 그 자리 다음에 늘 그 비유가 온다 — 예고도 따로다', () => {
    const tracks = RADIO_SERIES.find((s) => s.id === 'parable')!.tracks
    expect(tracks.length).toBe(16)
    for (let i = 0; i < tracks.length; i += 2) {
      const [scene, parable] = [tracks[i], tracks[i + 1]]
      expect([scene.stage?.at, scene.stage?.label.split(' · ')[0], parable.stage?.label.split(' · ')[0]], scene.key).toEqual([parable.stage?.at, '그 자리', '비유'])
      expect(posterOf(scene).hook).not.toEqual(posterOf(parable).hook)
      const plan = planNext('parable', scene, emptyTaste(), ctx())
      expect([plan.onDone.track.key, plan.onSkip.track.key]).toEqual([parable.key, parable.key])
    }
    // 첫 절이 같은 '예수님의 생애' 장면과 예고가 섞이지 않는다
    const jesus = RADIO_SERIES.find((s) => s.id === 'jesus')!.tracks.find((t) => t.sceneKey === '42_10_25')!
    expect(posterOf(tracks[0]).hook).not.toEqual(posterOf(jesus).hook)
  })
  it('밤에 듣는 성경은 시편 4편으로 끝나고, 밤에는 맨 위에 한 번만 보인다', () => {
    const night = RADIO_SERIES.find((s) => s.id === 'night')!.tracks
    expect([night.length, night[0].ref, night[night.length - 1].ref]).toEqual([14, '창세기 15:1-6', '시편 4편'])
    // 어두운 방에서 보는 화면 — 밝은 바탕색(노랑·분홍)을 쓰지 않는다
    for (const t of night) expect([1, 3, 5], t.key).toContain(posterOf(t).color)
    const at = (h: number) => visibleGroups(radioSeasonOf(new Date(2027, 5, 1, h))).filter((g) => g.channels.includes('night')).map((g) => g.id)
    expect([at(3), at(4), at(20), at(21)]).toEqual([['now'], ['piece'], ['piece'], ['now']])
    // 켜 둔 채 잠들어도 취향은 그대로다
    expect(learn(emptyTaste(), night[0], 'done', 60, 60).like).toEqual(emptyTaste().like)
  })
  it('다시 짓는 사람들은 고레스의 조서에서 성벽 봉헌까지 순서대로 잇는다', () => {
    const rebuild = RADIO_SERIES.find((s) => s.id === 'rebuild')!.tracks
    expect([rebuild.length, rebuild[0].ref, rebuild[rebuild.length - 1].ref]).toEqual([16, '에스라 1:1-6', '느헤미야 12:40-43'])
    const order = rebuild.map((t) => t.book * 1e6 + t.chapter * 1e3 + t.range![0])
    expect(order).toEqual([...order].sort((a, b) => a - b))
    const plan = planNext('rebuild', rebuild[0], emptyTaste(), ctx())
    expect([plan.onDone.track.key, plan.onSkip.track.key]).toEqual([rebuild[1].key, rebuild[1].key])
  })
  it('예수님을 만난 사람들은 한 사람에 한 토막이고, 이름표가 겹치지 않는다', () => {
    const meet = RADIO_SERIES.find((s) => s.id === 'meet')!.tracks
    expect([meet.length, meet[0].ref, meet[meet.length - 1].ref]).toEqual([21, '요한복음 1:43-51', '요한복음 20:24-29'])
    expect(new Set(meet.map((t) => t.stage?.label)).size).toBe(meet.length)
    for (const t of meet) expect([t.kind, t.book >= 40 && t.book <= 43], t.key).toEqual(['gospel', true])
    // 야이로의 집으로 가던 길에 만난 여인 다음에 야이로가 온다
    const woman = meet.findIndex((t) => t.sceneKey === '41_5_25')
    expect(planNext('meet', meet[woman], emptyTaste(), ctx()).onDone.track.sceneKey).toBe('41_5_35')
  })
  it('베드로 이야기는 부르심에서 편지까지 순서대로 잇고, 끝나면 처음으로', () => {
    const peter = RADIO_SERIES.find((s) => s.id === 'peter')!.tracks
    expect(peter.map((t) => t.stage?.at)).toEqual(peter.map((_, i) => i + 1))
    expect([peter[0].ref, peter[peter.length - 1].ref]).toEqual(['요한복음 1:35-42', '베드로전서 5:5-11'])
    const plan = planNext('peter', peter[0], emptyTaste(), ctx())
    expect([plan.onDone.track.key, plan.onSkip.track.key]).toEqual([peter[1].key, peter[1].key])
    expect(planNext('peter', peter[peter.length - 1], emptyTaste(), ctx()).onDone.track.key).toBe(peter[0].key)
  })
  it('마지막 일주일은 종려주일부터 부활절 다음 토요일까지만 보인다', () => {
    const on = (m: number, d: number, h = 12) => radioSeasonOf(new Date(2027, m - 1, d, h))
    expect([on(3, 20, 23).week, on(3, 21, 0).week, on(3, 28).week, on(4, 3, 23).week, on(4, 4, 0).week]).toEqual([false, true, true, true, false])
    expect([20, 21, 22, 26, 28, 29].map((d) => holyWeekDay(new Date(2027, 2, d, 23)))).toEqual([null, 0, 1, 5, 7, null])
    expect(on(12, 26).week).toBe(false)
    expect(visibleGroups(on(3, 22))[0].channels).toEqual(['today', 'week'])
  })
  it('마지막 일주일은 그날의 장면부터 틀고, 그날 것을 듣다 말았으면 잇는다', () => {
    const week = RADIO_SERIES.find((s) => s.id === 'week')!.tracks
    const labels = ['종려주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '부활의 아침']
    labels.forEach((label, day) => {
      const t = firstPick('week', emptyTaste(), ctx(false, 0.9, day)).track
      expect([t.key, t.stage?.label]).toEqual([week[WEEK_STARTS[day]].key, label])
    })
    const friday = WEEK_STARTS[5]
    const midFriday = learn(emptyTaste(), week[friday], 'done', 60, 60)
    expect(firstPick('week', midFriday, ctx(false, 0.9, 5)).track.key).toBe(week[friday + 1].key)
    // 금요일에 듣다 만 자리는 토요일엔 쓰지 않는다. 철이 아닌 날(부활절 뒤)엔 듣던 데서 잇는다
    expect(firstPick('week', midFriday, ctx(false, 0.9, 6)).track.key).toBe(week[WEEK_STARTS[6]].key)
    expect(firstPick('week', midFriday, ctx()).track.key).toBe(week[friday + 1].key)
    expect(planNext('week', week[week.length - 1], emptyTaste(), ctx()).onDone.track.key).toBe(week[0].key)
  })
  it('앞뒤가 이어지는 채널은 오늘의 추천에 섞이지 않는다', () => {
    for (const id of ['tour', 'promise', 'song', 'peter', 'week', 'parable', 'night', 'meet', 'rebuild']) {
      const taste = learn(emptyTaste(), track(id, 4), 'done', 60, 60)
      for (const r of [0, 0.2, 0.5, 0.8, 0.999]) {
        expect(firstPick('today', taste, ctx(false, r)).track.seriesId).not.toBe(id)
        expect(planNext('today', track('psalms', 0), taste, ctx(false, r)).onSkip.track.seriesId).not.toBe(id)
      }
    }
  })
  it('성탄 이야기는 철이 아니면 오늘의 추천에 섞이지 않는다', () => {
    for (const r of [0, 0.2, 0.5, 0.99]) {
      const plan = planNext('today', track('psalms', 0), emptyTaste(), ctx(false, r))
      expect(plan.onSkip.track.seriesId).not.toBe('advent')
    }
  })
})

describe('취향 배우기', () => {
  it('30초 안에 넘기면 줄이고, 끝까지 들으면 늘린다', () => {
    const t = track('joseph', 0)
    expect(learn(emptyTaste(), t, 'skip', 10, 300).like.story).toBe(-1)
    expect(learn(emptyTaste(), t, 'done', 300, 300).like.story).toBe(1)
    expect(learn(emptyTaste(), t, 'skip', 100, 300).like.story).toBe(0)
    expect(learn(emptyTaste(), t, 'skip', 200, 300).like.story).toBe(1)
  })
  it('채널을 돌린 것은 싫다는 뜻이 아니다', () => {
    const next = learn(emptyTaste(), track('joseph', 0), 'switch', 5, 300)
    expect(next.like.story).toBe(0)
    expect(next.pos.joseph).toBeUndefined()
  })
  it('선호는 -3 ~ 3 을 넘지 않고, 묶음 끝에선 처음으로 돌아간다', () => {
    let taste = emptyTaste()
    for (let i = 0; i < 6; i++) taste = learn(taste, track('joseph', 0), 'skip', 1, 300)
    expect(taste.like.story).toBe(-3)
    const david = RADIO_SERIES.find((s) => s.id === 'david')!
    expect(learn(emptyTaste(), david.tracks[david.tracks.length - 1], 'done', 300, 300).pos.david).toBe(0)
  })
  it('저장값이 이상해도 꼴을 맞춘다', () => {
    const revived = reviveTaste({ like: { story: 99, psalm: 'x' }, pos: { joseph: 3, nope: 2, david: 50 }, last: 'nope' })
    expect(revived.like.story).toBe(3)
    expect(revived.like.psalm).toBe(0)
    expect(revived.pos).toEqual({ joseph: 3 })
    expect(revived.last).toBeNull()
  })
})

describe('토막의 소리 구간', () => {
  const timings = [1, 2, 3, 4, 5].map((verse, i) => ({ verse, start: 3 + i * 10 }))
  const scene = (range: [number, number] | null) => ({ ...track('joseph', 0), range })
  it('첫 절부터 끝 절 다음 절 앞까지', () => {
    const seg = segmentOf(scene([2, 3]), timings)!
    expect(seg.start).toBeCloseTo(12.85)
    expect(seg.end).toBeCloseTo(32.75)
  })
  it('끝 절이 장의 마지막이면 소리 끝까지', () => {
    expect(segmentOf(scene([4, 5]), timings)!.end).toBeNull()
  })
  it('첫 절이 앞 절에 합쳐져 있으면 그다음 절부터', () => {
    const merged = timings.filter((t) => t.verse !== 2)
    expect(segmentOf(scene([2, 4]), merged)!.start).toBeCloseTo(22.85)
  })
  it('장 전체이거나 타이밍이 없으면 자르지 않는다', () => {
    expect(segmentOf(scene(null), timings)).toBeNull()
    expect(segmentOf(scene([2, 3]), null)).toBeNull()
  })
})
