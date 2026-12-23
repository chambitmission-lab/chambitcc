// 다녀온 길 — 세계지도에서 사진을 찾아간다. 세계 → 지역 → 다녀오신 곳
// 지도 데이터가 커서 이 화면을 열 때만 받는다(Yegrina.tsx 의 lazyModal).
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import countriesTopo from 'world-atlas/countries-50m.json'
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
const LANDS = feature(topo, topo.objects.countries).features
  .filter((f) => f.properties.name !== 'Antarctica')
  .map((f) => ({ name: f.properties.name, d: draw(f) ?? '' }))
const point = (at: LngLat): [number, number] => projection(at) ?? [0, 0]

type View = [x: number, y: number, w: number, h: number]
/** 상자가 다 들어오게, 칸의 가로세로 비율에 맞춰 넓힌다 */
const viewOf = ([west, south, east, north]: Box, ratio: number): View => {
  const [x0, y0] = point([west, north])
  const [x1, y1] = point([east, south])
  const w = Math.max(x1 - x0, (y1 - y0) * ratio)
  const h = w / ratio
  return [(x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h]
}

// ── 위성 사진: NASA Blue Marble(누구나 쓸 수 있는 공개 사진). 못 받아도 나라 선과 바다색은 남는다 ──
const PHOTO = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8'
const PHOTO_MAX = 8
interface Tile { key: string; href: string; x: number; y: number; size: number }
/** 보는 창을 덮는 사진 조각들 — 칸이 넓고 화면이 촘촘할수록 자세한 것으로 */
const tilesOf = ([vx, vy, vw, vh]: View, width: number): Tile[] => {
  const dots = width * Math.min(window.devicePixelRatio || 1, 2)
  const z = Math.min(PHOTO_MAX, Math.max(2, Math.round(Math.log2((dots / 256) * (1000 / vw)))))
  const n = 2 ** z
  const size = 1000 / n
  const [left] = point([-180, 0])
  // 날짜 변경선이 지도 안쪽에 있어 왼쪽 끝은 -180도에서 한 바퀴 돌린 자리다
  const origin = left > 0 ? left - 1000 : left
  const tiles: Tile[] = []
  for (let row = Math.max(0, Math.floor(vy / size)); row < Math.min(n, (vy + vh) / size); row++) {
    for (let col = Math.floor((vx - origin) / size); col < (vx + vw - origin) / size; col++) {
      const href = `${PHOTO}/${z}/${row}/${((col % n) + n) % n}.jpeg`
      tiles.push({ key: `${z}/${row}/${col}`, href, x: origin + col * size, y: row * size, size })
    }
  }
  return tiles
}

/** 조각 사이에 실금이 보이지 않게 조금씩 겹친다 */
const Photo = memo(({ tiles }: { tiles: Tile[] }) =>
  tiles.map((t) => (
    <image
      key={t.key} href={t.href} x={t.x} y={t.y} width={t.size * 1.004} height={t.size * 1.004} preserveAspectRatio="none"
      onLoad={(e) => e.currentTarget.classList.add('is-in')}
    />
  )))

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


/** 땅은 색이 바뀔 때만 다시 그린다 — 지도가 움직이는 동안에는 창만 옮긴다 */
const Lands = memo(({ lit }: { lit: string }) => {
  const names = new Set(lit.split('|'))
  return LANDS.map((l, i) => <path key={i} d={l.d} className={names.has(l.name) ? 'is-lit' : undefined} />)
})

type OnPhoto = (post: YegrinaPost, index: number) => void

const PlacePosts = ({ place, ko, onPhoto }: { place: VisitedPlace; ko: boolean; onPhoto: OnPhoto }) => {
  const query = useYegrinaPosts({ hasPhotos: true, album: place.name }, true)
  return (
    <>
      <h3>{ko ? place.name : place.en}</h3>
      <PostsState query={query} ko={ko} empty={ko ? '아직 사진이 없어요' : 'No photos yet'}>
        {query.posts.map((post) => (
          <article key={post.id}>
            <p>{dateLabel(post.taken_on, ko, false)}</p>
            <h4>{post.title}</h4>
            <YegrinaSidePhotos posts={[post]} ko={ko} withPlaced onPhoto={onPhoto} />
            <YegrinaText post={post} ko={ko} brief="list" />
          </article>
        ))}
        <MorePosts query={query} ko={ko} />
      </PostsState>
    </>
  )
}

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
  const visited = visitedPlaces(albums)
  const kinds = KINDS.filter((k) => visited.some((p) => p.kind === k.key))
  const shown = visited.filter((p) => !kinds.some((k) => k.key === kind) || p.kind === kind)
  const place = visited.find((p) => p.name === album) ?? null
  const region = REGIONS.find((r) => r.key === (place ? place.spot?.region : map)) ?? null
  const regions = REGIONS.map((r) => {
    const places = shown.filter((p) => p.spot?.region === r.key)
    // 한 곳뿐이면 지역 가운데가 아니라 그곳의 제자리에 놓는다 — 성지순례가 유럽 한복판에 서지 않게
    const only = places.length === 1 ? places[0].spot : undefined
    return { ...r, places, at: only?.at ?? r.at, below: only ? only.below : r.below }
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
    const at = PLACES.find((p) => p.name === album)?.spot?.at
    if (!region || !at) return viewOf(region?.box ?? WORLD, ratio)
    const [west, south, east, north] = region.box
    const [w, h] = [(east - west) * 0.3, (north - south) * 0.3]
    return viewOf([at[0] - w, at[1] - h, at[0] + w, at[1] + h], ratio)
  }, [region, album, ratio])
  // 온 세계 사진은 늘 깔아 두고, 가까이 가면 그 위에 자세한 사진을 얹는다
  const far = useMemo(() => (ratio ? tilesOf(viewOf(WORLD, ratio), width) : []), [ratio, width])
  const close = useMemo(() => (region && target ? tilesOf(target, width) : []), [region, target, width])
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
  const names = [
    ...(region ? regions.filter((r) => r.key === region.key) : regions).map((r) => ({ key: r.key as string, title: r[lang], places: r.places })),
    ...(!region && unplaced.length > 0 ? [{ key: 'mission', title: ko ? '선교지' : 'Mission fields', places: unplaced }] : []),
  ]

  return (
    <div className="ygr-map">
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
          <svg className="ygr-map-photo" viewBox={now.view.join(' ')} aria-hidden="true">
            <Photo tiles={far} />
            <Photo tiles={close} />
          </svg>
        )}
        {now && (
          <svg viewBox={now.view.join(' ')} aria-hidden="true">
            <Lands lit={lit} />
            {roads.map((at) => <path key={at.join()} className="ygr-road" d={roadTo(at, now.t)} />)}
          </svg>
        )}
        {now?.t === 1 && (
          <div key={region?.key ?? 'world'} className="ygr-pins">
            {region
              ? near.map((p) => p.spot && (
                  <button key={p.name} type="button" style={spot(p.spot.at)} className={p.spot.below ? 'is-below' : undefined} aria-pressed={p === place} onClick={() => pick(p)}>
                    {p.cover && <img src={p.cover} alt="" decoding="async" />}
                    <b>{nameOf(p)}</b>
                  </button>
                ))
              : regions.map((r) => {
                  const [first] = r.places
                  const only = r.places.length === 1
                  const cover = r.places.find((p) => p.cover)?.cover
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
        <small className="ygr-map-credit">{ko ? '위성 사진 NASA' : 'Imagery NASA'}</small>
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
              {g.places.map((p) => <button key={p.name} type="button" onClick={() => pick(p)}>{nameOf(p)}</button>)}
            </div>
          ))
        )}
      </section>
    </div>
  )
}

export default YegrinaMap
