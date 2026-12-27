// 다녀온 길 — 다녀오신 나라가 목사님 사진으로 채워진 지도. 세계 → 지역 → 다녀오신 곳
// 지도 데이터가 커서 이 화면을 열 때만 받는다(Yegrina.tsx 의 lazyModal).
// 땅 모양(data/lands.json)은 scripts/gen-yegrina-lands.mjs 가 굽는다 — 이 지도가 보여 주는 창에 맞춰 덜어 낸 Natural Earth 1:50m.
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Geometry } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'
import countriesTopo from './data/lands.json'
import { useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaMeta, YegrinaPost } from '../../types/yegrina'
import { HOME, PLACES, REGIONS, visitedPlaces, WORLD, type Box, type LngLat, type PlaceKind, type VisitedPlace } from './placeData'
import { MorePosts, Notice, PostsState } from './YegrinaParts'
import YegrinaSidePhotos from './YegrinaSidePhotos'
import YegrinaText from './YegrinaText'
import { dateLabel } from './yegrinaModel'

const KINDS: { key: PlaceKind; ko: string; en: string }[] = [
  { key: 'trip', ko: '여행', en: 'Travels' },
  { key: 'holy', ko: '성지순례', en: 'Holy Land' },
  { key: 'mission', ko: '선교', en: 'Missions' },
]
const ZOOM_MS = 1100

// ── 지도: 온 세계를 1000칸 폭에 한 번만 그려 두고 보는 창(viewBox)만 옮긴다 ──
const projection = geoMercator().rotate([-30, 0]).scale(1000 / (2 * Math.PI)).translate([500, 500])
const topo = countriesTopo as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>
const draw = geoPath(projection).digits(3)
type Edges = [[x0: number, y0: number], [x1: number, y1: number]]
const areaOf = ([[x0, y0], [x1, y1]]: Edges) => (x1 - x0) * (y1 - y0)
/** 사진을 맞출 네모 — 가장 큰 땅과 그 곁의 섬까지. 카나리아처럼 먼 섬까지 넣으면 사진이 엉뚱하게 늘어난다 */
const photoBox = (shape: Geometry): Edges | null => {
  const parts = shape.type === 'MultiPolygon' ? shape.coordinates : shape.type === 'Polygon' ? [shape.coordinates] : []
  const boxes = parts.map((coordinates) => draw.bounds({ type: 'Polygon', coordinates })).sort((a, b) => areaOf(b) - areaOf(a))
  if (boxes.length === 0) return null
  const [[x0, y0], [x1, y1]] = boxes[0]
  const [mx, my] = [(x1 - x0) / 4, (y1 - y0) / 4]
  const near = boxes.filter(([[ax, ay], [bx, by]]) => bx > x0 - mx && ax < x1 + mx && by > y0 - my && ay < y1 + my)
  return [
    [Math.min(...near.map((b) => b[0][0])), Math.min(...near.map((b) => b[0][1]))],
    [Math.max(...near.map((b) => b[1][0])), Math.max(...near.map((b) => b[1][1]))],
  ]
}
const SHAPES = feature(topo, topo.objects.countries).features
const LANDS = SHAPES.map((f) => ({ name: f.properties.name, d: draw(f) ?? '' }))
/** 사진을 채울 나라만, 처음 쓸 때 한 번 잰다 — 온 세계 섬을 다 재면 지도가 늦게 뜬다 */
const photoBoxes = new Map<string, Edges | null>()
const photoShape = (name: string): { d: string; box: Edges } | null => {
  const at = LANDS.findIndex((l) => l.name === name)
  if (at < 0) return null
  if (!photoBoxes.has(name)) photoBoxes.set(name, photoBox(SHAPES[at].geometry))
  const box = photoBoxes.get(name)
  return box ? { d: LANDS[at].d, box } : null
}
const point = (at: LngLat): [number, number] => projection(at) ?? [0, 0]

type View = [x: number, y: number, w: number, h: number]
/** 지도 끝(날짜 변경선)이 보이지 않는 가장 넓은 폭 */
const WIDEST = 960
/** 상자가 다 들어오게, 칸의 가로세로 비율에 맞춰 넓힌다. 칸이 아주 납작하면 아래(남극 쪽)를 덜 보인다 */
const viewOf = ([west, south, east, north]: Box, ratio: number): View => {
  const [x0, y0] = point([west, north])
  const [x1, y1] = point([east, south])
  const w = Math.min(WIDEST, Math.max(x1 - x0, (y1 - y0) * ratio))
  const h = w / ratio
  return [(x0 + x1 - w) / 2, h < y1 - y0 ? y0 : (y0 + y1 - h) / 2, w, h]
}

