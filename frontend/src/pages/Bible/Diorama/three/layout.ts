// 3D 마을 배치 — 단위는 미터(사람 키 1.6). X 동쪽, Z 남쪽, Y 위. 북쪽이 갈릴리 바다.
// 바닷가 마을 → 밭과 올리브 숲 → 남쪽 언덕("산에 올라가 앉으시니"). 예수님은 언덕 비탈에서 북쪽(무리·바다)을 보고 앉으신다.
// 그래서 남쪽에서 보는 우리는 예수님 뒷모습과, 그 너머 무리·마을·바다를 함께 본다.
import * as THREE from 'three'
import type { Board } from '../types'
import { rng } from './build'

export type { Board } from '../types'

export const HALF_X = 80
export const Z_N = -78
export const Z_S = 58
export const SIZE_X = HALF_X * 2
export const SIZE_Z = Z_S - Z_N
export const WATER_Y = 0
export const BLOCK_BOTTOM = -10

export const JESUS_AT = { x: 14, z: 16 }

export const PLAZA = { x: 2.5, z: -24, r: 6.5 }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** 바닷가 선 — 이보다 북쪽(z 가 작으면)은 물 */
export const shoreZ = (x: number) => -40 + 4 * Math.sin(x * 0.045 + 0.6) + 2.2 * Math.sin(x * 0.11 + 2)
/** 바닷가에서 뭍 쪽으로 들어온 거리(음수면 물속) */
export const inland = (x: number, z: number) => z - shoreZ(x)

export const groundH = (x: number, z: number) => {
  const s = inland(x, z)
  if (s < 0) return Math.max(-3.4, s * 0.24)
  const plain = 1.3 * smooth(0, 7, s) + 0.9 * smooth(7, 42, s)
  const hill = 11.5 * Math.exp(-(((x - 18) / 36) ** 2 + ((z - 34) / 25) ** 2))
  const hill2 = 5 * Math.exp(-(((x + 60) / 26) ** 2 + ((z - 46) / 22) ** 2))
  const bumps = 0.28 * Math.sin(x * 0.21 + z * 0.13) + 0.22 * Math.cos(z * 0.17 - x * 0.09) + 0.12 * Math.sin(x * 0.5) * Math.cos(z * 0.43)
  return plain + (hill + hill2 + bumps) * smooth(3, 18, s)
}

const curve = (pts: [number, number][]) =>
  new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')

/** 흙길 — 걷는 사람·나귀가 이 선을 따라 다닌다 */
export const ROADS = {
  main: curve([[-80, -5], [-62, -8], [-44, -10], [-24, -12], [-6, -11], [10, -12], [28, -14], [48, -13], [80, -9]]),
  shore: curve([[-6, -11], [-6.5, -19], [-7, -28], [-8, shoreZ(-8) + 1]]),
  hill: curve([[-6, -11], [-9, -3], [-8, 6], [-4, 15], [2, 24], [10, 31], [19, 35]]),
  south: curve([[-44, -10], [-46, 2], [-50, 16], [-52, 34], [-48, 58]]),
}
export type RoadName = keyof typeof ROADS
export const ROAD_W: Record<RoadName, number> = { main: 3.6, shore: 3, hill: 2.2, south: 2.6 }

const ROAD_PTS = (Object.keys(ROADS) as RoadName[]).map(k => ({
  w: ROAD_W[k],
  pts: ROADS[k].getSpacedPoints(Math.ceil(ROADS[k].getLength() / 1.5)),
}))
/** 가장 가까운 길 가장자리까지 거리(음수면 길 위) */
const roadDistOf = (x: number, z: number) => {
  let d = Infinity
  for (const r of ROAD_PTS) for (const p of r.pts) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - r.w / 2)
  return d
}

export interface House {
  x: number
  z: number
  w: number
  d: number
  h: number
  /** 앞면(문)이 보는 쪽 */
  ry: number
  seed: number
  upper: boolean
  stair: boolean
  yard: boolean
  awning: boolean
  dome: boolean
}

