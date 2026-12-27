// 성경 라디오 선곡 — "넘기면 줄이고, 끝까지 들으면 늘리고, 가끔은 다른 갈래를".
// AI 가 아니라 규칙이다. 취향은 이 기기에만 둔다(서버엔 누가 무엇을 들었는지 가지 않는다).
// 순수 함수만 — 저장·난수는 밖에서 넣어 준다(tuner.test.ts).
import { CHANNEL_NAMES, KIND_LABEL, RADIO_SERIES, WEEK_STARTS, type ChannelId, type RadioKind, type RadioSeason, type RadioSeries, type RadioTrack } from './catalog'

export interface Taste {
  /** 갈래별 선호 -3 ~ 3 */
  like: Record<RadioKind, number>
  /** 묶음마다 다음에 틀 장의 자리 */
  pos: Record<string, number>
  /** 마지막으로 듣던 묶음 — 다시 켜면 여기서 잇는다 */
  last: string | null
  /** 마지막으로 소리를 튼 채널 — 다시 열면 이 채널에서 잇는다. 이 칸이 없던 때의 저장값은 null */
  channel: ChannelId | null
  /** 요즘 듣거나 넘긴 토막 열쇠(오래된 것부터) — 오늘의 추천이 다른 채널의 같은 장면을 또 틀지 않게 */
  recent: string[]
  /** 들은 토막 열쇠 — 장면 목록에 '들음'으로 보인다 */
  heard: string[]
}

export interface Pick {
  track: RadioTrack
  /** 왜 이걸 트는지 한 줄 */
  why: string
  /** 지난번에 듣던 자리에서 잇는 것 */
  resumed?: boolean
}

export interface TunerCtx {
  advent: boolean
  /** 고난주간의 며칠째(0 종려주일 ~ 7 부활절) — 그 밖의 날은 null */
  weekDay: number | null
  /** 0 이상 1 미만 */
  rand: () => number
}

/** 이보다 일찍 넘기면 "이 갈래는 지금 아니다"로 읽는다 */
export const EARLY_SKIP_SEC = 30
/** 이만큼 들었으면 넘겼어도 들은 것으로 친다 */
export const HEARD_RATIO = 0.6
/** 다 들은 뒤 다른 갈래를 섞는 비율 — 편식해도 되지만 가끔은 골고루 */
export const EXPLORE_RATE = 0.25
/** 이만큼까지 '요즘 들은 장면'으로 기억한다 */
export const RECENT_MAX = 30
/** 맛보기는 보통 묶음의 절반만 나오게 */
const SAMPLE_WEIGHT = 0.5
const LIKE_MIN = -3
const LIKE_MAX = 3

export const emptyTaste = (): Taste => ({ like: { story: 0, wonder: 0, psalm: 0, gospel: 0, paul: 0 }, pos: {}, last: null, channel: null, recent: [], heard: [] })

const TRACKS: ReadonlyMap<string, RadioTrack> = new Map(RADIO_SERIES.flatMap((s) => s.tracks.map((t) => [t.key, t] as const)))

/** 저장해 둔 값을 믿지 않고 꼴을 맞춘다 */
export const reviveTaste = (raw: unknown): Taste => {
  const taste = emptyTaste()
  if (!raw || typeof raw !== 'object') return taste
  const saved = raw as Partial<Taste>
  for (const kind of Object.keys(taste.like) as RadioKind[]) {
    const n = Number(saved.like?.[kind])
    if (Number.isFinite(n)) taste.like[kind] = Math.max(LIKE_MIN, Math.min(LIKE_MAX, Math.round(n)))
  }
  for (const s of RADIO_SERIES) {
    const n = Number(saved.pos?.[s.id])
    if (Number.isInteger(n) && n > 0 && n < s.tracks.length) taste.pos[s.id] = n
  }
  if (typeof saved.last === 'string' && RADIO_SERIES.some((s) => s.id === saved.last)) taste.last = saved.last
  if (typeof saved.channel === 'string' && Object.hasOwn(CHANNEL_NAMES, saved.channel)) taste.channel = saved.channel
  if (Array.isArray(saved.recent)) taste.recent = saved.recent.filter((k) => TRACKS.has(k)).slice(-RECENT_MAX)
  // 들은 토막을 적지 않던 때의 저장값 — 묶음 안에서 이미 지나온 장면을 들은 것으로 본다
  taste.heard = Array.isArray(saved.heard)
    ? [...new Set(saved.heard.filter((k) => TRACKS.has(k)))]
    : RADIO_SERIES.filter((s) => s.channel !== 'night').flatMap((s) => s.tracks.slice(0, taste.pos[s.id] ?? 0).map((t) => t.key))
  return taste
}

