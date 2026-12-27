/**
 * 예그리나 '다녀온 길'(/yegrina 지도) 땅 모양 생성기.
 *
 * Natural Earth 1:50m 국가 경계(world-atlas, 756KB)를 그대로 실으면 지도 청크가 너무 크다.
 * 이 지도는 마음대로 끌어 보는 지도가 아니라 정해진 창(세계·지역·다녀오신 곳)만 보여 주므로,
 * 점마다 "가장 가까이 보일 때 화면에서 몇 px 인가"를 구해 그 크기에서 0.2px 넘게 어긋나지 않는
 * 점만 덜어 낸다. 가까이 보는 곳(우리나라·유럽 …)은 원본 그대로, 세계 화면에서만 보이는 곳
 * (캐나다·시베리아 해안 …)은 세계 화면에 맞는 만큼만 남는다.
 * 호(arc) 단위로 덜어 내므로 이웃 나라가 함께 쓰는 국경은 그대로 맞물린다. 격자(transform)도 원본과 같다.
 *
 * 실행: node scripts/gen-yegrina-lands.mjs   (Node 22.18+ — placeData.ts 를 그대로 읽는다)
 * placeData.ts 의 REGIONS·PLACES·WORLD 를 고치면(새 지역·새 곳) 다시 돌린다.
 * 투영식·창 계산은 src/pages/Yegrina/YegrinaMap.tsx 와 같아야 한다.
 */
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import { PLACES, REGIONS, WORLD } from '../src/pages/Yegrina/placeData.ts'

const require = createRequire(import.meta.url)
const src = require('world-atlas/countries-50m.json')
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/pages/Yegrina/data/lands.json')

/** 화면에서 이만큼(px)까지는 어긋나도 된다 */
const TOLERANCE_PX = 0.2
/** 지도 칸의 크기(px) — yegrina.css .ygr-map-box: 휴대폰·태블릿은 높이 330, PC 는 440~560 */
const BOXES = [[360, 330], [430, 330], [600, 330], [800, 330], [1023, 330], [1024, 440], [1240, 440], [1024, 560], [1240, 560], [1500, 560]]

// ── YegrinaMap.tsx 와 같은 투영·창 ──
const projection = geoMercator().rotate([-30, 0]).scale(1000 / (2 * Math.PI)).translate([500, 500])
const point = (at) => projection(at) ?? [0, 0]
const WIDEST = 960
const viewOf = ([west, south, east, north], ratio) => {
  const [x0, y0] = point([west, north])
  const [x1, y1] = point([east, south])
  const w = Math.min(WIDEST, Math.max(x1 - x0, (y1 - y0) * ratio))
  const h = w / ratio
  return [(x0 + x1 - w) / 2, h < y1 - y0 ? y0 : (y0 + y1 - h) / 2, w, h]
}
const targets = [WORLD, ...REGIONS.map((r) => r.box)]
for (const p of PLACES) {
  if (!p.spot) continue
  if (p.spot.view) { targets.push(p.spot.view); continue }
  const [west, south, east, north] = REGIONS.find((r) => r.key === p.spot.region).box
  const [w, h] = [(east - west) * 0.3, (north - south) * 0.3]
  targets.push([p.spot.at[0] - w, p.spot.at[1] - h, p.spot.at[0] + w, p.spot.at[1] + h])
}
/** [x0, y0, x1, y1, 지도 1칸이 화면에서 몇 px 인지] */
const scenes = targets.flatMap((box) => BOXES.map(([W, H]) => {
  const [x, y, w, h] = viewOf(box, W / H)
  return [x - w * 0.05, y - h * 0.05, x + w * 1.05, y + h * 1.05, W / w]
}))
const coarsest = Math.min(...scenes.map((s) => s[4]))
const toleranceAt = (x, y) => {
  let px = coarsest
  for (const s of scenes) if (s[4] > px && x >= s[0] && x <= s[2] && y >= s[1] && y <= s[3]) px = s[4]
  return TOLERANCE_PX / px
}