/** 밭 — 가운데·크기·기울기·종류 */
export interface Plot {
  x: number
  z: number
  w: number
  d: number
  ry: number
  kind: 'wheat' | 'veg' | 'fallow' | 'vine'
}
export const PLOTS: Plot[] = [
  { x: -66, z: 6, w: 18, d: 13, ry: 0.12, kind: 'wheat' },
  { x: -68, z: 22, w: 15, d: 12, ry: 0.06, kind: 'veg' },
  { x: -30, z: 4, w: 17, d: 11, ry: -0.1, kind: 'wheat' },
  { x: -32, z: 18, w: 15, d: 11, ry: -0.16, kind: 'vine' },
  { x: -34, z: 32, w: 13, d: 10, ry: -0.2, kind: 'fallow' },
  { x: 58, z: -1, w: 16, d: 11, ry: -0.08, kind: 'veg' },
]
const inPlotOf = (x: number, z: number, margin = 0) =>
  PLOTS.some(p => {
    const c = Math.cos(p.ry)
    const s = Math.sin(p.ry)
    const dx = x - p.x
    const dz = z - p.z
    return Math.abs(dx * c - dz * s) < p.w / 2 + margin && Math.abs(dx * s + dz * c) < p.d / 2 + margin
  })

/** 양 우리 / 언덕에서 풀 뜯는 양 떼 */
export const PEN = { x: -64, z: 40, r: 6 }
export const FLOCK = { x: 46, z: 22, r: 9 }

/** 빈 들에서는 오천 명이 언덕을 넓게 덮는다 — 나무·바위를 이만큼 비워 둔다 */
export const WILD_CROWD_R = 27

/** 판마다 다른 땅 쓰임 — settled 면 길·집·밭·광장·우리가 있다, crowdR 은 무리가 앉는 비탈 반지름 */
const BOARD_LAND: Record<Board, { settled: boolean; crowdR: number }> = {
  village: { settled: true, crowdR: 14 },
  wild: { settled: false, crowdR: WILD_CROWD_R },
}

/** 한 판의 땅을 묻는 함수들 — 땅 그림·나무를 지을 때 그 판 것을 받아 쓴다 */
export interface Land {
  board: Board
  /** 가장 가까운 길 가장자리까지 거리(음수면 길 위). 길이 없는 판은 Infinity */
  roadDist: (x: number, z: number) => number
  inPlot: (x: number, z: number, margin?: number) => boolean
  /** 무리가 앉는 비탈 — 나무·바위·풀을 비워 둔다 */
  inCrowdZone: (x: number, z: number, m?: number) => boolean
  /** 나무·덤불·바위를 놓아도 되는 빈 땅 */
  isFree: (x: number, z: number, m?: number) => boolean
}
export const landOf = (board: Board): Land => {
  const { settled, crowdR } = BOARD_LAND[board]
  const roadDist = settled ? roadDistOf : () => Infinity
  const inPlot = (x: number, z: number, margin = 0) => settled && inPlotOf(x, z, margin)
  const inCrowdZone = (x: number, z: number, m = 0) => Math.hypot(x - JESUS_AT.x, (z - (JESUS_AT.z - 4)) * 1.15) < crowdR + m
  const isFree = (x: number, z: number, m = 1) =>
    Math.abs(x) < HALF_X - 1.5 &&
    z < Z_S - 1.5 &&
    inland(x, z) > 3 &&
    roadDist(x, z) > m &&
    !(settled && nearHouse(x, z, m)) &&
    !inPlot(x, z, m) &&
    !inCrowdZone(x, z, m * 0.5) &&
    (!settled || (Math.hypot(x - PLAZA.x, z - PLAZA.z) > PLAZA.r + m && Math.hypot(x - PEN.x, z - PEN.z) > PEN.r + m))
  return { board, roadDist, inPlot, inCrowdZone, isFree }
}
const VILLAGE = landOf('village')