const seriesOf = (id: string): RadioSeries => RADIO_SERIES.find((s) => s.id === id)!
const cursor = (taste: Taste, s: RadioSeries): RadioTrack => s.tracks[taste.pos[s.id] ?? 0] ?? s.tracks[0]
/** 조사 — 받침 있으면 '을', 없으면 '를' */
const eul = (word: string): string => {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '을' : '를'
}
const quotedEul = (s: RadioSeries): string => '‘' + s.name + '’' + eul(s.name)
/** 묶음 이름 + 조사 — '성경에 이런 일이'는 이름이 문장 꼴이라 따옴표로 묶어 읽히게 한다 */
const nameEul = (s: RadioSeries): string => (s.kind === 'wonder' ? quotedEul(s) : s.name + eul(s.name))

/** 앞뒤가 이어져 중간부터 섞을 수 없는 채널 — 오늘의 추천에는 아직 안 들은 분께 첫 장면(짝 채널은 첫 짝)만 맛보기로 낸다 */
const SAMPLED: ReadonlySet<ChannelId> = new Set<ChannelId>(['tour', 'promise', 'song', 'peter', 'parable', 'rebuild', 'elijah'])
export const isSampled = (track: RadioTrack): boolean => SAMPLED.has(seriesOf(track.seriesId).channel)
/** 오늘의 추천이 이어서 틀 수 있는 묶음 — 성탄 이야기는 철에만. '마지막 일주일'과 '밤에 듣는 성경'은 때가 따로 있어 맛보기로도 섞지 않는다 */
const mixPool = (ctx: TunerCtx): RadioSeries[] =>
  RADIO_SERIES.filter((s) => !SAMPLED.has(s.channel) && s.channel !== 'week' && s.channel !== 'night' && (s.channel !== 'advent' || ctx.advent))
/** 아직 시작하지 않은 채널만 맛보기로 낸다 — 들은 뒤엔 자리가 옮겨져 다시 나오지 않는다 */
const samplePool = (taste: Taste): RadioSeries[] => RADIO_SERIES.filter((s) => SAMPLED.has(s.channel) && !taste.pos[s.id])
const channelPool = (channel: ChannelId, ctx: TunerCtx): RadioSeries[] =>
  channel === 'today' ? mixPool(ctx) : RADIO_SERIES.filter((s) => s.channel === channel)

/** 한 토막이 빠져도 이야기가 끊기지 않는 묶음 — 요셉·에스더처럼 이어지는 이야기는 겹쳐도 건너뛰지 않는다 */
const LOOSE: ReadonlySet<string> = new Set(['jesus', 'wonder', 'psalms', 'paul', 'meet'])

/** 요즘 들은 장면인지 — 채널마다 절 구간이 조금씩 달라서, 이 토막의 절반 이상을 이미 들었으면 같은 장면으로 본다 */
export const heardLately = (track: RadioTrack, recent: string[]): boolean =>
  recent.some((key) => {
    const heard = TRACKS.get(key)
    if (!heard || heard.book !== track.book || heard.chapter !== track.chapter) return false
    if (!heard.range) return true
    if (!track.range) return false
    const shared = Math.min(heard.range[1], track.range[1]) - Math.max(heard.range[0], track.range[0]) + 1
    return shared * 2 >= track.range[1] - track.range[0] + 1
  })

