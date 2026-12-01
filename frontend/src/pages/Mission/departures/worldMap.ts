// 등불 지도(LampMap) 재료 — 실제 국경(world-atlas 110m) + 그리기 도구.
// LampMap 청크에만 실린다(약 100KB) — 라우트 로더가 화면 청크와 나란히 미리 받는다(lampMapLoader.ts).

import { feature, merge, mesh } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { Feature, MultiLineString, MultiPolygon, Polygon } from 'geojson'
import type { GeoProjection } from 'd3-geo'
import countriesTopo from 'world-atlas/countries-110m.json'

type CountryProps = { name: string }
const topo = countriesTopo as unknown as Topology<{ countries: GeometryCollection<CountryProps> }>
const nameOf = (g: { properties?: unknown }) => (g.properties as CountryProps | undefined)?.name

export type CountryFeature = Feature<Polygon | MultiPolygon, CountryProps>
// 남극은 뺀다 — 선교지가 없고 평면 지도 아래를 띠처럼 채운다
export const COUNTRIES = (feature(topo, topo.objects.countries).features as CountryFeature[]).filter(
  f => f.properties.name !== 'Antarctica',
)
/** 나라 경계 없이 하나로 합친 땅 — 해안 물빛·땅 그림자용 */
export const LAND = merge(
  topo,
  topo.objects.countries.geometries.filter(
    g => (g.type === 'Polygon' || g.type === 'MultiPolygon') && nameOf(g) !== 'Antarctica',
  ) as Parameters<typeof merge>[1],
)
export const BORDERS = mesh(topo, topo.objects.countries, (a, b) => a !== b) as MultiLineString

/** 부천 — 출발지 */
export const ORIGIN: [number, number] = [126.78, 37.5]
export const ORIGIN_COUNTRY = 'South Korea'

/** 선교지 한글 이름 → 지도 데이터의 나라 이름. 새 선교지를 넣으면 여기도 한 줄 */
export const COUNTRY_EN: Record<string, string> = {
  튀르키예: 'Turkey', 베트남: 'Vietnam', 태국: 'Thailand', 미얀마: 'Myanmar', 인도네시아: 'Indonesia',
  인도: 'India', 네팔: 'Nepal', 말레이시아: 'Malaysia', 필리핀: 'Philippines', 요르단: 'Jordan',
  위구르: 'China', 일본: 'Japan', 중국: 'China', 캄보디아: 'Cambodia', 포르투갈: 'Portugal',
  키르기스스탄: 'Kyrgyzstan', 아제르바이잔: 'Azerbaijan', 독일: 'Germany', 코소보: 'Kosovo',
  러시아: 'Russia', '러시아 연해주': 'Russia', 알바니아: 'Albania', 우크라이나: 'Ukraine',
  잠비아: 'Zambia', 우간다: 'Uganda', 남아프리카공화국: 'South Africa', 모로코: 'Morocco',
  탄자니아: 'Tanzania', 파라과이: 'Paraguay', 페루: 'Peru',
}

/** 평면 지도: 위도 띠(latTop~latBot)와 중심 경도 ±lngSpan 이 상자에 들어오게 크기·위치를 맞춘다 */
export const fitBand = (proj: GeoProjection, W: number, H: number, latTop: number, latBot: number, pad: number, lngSpan: number) => {
  proj.scale(1).translate([0, 0])
  const c = -proj.rotate()[0]
  const left = proj([c - lngSpan, 0])![0]
  const right = proj([c + lngSpan, 0])![0]
  const top = proj([c, latTop])![1]
  const bot = proj([c, latBot])![1]
  const s = Math.min((W - pad * 2) / (right - left), (H - pad * 2) / (bot - top))
  proj.scale(s).translate([W / 2 - ((left + right) / 2) * s, H / 2 - ((top + bot) / 2) * s])
  return proj
}

// ── 그리기 도구 ──────────────────────────────────────
export interface MapInk {
  lamp: string
  core: string
  glow: string // "r,g,b"
  brand: string
  brandRgb: string
  ink: string
  muted: string
  pill: string
  font: string
}