/** 집에서 그곳까지 활처럼 굽은 길 — 0~t 만큼만 */
const roadTo = (to: LngLat, t: number): string => {
  const [ax, ay] = point(HOME)
  const [bx, by] = point(to)
  const [cx, cy] = [(ax + bx) / 2, (ay + by) / 2 - Math.hypot(bx - ax, by - ay) * 0.22]
  const steps = 48
  return Array.from({ length: Math.floor(steps * t) + 1 }, (_, i) => {
    const u = i / steps
    const v = 1 - u
    return `${i ? 'L' : 'M'}${(v * v * ax + 2 * v * u * cx + u * u * bx).toFixed(3)} ${(v * v * ay + 2 * v * u * cy + u * u * by).toFixed(3)}`
  }).join('')
}

/** 창이 바뀌면 한 번 천천히 옮겨 간다. t 는 0→1, 길을 그리는 데도 쓴다 */
const useGlide = (target: View | null, turn: string) => {
  const [now, setNow] = useState<{ view: View; t: number } | null>(null)
  const last = useRef<{ view: View; turn: string } | null>(null)
  useEffect(() => {
    if (!target) return
    const from = last.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let frame = 0
    const step = (time: number) => {
      // 창 크기만 바뀐 것이면 바로 맞춘다
      const t = still || from?.turn === turn ? 1 : Math.min(1, Math.max(0, (time - start) / ZOOM_MS))
      const e = t * t * (3 - 2 * t)
      const view = from ? (target.map((v, i) => from.view[i] + (v - from.view[i]) * e) as View) : target
      last.current = { view, turn: t < 1 ? '' : turn }
      setNow({ view, t })
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, turn])
  return now
}


/** 화면에서 이보다 좁은 나라는 사진을 채워도 부스러기로 보인다 — 색만 입히고 둥근 사진을 세운다(px). 세계 화면은 더 까다롭게 */
const MIN_PHOTO_LAND = 44
const MIN_PHOTO_LAND_WORLD = 62
interface PhotoLand { land: string; place: string; cover: string; d: string; box: Edges }
/** 나라 모양 안에 사진을 채운다 */
const PhotoLands = memo(({ lands }: { lands: PhotoLand[] }) =>
  lands.map(({ land, cover, d, box: [[x0, y0], [x1, y1]] }) => {
    const id = `ygr-land-${land.replace(/\W/g, '')}`
    return (
      <g key={land}>
        <clipPath id={id}><path d={d} /></clipPath>
        {/* 하늘보다 땅이 보이게 아래쪽을 맞춘다 */}
        <image href={cover} x={x0} y={y0} width={x1 - x0} height={y1 - y0} preserveAspectRatio="xMidYMax slice" clipPath={`url(#${id})`} />
        <path className="ygr-land-edge" d={d} />
      </g>
    )
  }))

/** 땅은 색이 바뀔 때만 다시 그린다 — 지도가 움직이는 동안에는 창만 옮긴다 */
const Lands = memo(({ lit }: { lit: string }) => {
  const names = new Set(lit.split('|'))
  return LANDS.map((l, i) => <path key={i} d={l.d} className={names.has(l.name) ? 'is-lit' : undefined} />)
})

type OnPhoto = (post: YegrinaPost, index: number) => void

/** 지도가 옮겨 가는 동안(프레임마다 다시 그림)에는 글 목록을 건드리지 않는다 */
const PlacePosts = memo(({ place, ko, onPhoto }: { place: VisitedPlace; ko: boolean; onPhoto: OnPhoto }) => {
  const query = useYegrinaPosts({ hasPhotos: true, album: place.name }, true)
  return (
    <>
      <h3>{ko ? place.name : place.en}</h3>
      <PostsState query={query} ko={ko} empty={ko ? '아직 사진이 없어요' : 'No photos yet'}>
        {query.posts.map((post) => (
          <article key={post.id}>
            <p>{dateLabel(post.taken_on, ko, false)}</p>
            <h4>{post.title}</h4>
            <YegrinaSidePhotos posts={[post]} ko={ko} withPlaced large onPhoto={onPhoto} />
            <YegrinaText post={post} ko={ko} brief="list" />
          </article>
        ))}
        <MorePosts query={query} ko={ko} />
      </PostsState>
    </>
  )
})

export interface MapSpot {
  /** 'world' 또는 지역 */
  map: string
  album: string | null
  kind: string | null
}

interface YegrinaMapProps extends MapSpot {
  albums: YegrinaMeta['albums']
  ko: boolean
  onGo: (next: MapSpot) => void
  onPhoto: OnPhoto
}

const YegrinaMap = ({ albums, map, album, kind, ko, onGo, onPhoto }: YegrinaMapProps) => {
  const lang = ko ? 'ko' : 'en'
  const nameOf = (p: VisitedPlace) => (ko ? p.name : p.en)
  const visited = useMemo(() => visitedPlaces(albums), [albums])
  const kinds = KINDS.filter((k) => visited.some((p) => p.kind === k.key))
  // 없는 갈래가 주소에 남아 있으면 모두 보인다
  const only = visited.some((p) => p.kind === kind) ? kind : null
  const shown = useMemo(() => visited.filter((p) => !only || p.kind === only), [visited, only])
  const place = visited.find((p) => p.name === album) ?? null
  const region = REGIONS.find((r) => r.key === (place ? place.spot?.region : map)) ?? null
  const regions = REGIONS.map((r) => {
    const places = shown.filter((p) => p.spot?.region === r.key)
    // 한 곳뿐이면 지역 가운데가 아니라 그곳의 제자리에 놓는다 — 성지순례가 유럽 한복판에 서지 않게
    const single = places.length === 1 ? places[0].spot : undefined
    return { ...r, places, at: single?.at ?? r.at, below: single ? single.below : r.below }
  }).filter((r) => r.places.length > 0)
  const unplaced = shown.filter((p) => !p.spot)

  const boxRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, ratio: 0 })
  const { width, ratio } = size
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const watch = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, ratio: entry.contentRect.width / entry.contentRect.height }))
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  // 곳을 고르면 지역 전체가 아니라 그곳을 가운데 두고 더 가까이 간다 — 성지순례가 유럽 지도 구석에 걸리지 않게
  const target = useMemo(() => {
    if (!ratio) return null
    const spot = PLACES.find((p) => p.name === album)?.spot
    if (spot?.view) return viewOf(spot.view, ratio)
    const at = spot?.at
    if (!region || !at) return viewOf(region?.box ?? WORLD, ratio)
    const [west, south, east, north] = region.box
    const [w, h] = [(east - west) * 0.3, (north - south) * 0.3]
    return viewOf([at[0] - w, at[1] - h, at[0] + w, at[1] + h], ratio)
  }, [region, album, ratio])
  // 가까이 보면 그 지역 사진만 — 옆 나라 사진이 주인공을 덮지 않게
  const regionKey = region?.key
  const photoLands = useMemo(() => {
    if (!target) return []
    const least = regionKey ? MIN_PHOTO_LAND : MIN_PHOTO_LAND_WORLD
    const found = new Map<string, PhotoLand>()
    for (const p of shown) {
      if (regionKey && p.spot?.region !== regionKey) continue
      for (const land of p.cover && !p.tintOnly ? (p.lands ?? []) : []) {
        // 한 나라에 사진첩이 여럿이면 먼저 적힌 곳의 사진
        if (!p.cover || found.has(land)) continue
        const shape = photoShape(land)
        if (!shape) continue
        if (((shape.box[1][0] - shape.box[0][0]) / target[2]) * width >= least) found.set(land, { land, place: p.name, cover: p.cover, d: shape.d, box: shape.box })
      }
    }
    return [...found.values()]
  }, [shown, regionKey, target, width])
  const filled = new Set(photoLands.map((l) => l.place))
  const now = useGlide(target, `${region?.key ?? 'world'}/${album ?? ''}`)

  const near = region ? shown.filter((p) => p.spot?.region === region.key) : shown
  const lit = [...new Set((place ? [place] : near).flatMap((p) => p.lands ?? []))].join('|')
  const roads = place ? (place.spot ? [place.spot.at] : []) : region ? [] : regions.filter((r) => r.key !== 'korea').map((r) => r.at)

  const pick = (p: VisitedPlace) => onGo({ map: p.spot?.region ?? 'world', album: p.name, kind })
  const spot = (at: LngLat) => {
    if (!now) return undefined
    const [x, y] = point(at)
    const [vx, vy, vw, vh] = now.view
    return { left: `${((x - vx) / vw) * 100}%`, top: `${((y - vy) / vh) * 100}%` }
  }
  /** 곳을 골라 가까이 가면 가장자리에 걸려 잘리는 이웃은 감춘다 */
  const inView = (p: VisitedPlace) => {
    if (!place || p === place || !p.spot || !now) return true
    const [x, y] = point(p.spot.at)
    const [vx, vy, vw, vh] = now.view
    const [left, top] = [((x - vx) / vw) * width, ((y - vy) / vh) * (width / ratio)]
    return left > 50 && left < width - 50 && top > (filled.has(p.name) ? 30 : 120) && top < width / ratio - 30
  }
  const names = [
    ...(region ? regions.filter((r) => r.key === region.key) : regions).map((r) => ({ key: r.key as string, title: r[lang], places: r.places })),
    ...(!region && unplaced.length > 0 ? [{ key: 'mission', title: ko ? '선교지' : 'Mission fields', places: unplaced }] : []),
  ]

  // 아래 사진에서 고르면 지도와 고른 곳이 보이게 올라간다
  const rootRef = useRef<HTMLDivElement>(null)
  const seen = useRef(`${map}/${album}`)
  useEffect(() => {
    const turn = `${map}/${album}`
    if (seen.current === turn) return
    seen.current = turn
    const root = rootRef.current
    if (root && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' })
  }, [map, album])

  return (
    <div ref={rootRef} className="ygr-map">
      <div className="ygr-map-top">
        <h2>{ko ? '다녀온 길' : 'Places I have been'}</h2>
        {kinds.length > 1 && (
          <div role="group" aria-label={ko ? '갈래' : 'Kind'}>
            {[{ key: null, ko: '모두', en: 'All' }, ...kinds].map((k) => (
              <button key={k.en} type="button" aria-pressed={k.key === kind} onClick={() => onGo({ map: 'world', album: null, kind: k.key })}>{k[lang]}</button>
            ))}
          </div>
        )}
      </div>

      <div ref={boxRef} className={`ygr-map-box ${region ? 'is-near' : ''}`}>
        {now && (
          <svg viewBox={now.view.join(' ')} aria-hidden="true">
            <Lands lit={lit} />
            <PhotoLands lands={photoLands} />
            {roads.map((at) => <path key={at.join()} className="ygr-road" d={roadTo(at, now.t)} />)}
          </svg>
        )}
        {now?.t === 1 && (
          <div key={region?.key ?? 'world'} className="ygr-pins">
            {region
              ? near.map((p) => p.spot && inView(p) && (
                  <button key={p.name} type="button" style={spot(p.spot.at)} className={filled.has(p.name) ? 'is-land' : p.spot.below ? 'is-below' : undefined} aria-pressed={p === place} onClick={() => pick(p)}>
                    {p.cover && !filled.has(p.name) && <img src={p.cover} alt="" decoding="async" />}
                    <b>{nameOf(p)}</b>
                  </button>
                ))
              : regions.map((r) => {
                  const [first] = r.places
                  const only = r.places.length === 1
                  // 나라에 이미 채운 사진은 되도록 또 쓰지 않는다
                  const cover = (r.places.find((p) => p.cover && !filled.has(p.name)) ?? r.places.find((p) => p.cover))?.cover
                  return (
                    <button
                      key={r.key} type="button" style={spot(r.at)} className={r.below ? 'is-below' : undefined}
                      onClick={() => (only ? pick(first) : onGo({ map: r.key, album: null, kind }))}
                    >
                      {cover && <img src={cover} alt="" decoding="async" />}
                      <b>{only ? nameOf(first) : r[lang]}{!only && <small>{r.places.length}{ko && '곳'}</small>}</b>
                    </button>
                  )
                })}
          </div>
        )}
        {(region || place) && (
          <button type="button" className="ygr-map-back" onClick={() => onGo({ map: 'world', album: null, kind })}>{ko ? '세계지도로' : 'World map'}</button>
        )}
      </div>

      <section key={place?.name ?? 'names'} className="ygr-map-side">
        {place ? (
          <PlacePosts place={place} ko={ko} onPhoto={onPhoto} />
        ) : visited.length === 0 ? (
          <Notice title={ko ? '아직 지도에 놓인 사진이 없어요' : 'No photos on the map yet'}>
            {ko && <span>새 글에 사진을 넣고 사진첩을 ‘이탈리아’처럼 고르면 이곳에 나타나요.</span>}
          </Notice>
        ) : (
          names.map((g) => (
            <div key={g.key} className="ygr-map-names">
              <h3>{g.title}</h3>
              <div>
                {g.places.map((p) => (
                  <button key={p.name} type="button" onClick={() => pick(p)}>
                    {p.cover && <img src={p.cover} alt="" loading="lazy" decoding="async" />}
                    <b>{nameOf(p)}</b>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  )
}

export default YegrinaMap