/** 오늘의 추천이 이 묶음에서 틀 토막 — 낱개로 들어도 되는 묶음이면 요즘 들은 장면을 건너뛴다 */
const freshCursor = (taste: Taste, s: RadioSeries): RadioTrack => {
  const at = cursor(taste, s)
  if (!LOOSE.has(s.id)) return at
  return s.tracks.slice(s.tracks.indexOf(at)).find((t) => !heardLately(t, taste.recent)) ?? at
}
/** 요즘 들은 장면이 나올 묶음은 뺀다 — 다 빠지면 그대로 둔다(고를 것이 없어지지 않게) */
const freshPool = (pool: RadioSeries[], taste: Taste): RadioSeries[] => {
  const fresh = pool.filter((s) => !heardLately(freshCursor(taste, s), taste.recent))
  return fresh.length > 0 ? fresh : pool
}

const weighted = (pool: RadioSeries[], taste: Taste, rand: () => number): RadioSeries => {
  const weights = pool.map((s) => Math.exp(taste.like[s.kind] * 0.6) * (SAMPLED.has(s.channel) ? SAMPLE_WEIGHT : 1))
  let at = rand() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    at -= weights[i]
    if (at < 0) return pool[i]
  }
  return pool[pool.length - 1]
}

/** 라디오 화면을 열었을 때 — 듣던 채널이 있으면 그 채널의 그 자리에서, 없으면 오늘의 추천. 홈 배너도 이 규칙으로 고른다 */
export const openRadio = (taste: Taste, ctx: TunerCtx, season: Omit<RadioSeason, 'weekDay'>): { channel: ChannelId; pick: Pick } => {
  const last = RADIO_SERIES.find((s) => s.id === taste.last)
  // 채널을 적어 두지 않던 때의 저장값 — 오늘의 추천에 섞이지 않던 채널이면 직접 골라 듣던 것이다
  const channel = taste.channel ?? (last && !mixPool(ctx).includes(last) ? last.channel : 'today')
  const inSeason = (channel !== 'advent' || season.advent) && (channel !== 'week' || season.week) && (channel !== 'night' || season.night)
  if (channel !== 'today' && inSeason && last?.channel === channel && (taste.pos[last.id] ?? 0) > 0) {
    const first = firstPick(channel, taste, ctx)
    // 고난주간엔 듣던 자리보다 그날의 장면이 먼저다
    const resumed = first.track === cursor(taste, last)
    return { channel, pick: resumed ? { track: first.track, why: '지난번에 듣던 데서 이어 들려드려요', resumed } : first }
  }
  return { channel: 'today', pick: firstPick('today', taste, ctx) }
}

/** 라디오를 켜거나 채널을 돌렸을 때 처음 틀 것 */
export const firstPick = (channel: ChannelId, taste: Taste, ctx: TunerCtx): Pick => {
  const pool = channelPool(channel, ctx)
  const last = pool.find((s) => s.id === taste.last)
  if (channel === 'week' && ctx.weekDay !== null) {
    // 고난주간엔 그날의 장면부터 — 그날 것을 듣다 말았으면 거기서 잇는다
    const s = pool[0]
    const from = WEEK_STARTS[ctx.weekDay]
    const until = WEEK_STARTS[ctx.weekDay + 1] ?? s.tracks.length
    const at = taste.pos[s.id] ?? 0
    return { track: s.tracks[at > from && at < until ? at : from], why: '오늘에 맞는 장면부터 들려드려요' }
  }
  if (channel !== 'today') {
    const s = last ?? pool[0]
    const resumed = (taste.pos[s.id] ?? 0) > 0
    return { track: cursor(taste, s), why: resumed ? nameEul(s) + ' 이어서 들려드려요' : nameEul(s) + ' 처음부터 들려드려요' }
  }
  // 다른 채널을 듣다가 오늘의 추천으로 돌린 것이면 듣던 묶음을 잇지 않는다 — 다른 걸 듣고 싶다는 뜻이다
  const away = taste.channel !== null && taste.channel !== 'today'
  if (!away && last && (taste.pos[last.id] ?? 0) > 0) {
    return { track: freshCursor(taste, last), why: '지난번에 듣던 ' + quotedEul(last) + ' 이어서 들려드려요', resumed: true }
  }
  if (ctx.advent && taste.like.gospel >= 0) {
    const s = seriesOf('advent')
    if (!away || last !== s) return { track: cursor(taste, s), why: '대림절이라 성탄 이야기부터 들려드려요' }
  }
  const choices = freshPool(away ? pool.filter((s) => s !== last) : pool, taste)
  const top = Math.max(...choices.map((s) => taste.like[s.kind]))
  if (top <= 0) {
    // 아직 취향을 모른다 — 처음엔 이야기부터(동화 듣듯이)
    const s = choices.find((x) => x.kind === 'story' && taste.like.story >= 0) ?? weighted(choices, taste, ctx.rand)
    return { track: freshCursor(taste, s), why: '처음엔 이야기부터 들려드려요' }
  }
  const s = weighted(choices.filter((x) => taste.like[x.kind] === top), taste, ctx.rand)
  return { track: freshCursor(taste, s), why: '자주 들으시는 ' + KIND_LABEL[s.kind] + ' 쪽에서 골랐어요' }
}