export const lampGlow = (ctx: CanvasRenderingContext2D, x: number, y: number, sc: number, flicker: number, c: MapInk) => {
  const r = 15 * sc * flicker
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${c.glow},0.95)`)
  g.addColorStop(1, `rgba(${c.glow},0)`)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export const originMark = (ctx: CanvasRenderingContext2D, x: number, y: number, sc: number, t: number, c: MapInk, still: boolean) => {
  if (!still) {
    for (let k = 0; k < 2; k++) {
      const p = (t / 2200 + k / 2) % 1
      ctx.strokeStyle = `rgba(${c.brandRgb},${(1 - p) * 0.5})`
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(x, y, (4 + p * 16) * sc, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(x, y, 4.6 * sc, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = c.brand
  ctx.beginPath()
  ctx.arc(x, y, 3.4 * sc, 0, Math.PI * 2)
  ctx.fill()
}

// ── 비행 — 제트 여객기(2026-12-01, 시안 4종 중 'B 이륙·순항·착륙' 채택) ──────────
// 작게 이륙해 높이 오르며 커지고 땅 그림자가 멀어지며 흐려진다. 순항 때만 엔진 두 줄 비행운,
// 선회하면 날개가 기울고, 날개 끝 항법등(빨강·초록)과 꼬리 섬광, 이착륙 땐 기수 착륙등.
// 진행은 이륙 가속 → 일정한 순항 → 착륙 감속. 기체 좌표: 위에서 본 모습, 기수 +x, 길이 약 27.

type Pt = [number, number]
type FlightPath = (u: number) => Pt

/** 이륙~착륙 한 번 걸리는 시간(ms) — 노선 길이 d(px)에 비례해 화면 위 속도가 비슷하게.
 *  (2026-12-01 어지러움 패스: 먼 노선이 3.8초에 화면을 가로지르던 것을 늦췄다) */
export const flightMs = (d: number, sc: number) => clamp(2400 + (d / sc) * 4.5, 3000, 6500)

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const smooth = (x: number) => {
  const k = clamp(x, 0, 1)
  return k * k * (3 - 2 * k)
}

/** 이륙 가속 → 일정한 순항 → 착륙 감속(가속 구간 a) */
const cruiseEase = (raw: number, a = 0.24) => {
  const v = 1 / (1 - a)
  if (raw < a) return (v * raw * raw) / (2 * a)
  if (raw > 1 - a) return 1 - (v * (1 - raw) * (1 - raw)) / (2 * a)
  return v * (raw - a / 2)
}

/** 고도 0~1 — 앞 32% 상승, 뒤 32% 하강 */
const altOf = (r: number) => Math.min(smooth(r / 0.32), smooth((1 - r) / 0.32))

const heading = (B: FlightPath, p: number, h = 0.01): number => {
  const [fx, fy] = B(Math.min(1, p + h))
  const [bx, by] = B(Math.max(0, p - h))
  return Math.atan2(fy - by, fx - bx)
}

/** 선회율 → 기울기(-0.5~0.5). 곡선이 휘는 방향으로 날개가 눕는다 */
const bankOf = (B: FlightPath, p: number) => {
  let d = heading(B, Math.min(1, p + 0.04)) - heading(B, Math.max(0, p - 0.04))
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return clamp(d * 2.4, -0.5, 0.5)
}

const jetFuselage = (ctx: CanvasRenderingContext2D) => {
  ctx.beginPath()
  ctx.moveTo(13.6, 0)
  ctx.bezierCurveTo(13.6, -1.25, 12.2, -1.65, 10.2, -1.65)
  ctx.lineTo(-8.6, -1.5)
  ctx.bezierCurveTo(-11.4, -1.3, -12.9, -0.55, -13.4, 0)
  ctx.bezierCurveTo(-12.9, 0.55, -11.4, 1.3, -8.6, 1.5)
  ctx.lineTo(10.2, 1.65)
  ctx.bezierCurveTo(12.2, 1.65, 13.6, 1.25, 13.6, 0)
  ctx.closePath()
}
/** 주날개 + 수평 꼬리날개 */
const jetWings = (ctx: CanvasRenderingContext2D) => {
  ctx.beginPath()
  for (const s of [-1, 1]) {
    ctx.moveTo(4.6, 1.3 * s)
    ctx.lineTo(-3.6, 12.8 * s)
    ctx.lineTo(-5.6, 13 * s)
    ctx.lineTo(-3.4, 4.2 * s)
    ctx.lineTo(-2.6, 1.3 * s)
    ctx.closePath()
    ctx.moveTo(-8.6, 1.1 * s)
    ctx.lineTo(-12.4, 5.4 * s)
    ctx.lineTo(-13.6, 5.4 * s)
    ctx.lineTo(-12.2, 1 * s)
    ctx.closePath()
  }
}
const ENGINE_Y = 5.3
const jetEngines = (ctx: CanvasRenderingContext2D) => {
  ctx.beginPath()
  for (const y of [-ENGINE_Y, ENGINE_Y]) {
    ctx.moveTo(4.4, y)
    ctx.ellipse(2.4, y, 2, 0.95, 0, 0, Math.PI * 2)
  }
}

/** 기울 때 날개폭이 줄어드는 정도 — 크면 기체가 숨 쉬듯 출렁여 어지럽다 */
const ROLL_K = 0.18

interface JetLook {
  bank: number
  dark: boolean
  brand: string
  shadowOff: number
  shadowSoft: number
  shadowAlpha: number
}

const drawJet = (ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, s: number, o: JetLook) => {
  const roll = 1 - Math.abs(o.bank) * ROLL_K // 기울면 날개폭이 줄어 보인다
  // 그림자 — 해가 왼쪽 위, 고도가 높을수록 멀고 흐리게(실루엣을 조금씩 키워 겹쳐 번짐을 낸다)
  ctx.save()
  ctx.translate(x + o.shadowOff, y + o.shadowOff * 1.15)
  ctx.rotate(ang)
  ctx.scale(s, s)
  ctx.fillStyle = o.dark ? '#000' : '#0d2a4a'
  const layers = 4
  for (let k = 0; k < layers; k++) {
    const g = 1 + (k / layers) * o.shadowSoft
    ctx.save()
    ctx.scale(g, g * roll)
    ctx.globalAlpha = o.shadowAlpha / layers
    jetFuselage(ctx)
    ctx.fill()
    jetWings(ctx)
    ctx.fill()
    jetEngines(ctx)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.scale(s, s * roll)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 0.5
  ctx.strokeStyle = o.dark ? 'rgba(0,0,0,0.6)' : 'rgba(20,38,66,0.78)'
  // 날개 — 기운 쪽은 살짝 어둡게
  const flat = Math.abs(o.bank) < 0.05
  const wg = ctx.createLinearGradient(0, -13, 0, 13)
  wg.addColorStop(0, flat ? '#e9eef4' : o.bank > 0 ? '#eef2f7' : '#c9d2de')
  wg.addColorStop(0.5, '#f7f9fc')
  wg.addColorStop(1, flat ? '#dfe5ed' : o.bank > 0 ? '#c9d2de' : '#eef2f7')
  ctx.fillStyle = wg
  jetWings(ctx)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#7d8896'
  jetEngines(ctx)
  ctx.fill()
  ctx.fillStyle = '#3a434f'
  ctx.beginPath()
  for (const ey of [-ENGINE_Y, ENGINE_Y]) {
    ctx.moveTo(4.45, ey)
    ctx.ellipse(4, ey, 0.45, 0.7, 0, 0, Math.PI * 2)
  }
  ctx.fill()
  // 동체 — 위가 빛 받는 원통
  const fg = ctx.createLinearGradient(0, -1.7, 0, 1.7)
  fg.addColorStop(0, '#d5dce6')
  fg.addColorStop(0.35, '#ffffff')
  fg.addColorStop(1, '#b9c3d0')
  ctx.fillStyle = fg
  jetFuselage(ctx)
  ctx.fill()
  ctx.stroke()
  // 조종석 창
  ctx.fillStyle = '#2b3645'
  ctx.beginPath()
  ctx.moveTo(12.4, -0.75)
  ctx.quadraticCurveTo(13.1, 0, 12.4, 0.75)
  ctx.lineTo(11.7, 0.6)
  ctx.lineTo(11.7, -0.6)
  ctx.closePath()
  ctx.fill()
  // 수직 꼬리날개(위에서 보면 가는 띠) — 브랜드 블루
  ctx.fillStyle = o.brand
  ctx.beginPath()
  ctx.moveTo(-6.8, -0.42)
  ctx.lineTo(-13.2, -0.32)
  ctx.lineTo(-13.2, 0.32)
  ctx.lineTo(-6.8, 0.42)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** 엔진 두 곳에서 뒤로 흐르는 비행운 — 순항 고도에서만, 오래된 쪽일수록 넓게 퍼지고 옅어진다 */
const contrails = (ctx: CanvasRenderingContext2D, B: FlightPath, p: number, s: number, dark: boolean) => {
  const N = 26
  const from = Math.max(0, p - 0.4)
  if (p - from < 0.005) return
  ctx.lineCap = 'round'
  const off = ENGINE_Y * s
  for (const side of [-1, 1]) {
    let prev: Pt | null = null
    for (let k = 0; k <= N; k++) {
      const u = from + ((p - from) * k) / N
      const [px, py] = B(u)
      const a = heading(B, u)
      const pt: Pt = [px - Math.sin(a) * off * side - Math.cos(a) * 1.5 * s, py + Math.cos(a) * off * side - Math.sin(a) * 1.5 * s]
      if (prev) {
        const w = k / N // 0 = 오래됨, 1 = 막 나옴
        const wt = clamp((altOf(u) - 0.55) / 0.35, 0, 1) // 경로 u 로 고도를 근사
        if (wt > 0.01) {
          if (!dark) {
            // 밝은 바다에선 흰 줄이 묻히니 아주 옅은 그늘을 먼저 깐다
            ctx.strokeStyle = `rgba(30,80,140,${(0.1 * w * wt).toFixed(3)})`
            ctx.lineWidth = (1.2 + (1 - w) * 2.2) * s + 0.6
            ctx.beginPath()
            ctx.moveTo(prev[0], prev[1] + 0.8)
            ctx.lineTo(pt[0], pt[1] + 0.8)
            ctx.stroke()
          }
          ctx.strokeStyle = `rgba(255,255,255,${(0.92 * Math.pow(w, 1.3) * wt).toFixed(3)})`
          ctx.lineWidth = (0.7 + (1 - w) * 2.2) * s
          ctx.beginPath()
          ctx.moveTo(prev[0], prev[1])
          ctx.lineTo(pt[0], pt[1])
          ctx.stroke()
        }
      }
      prev = pt
    }
  }
}

const navLight = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${a})`)
  g.addColorStop(0.35, `rgba(${rgb},${a * 0.5})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/** 경로 B(u)를 따라 한 번의 비행 — raw = 0~1 경과 비율 */
export const drawFlight = (
  ctx: CanvasRenderingContext2D,
  B: FlightPath,
  raw: number,
  sc: number,
  t: number,
  c: MapInk,
  dark: boolean,
) => {
  const p = cruiseEase(raw)
  const alt = altOf(raw)
  // 크기 변화는 1.5배까지만(예전 2.4배는 줌이 출렁였다)
  const s = (0.8 + 0.4 * alt) * sc
  contrails(ctx, B, p, s, dark)
  const [x, y] = B(p)
  const ang = heading(B, p)
  // 기울기는 고도와 함께 들고 난다 — 이착륙 끝에서 날개가 튀지 않게
  const bank = bankOf(B, p) * alt
  drawJet(ctx, x, y, ang, s, {
    bank,
    dark,
    brand: c.brand,
    shadowOff: (1.5 + alt * 8) * sc,
    shadowSoft: 0.05 + alt * 0.45,
    shadowAlpha: (dark ? 0.6 : 0.4) * (1 - alt * 0.5),
  })
  // 기체 좌표 → 화면
  const roll = 1 - Math.abs(bank) * ROLL_K
  const at = (lx: number, ly: number): Pt => [
    x + (Math.cos(ang) * lx - Math.sin(ang) * ly) * s,
    y + (Math.sin(ang) * lx + Math.cos(ang) * ly) * s,
  ]
  // 항법등 — 왼쪽 날개 끝 빨강, 오른쪽 초록
  const [lx, ly] = at(-5, -13 * roll)
  const [rx, ry] = at(-5, 13 * roll)
  navLight(ctx, lx, ly, 3.2 * sc, '255,70,70', dark ? 0.95 : 0.85)
  navLight(ctx, rx, ry, 3.2 * sc, '40,220,110', dark ? 0.95 : 0.85)
  // 꼬리등 — 번쩍이는 섬광 대신 천천히 밝아졌다 어두워진다
  const [tx, ty] = at(-13.4, 0)
  navLight(ctx, tx, ty, 3.4 * sc, '255,255,255', 0.35 + 0.3 * Math.sin(t / 420))
  // 착륙등 — 낮게 날 때 기수 앞으로 번지는 빛
  const landing = 1 - smooth(alt / 0.6)
  if (landing > 0.02) {
    const [nx, ny] = at(20, 0)
    navLight(ctx, nx, ny, 9 * sc, dark ? '255,240,200' : '255,250,230', 0.5 * landing)
  }
}

// ── 이름표 — 겹치면 우선순위 낮은 쪽을 숨긴다 ───────────────
export interface LabelItem {
  text: string
  x: number
  y: number
  /** 클수록 먼저 자리를 잡는다 */
  priority: number
  kind: 'pill' | 'origin' | 'code'
}

type Rect = [number, number, number, number]
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

export const placeLabels = (ctx: CanvasRenderingContext2D, items: LabelItem[], sc: number, c: MapInk, W: number, H: number) => {
  const placed: Rect[] = []
  const fs = 11 * sc
  const sorted = [...items].sort((a, b) => b.priority - a.priority)
  for (const it of sorted) {
    const boxed = it.kind !== 'code'
    ctx.font = boxed ? `700 ${fs}px ${c.font}` : `600 ${10 * sc}px ui-monospace, Menlo, Consolas, monospace`
    const w = ctx.measureText(it.text).width
    const padX = boxed ? 7 * sc : 0
    const h = fs + (boxed ? 8 * sc : 2)
    const bw = w + padX * 2
    const gap = 7 * sc
    // 오른쪽 → 왼쪽 → 위 → 아래 순으로 빈자리를 찾는다
    const spots: [number, number][] = [
      [it.x + gap, it.y - h / 2],
      [it.x - gap - bw, it.y - h / 2],
      [it.x - bw / 2, it.y - gap - h],
      [it.x - bw / 2, it.y + gap],
    ]
    const spot = spots.find(([x, y]) => {
      const r: Rect = [x - 2, y - 1, x + bw + 2, y + h + 1]
      return x > 2 && y > 2 && x + bw < W - 2 && y + h < H - 2 && !placed.some(p => hit(p, r))
    })
    if (!spot) continue
    const [x, y] = spot
    placed.push([x - 2, y - 1, x + bw + 2, y + h + 1])
    if (boxed) {
      ctx.save()
      ctx.shadowColor = 'rgba(15,30,60,0.22)'
      ctx.shadowBlur = 6 * sc
      ctx.shadowOffsetY = 2 * sc
      ctx.fillStyle = it.kind === 'origin' ? c.brand : c.pill
      ctx.beginPath()
      ctx.roundRect(x, y, bw, h, h / 2)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = it.kind === 'origin' ? '#fff' : c.ink
    } else {
      ctx.fillStyle = c.muted
    }
    ctx.textBaseline = 'middle'
    ctx.fillText(it.text, x + padX, y + h / 2 + 0.5)
    ctx.textBaseline = 'alphabetic'
  }
}