// ── 호를 풀어 점마다 허용 오차를 매기고 덜어 낸다 ──
const { scale, translate } = src.transform
const R = 1000 / (2 * Math.PI)
const flat = (qx, qy) => {
  let lon = qx * scale[0] + translate[0] - 30
  if (lon < -180) lon += 360
  const lat = Math.max(-85, Math.min(85, qy * scale[1] + translate[1]))
  return [500 + (lon * Math.PI / 180) * R, 500 - R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))]
}
const distance = (p, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const len = dx * dx + dy * dy
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}
/** 두 점을 큰 원으로 이으면 곧은 선에서 얼마나 불룩해지는가(지도 칸, 넉넉히 잡은 값) */
const bulge = (a, b) => {
  const lat = 2 * Math.atan(Math.exp((500 - (a[1] + b[1]) / 2) / R)) - Math.PI / 2
  return (((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) / (8 * R)) * Math.abs(Math.sin(lat))
}
/** 호 하나에 적어도 이만큼은 남긴다 — 작은 섬이 선 하나로 눌리지 않게 */
const KEEP_AT_LEAST = 5
const thin = (arc) => {
  let [qx, qy] = [0, 0]
  const pts = arc.map(([dx, dy]) => { qx += dx; qy += dy; return [qx, qy] })
  if (pts.length <= KEEP_AT_LEAST) return pts
  const xy = pts.map(([x, y]) => flat(x, y))
  const tol = xy.map(([x, y]) => toleranceAt(x, y))
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const worst = (i, j) => {
    let [at, most, tight] = [-1, 0, Infinity]
    for (let k = i + 1; k < j; k++) {
      const over = distance(xy[k], xy[i], xy[j]) / tol[k]
      if (over > most) { most = over; at = k }
      if (tol[k] < tight) tight = tol[k]
    }
    // 곧은 선 위의 점이라도 너무 멀리 건너뛰면 안 된다 — 지도는 두 점 사이를 큰 원(대권)으로 잇기 때문에
    // 위도선을 따라가는 국경(북위 49도 미국·캐나다)이 활처럼 휜다
    if (j - i > 1 && most <= 1 && bulge(xy[i], xy[j]) > tight) {
      const mid = [(xy[i][0] + xy[j][0]) / 2, (xy[i][1] + xy[j][1]) / 2]
      let near = Infinity
      for (let k = i + 1; k < j; k++) {
        const d = Math.hypot(xy[k][0] - mid[0], xy[k][1] - mid[1])
        if (d < near) { near = d; at = k }
      }
      most = 2
    }
    return [at, most]
  }
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [i, j] = stack.pop()
    const [at, most] = worst(i, j)
    if (at < 0 || most <= 1) continue
    keep[at] = 1
    stack.push([i, at], [at, j])
  }
  // 너무 적게 남았으면 가장 많이 벗어난 점부터 더 남긴다
  for (let kept = keep.reduce((a, b) => a + b, 0); kept < KEEP_AT_LEAST; kept++) {
    const at = [...keep.keys()].filter((k) => keep[k])
    let [best, most] = [-1, -1]
    for (let n = 0; n + 1 < at.length; n++) {
      const [k, over] = worst(at[n], at[n + 1])
      if (k >= 0 && over > most) { most = over; best = k }
    }
    if (best < 0) break
    keep[best] = 1
  }
  return pts.filter((_, k) => keep[k])
}

// ── 쓰는 호만 남기고 번호를 다시 매긴다(남극은 그리지 않는다) ──
const geometries = src.objects.countries.geometries.filter((g) => g.properties.name !== 'Antarctica')
const renumber = new Map()
const arcs = []
const take = (i) => {
  const from = i < 0 ? ~i : i
  if (!renumber.has(from)) {
    const pts = thin(src.arcs[from])
    renumber.set(from, arcs.length)
    arcs.push(pts.map(([x, y], k) => (k ? [x - pts[k - 1][0], y - pts[k - 1][1]] : [x, y])))
  }
  const to = renumber.get(from)
  return i < 0 ? ~to : to
}
const remap = (a) => (Array.isArray(a) ? a.map(remap) : take(a))
const out = {
  type: 'Topology',
  transform: src.transform,
  objects: { countries: { type: 'GeometryCollection', geometries: geometries.map((g) => ({ type: g.type, arcs: remap(g.arcs), properties: { name: g.properties.name } })) } },
  arcs,
}

// ── 확인: 실제로 그려지는 선이 원본에서 얼마나 벗어났나 ──
// 원본을 그린 선 위의 점(큰 원으로 이은 사이 점 포함)마다 새 선까지의 거리를 잰다
const draw = geoPath(projection).digits(3)
const rings = (t) => new Map(feature(t, t.objects.countries).features.map((f) => [
  f.properties.name,
  (draw(f) ?? '').split('M').filter(Boolean).map((ring) => ring.match(/-?[\d.]+,-?[\d.]+/g).map((s) => s.split(',').map(Number))),
]))
const [before, after] = [rings(src), rings(out)]
const photoLands = new Set(PLACES.flatMap((p) => p.lands ?? []))
let [worstAll, worstPhoto, worstPx] = [['', 0], ['', 0], ['', 0]]
for (const [name, kept] of after) {
  let [most, mostPx] = [0, 0]
  for (const ring of before.get(name)) for (const p of ring) {
    let off = Infinity
    for (const k of kept) for (let i = 0; i < k.length && off > 0; i++) off = Math.min(off, distance(p, k[i], k[(i + 1) % k.length]))
    if (off > most) most = off
    // 그 점이 가장 가까이 보일 때 화면에서는 몇 px 인가
    const px = (off * TOLERANCE_PX) / toleranceAt(p[0], p[1])
    if (px > mostPx) mostPx = px
  }
  if (most > worstAll[1]) worstAll = [name, most]
  if (mostPx > worstPx[1]) worstPx = [name, mostPx]
  if (photoLands.has(name) && most > worstPhoto[1]) worstPhoto = [name, most]
}
if (worstPx[1] > TOLERANCE_PX * 3) throw new Error(worstPx[0] + ': 화면에서 ' + worstPx[1].toFixed(2) + 'px 어긋난다')

mkdirSync(dirname(OUT), { recursive: true })
const text = JSON.stringify(out)
writeFileSync(OUT, text + '\n')
const count = (t) => t.arcs.reduce((n, a) => n + a.length, 0)
console.log('점', count(src), '→', count(out), '| 크기', JSON.stringify(src).length, '→', text.length)
console.log('가장 많이 어긋난 곳 — 화면(px)', worstPx, '| 지도 칸', worstAll, '| 사진 채우는 나라(지도 칸)', worstPhoto)