/** 지금 나오는 장 뒤에 틀 것 두 가지 — 끝까지 들었을 때와 넘겼을 때. 틀기 시작할 때 미리 정해 소리를 받아 둔다 */
export const planNext = (channel: ChannelId, track: RadioTrack, taste: Taste, ctx: TunerCtx): { onDone: Pick; onSkip: Pick } => {
  const current = seriesOf(track.seriesId)
  const index = current.tracks.findIndex((t) => t.key === track.key)
  const today = channel === 'today'
  const recent = [...taste.recent, track.key]
  const rest = current.tracks.slice(index + 1)
  let following: RadioTrack | undefined = rest[0]
  if (today && isSampled(track)) {
    // 맛보기는 첫 장면에서 멈춘다 — 짝으로 듣는 채널이면 그 짝까지
    if (!(track.stage?.unit === '쌍' && following?.stage?.at === track.stage.at)) following = undefined
  } else if (today && LOOSE.has(current.id)) following = rest.find((t) => !heardLately(t, recent))
  const pool = channelPool(channel, ctx)
  // 이 장은 지나간 것으로 보고 자리를 옮긴 뒤 고른다
  const moved: Taste = { ...taste, pos: { ...taste.pos, [current.id]: rest.length > 0 ? index + 1 : 0 }, recent }
  const others = today ? freshPool([...pool, ...samplePool(taste)].filter((s) => s.id !== current.id), moved) : pool.filter((s) => s.id !== current.id)
  /** 맛보기는 어느 채널의 첫머리인지 말해 준다 */
  const pickOf = (s: RadioSeries, why: string): Pick => ({ track: freshCursor(moved, s), why: SAMPLED.has(s.channel) ? '‘' + s.name + '’의 첫 장면이에요' : why })

  const another = (): Pick => {
    if (others.length === 0) return { track: current.tracks[0], why: nameEul(current) + ' 처음부터 다시 들려드려요' }
    if (channel !== 'today') {
      const s = pool[(pool.indexOf(current) + 1) % pool.length]
      return { track: cursor(moved, s), why: '이어서 ' + nameEul(s) + ' 들려드려요' }
    }
    const different = others.filter((s) => s.kind !== current.kind)
    if (different.length > 0 && ctx.rand() < EXPLORE_RATE) {
      const s = different[Math.floor(ctx.rand() * different.length)]
      return pickOf(s, '가끔은 다른 갈래도 들려드려요')
    }
    const s = weighted(others, { ...moved, like: { ...moved.like, [current.kind]: Math.min(LIKE_MAX, moved.like[current.kind] + 1) } }, ctx.rand)
    return pickOf(s, s.kind === current.kind ? KIND_LABEL[s.kind] + eul(KIND_LABEL[s.kind]) + ' 끝까지 들으셔서 하나 더 골랐어요' : '이번엔 ' + nameEul(s) + ' 들려드려요')
  }

  const onDone: Pick = following ? { track: following, why: nameEul(current) + ' 이어서 들려드려요' } : another()

  let onSkip: Pick
  if (channel === 'today') {
    const different = others.filter((s) => s.kind !== current.kind)
    const from = different.length > 0 ? different : others
    if (from.length === 0) onSkip = another()
    else {
      const s = weighted(from, moved, ctx.rand)
      onSkip = pickOf(s, KIND_LABEL[current.kind] + eul(KIND_LABEL[current.kind]) + ' 넘기셔서 ' + KIND_LABEL[s.kind] + ' 쪽을 틀었어요')
    }
  } else if (others.length > 0) {
    const s = pool[(pool.indexOf(current) + 1) % pool.length]
    onSkip = { track: cursor(moved, s), why: '넘기셔서 ' + nameEul(s) + ' 틀었어요' }
  } else {
    // 묶음이 하나뿐인 채널(시편·예수님의 생애 …) — 다음 장으로
    const t = following ?? current.tracks[0]
    onSkip = { track: t, why: following ? '다음 말씀으로 넘겼어요' : nameEul(current) + ' 처음부터 다시 들려드려요' }
  }
  return { onDone, onSkip }
}