/** 길을 따라 집을 놓는다 — 서로 겹치지 않고 길·광장·무리 자리를 피한다 */
export const HOUSES: House[] = (() => {
  const r = rng(20261215)
  const out: House[] = []
  const fits = (h: House) => {
    const rad = Math.hypot(h.w, h.d) / 2 + (h.yard ? 1.6 : 0.4)
    if (Math.abs(h.x) > HALF_X - rad - 2) return false
    if (inland(h.x, h.z) < rad + 5) return false
    if (Math.hypot(h.x - PLAZA.x, h.z - PLAZA.z) < PLAZA.r + rad) return false
    if (VILLAGE.inCrowdZone(h.x, h.z, rad)) return false
    if (VILLAGE.inPlot(h.x, h.z, rad)) return false
    if (VILLAGE.roadDist(h.x, h.z) < Math.min(h.w, h.d) / 2 + 0.6) return false
    // 이웃집과는 처마가 닿을 만큼 붙어도 된다(골목 마을) — 몸통끼리만 안 겹치게
    const mine = (h.w + h.d) / 4 + (h.yard ? 1.2 : 0)
    return out.every(o => Math.hypot(o.x - h.x, o.z - h.z) > mine + (o.w + o.d) / 4 + (o.yard ? 1.2 : 0) + 0.9)
  }
  const along = (name: RoadName, from: number, to: number, side: 1 | -1, setback: number, step: number) => {
    const c = ROADS[name]
    const len = c.getLength()
    for (let u = from; u < to; u += step * (0.8 + r() * 0.5)) {
      const t = u / len
      if (t >= 1) break
      const p = c.getPointAt(t)
      const tan = c.getTangentAt(t)
      // 길 옆(왼쪽/오른쪽)으로 물러앉아 길을 본다
      const nx = -tan.z * side
      const nz = tan.x * side
      const w = 6 + r() * 4.5
      const d = 5 + r() * 2.5
      const off = setback + d / 2 + r() * 1.6
      const h: House = {
        x: p.x + nx * off,
        z: p.z + nz * off,
        w,
        d,
        h: 3 + r() * 0.9,
        ry: Math.atan2(-nx, -nz) + (r() - 0.5) * 0.16,
        seed: Math.floor(r() * 1e6),
        upper: r() < 0.32,
        stair: r() < 0.4,
        yard: r() < 0.45,
        awning: r() < 0.35,
        dome: r() < 0.1,
      }
      if (fits(h)) out.push(h)
    }
  }
  const mainLen = ROADS.main.getLength()
  along('main', 12, mainLen - 20, 1, 2.4, 7.5)
  along('main', 14, mainLen - 22, -1, 2.4, 7.5)
  along('shore', 6, ROADS.shore.getLength() - 6, 1, 2.2, 7.5)
  along('shore', 6, ROADS.shore.getLength() - 6, -1, 2.2, 7.5)
  // 뒷줄 — 바닷가 쪽 골목 두 줄과 남쪽 둘째 줄
  along('main', 16, mainLen - 30, -1, 11.5, 8)
  along('main', 20, mainLen - 36, -1, 20.5, 9)
  along('main', 20, mainLen - 44, 1, 11.5, 9)
  along('south', 8, 40, -1, 2.4, 9)
  along('south', 10, 30, 1, 2.4, 10)
  along('hill', 6, 20, -1, 2.2, 9)
  return out
})()

function nearHouse(x: number, z: number, m: number) {
  return HOUSES.some(h => Math.hypot(h.x - x, h.z - z) < Math.hypot(h.w, h.d) / 2 + (h.yard ? 2 : 0.6) + m)
}

export const at = (x: number, z: number, lift = 0) => new THREE.Vector3(x, groundH(x, z) + lift, z)