/** 틀기 시작할 때 — 끝까지 듣지 않고 나가도 다음에 이 채널의 이 토막부터 잇게 적어 둔다 */
export const startedAt = (taste: Taste, track: RadioTrack, channel: ChannelId): Taste => {
  const index = seriesOf(track.seriesId).tracks.findIndex((t) => t.key === track.key)
  return { ...taste, pos: { ...taste.pos, [track.seriesId]: index }, last: track.seriesId, channel }
}

/** 한 장을 떠날 때 취향을 고친다. heardSec·durationSec 은 소리 기준(배속과 무관) */
export const learn = (taste: Taste, track: RadioTrack, how: 'done' | 'skip' | 'switch', heardSec: number, durationSec: number, channel: ChannelId | null = null): Taste => {
  const s = seriesOf(track.seriesId)
  const index = s.tracks.findIndex((t) => t.key === track.key)
  const heardEnough = how === 'done' || (durationSec > 0 && heardSec / durationSec >= HEARD_RATIO)
  let delta = 0
  if (heardEnough) delta = 1
  else if (how === 'skip' && heardSec < EARLY_SKIP_SEC) delta = -1
  // 켜 둔 채 잠들 수 있는 채널이다 — 끝까지 나온 것을 좋아한다는 뜻으로 읽지 않는다
  if (s.channel === 'night') delta = 0
  // 채널을 돌린 것(switch)은 이 장이 싫다는 뜻이 아니다 — 들은 만큼만 반영하고 자리는 그대로 둔다
  const passed = how !== 'switch' || heardEnough
  // 오늘의 추천에서 맛보기를 넘겼으면 자리를 옮기지 않는다 — 나중에 그 채널을 고르면 첫 장면부터 듣게
  const advance = channel === 'today' && isSampled(track) ? heardEnough : passed
  // 켜 둔 채 잠든 밤에 지나간 것은 들은 것으로 적지 않는다
  const recent = passed && s.channel !== 'night' ? [...taste.recent.filter((k) => k !== track.key), track.key].slice(-RECENT_MAX) : taste.recent
  return {
    like: { ...taste.like, [track.kind]: Math.max(LIKE_MIN, Math.min(LIKE_MAX, taste.like[track.kind] + delta)) },
    pos: advance ? { ...taste.pos, [s.id]: index + 1 < s.tracks.length ? index + 1 : 0 } : taste.pos,
    last: s.id,
    channel: channel ?? taste.channel,
    recent,
    heard: heardEnough && s.channel !== 'night' && !taste.heard.includes(track.key) ? [...taste.heard, track.key] : taste.heard,
  }
}

/** 토막의 소리 구간(초) — 첫 절이 시작하는 때부터 끝 절 다음 절이 시작하기 전까지. 끝 절이 장의 마지막이면 end 는 null */
export const segmentOf = (track: RadioTrack, timings: { verse: number; start: number }[] | null): { start: number; end: number | null } | null => {
  if (!track.range || !timings || timings.length === 0) return null
  const [from, to] = track.range
  const first = timings.find((t) => t.verse >= from)
  if (!first) return null
  const after = timings.find((t) => t.verse > to)
  // 절 사이 숨 고르는 틈까지 듣고 끊는다 — 다음 절 첫소리가 새지 않게 조금 앞에서
  return { start: Math.max(0, first.start - 0.15), end: after ? Math.max(first.start + 1, after.start - 0.25) : null }
}
