// 3D 마을 — 집·광장(우물·가게)·나루·밭 돌담·양 우리·배. 모두 코드로 짓고 한 덩어리로 합친다(모델 파일 없음).
import * as THREE from 'three'
import { Builder, jarGeo, rng } from './build'
import { HOUSES, PEN, PLAZA, PLOTS, groundH, shoreZ, type House } from './layout'

const PLASTER = ['#ecdcbd', '#e4d0aa', '#f1e3c8', '#dcc79f', '#e9d6b4', '#d8c6a6', '#efe6d2']
const STONE = ['#8d8478', '#7b746b', '#9a8f80', '#857a6c']
const ROOF = ['#cdb692', '#c4ab86', '#d3bf9d']
const CLOTH = ['#b5533c', '#3f6f8a', '#d9b25a', '#7d8f5a', '#8a5a7a', '#c98a4a']
const CLAY = ['#b9653e', '#a8552f', '#c47a4c']
const WOOD = '#7a5232'
const WOOD_D = '#5a3b24'
const DARK = '#2e231c'
const CREAM = '#f1e7d2'

type R = () => number
const pick = <T,>(r: R, a: readonly T[]) => a[Math.floor(r() * a.length)]

const jar = (b: Builder, r: R, x: number, y: number, z: number, s = 1) =>
  b.add(jarGeo(s), pick(r, CLAY), x, y, z, { ry: r() * 6, shade: 0.2 })

/** 줄무늬 천 — 좁은 띠를 번갈아 놓는다 */
const stripes = (b: Builder, w: number, d: number, x: number, y: number, z: number, a: string, c: string, tilt: number) => {
  const n = Math.max(4, Math.round(w / 0.45))
  for (let i = 0; i < n; i++) b.box(w / n, 0.05, d, x - w / 2 + (i + 0.5) * (w / n), y, z, i % 2 ? c : a, { rx: tilt })
}

const windowAt = (b: Builder, r: R, x: number, y: number, z: number, ry: number) => {
  const c = Math.cos(ry)
  const s = Math.sin(ry)
  b.box(0.5, 0.62, 0.1, x, y, z, DARK, { ry })
  b.box(0.72, 0.1, 0.18, x + s * 0.03, y + 0.62, z + c * 0.03, WOOD_D, { ry })
  b.box(0.66, 0.07, 0.2, x + s * 0.04, y - 0.07, z + c * 0.04, WOOD, { ry })
  if (r() < 0.45) {
    for (const k of [-1, 1]) b.box(0.24, 0.6, 0.05, x + c * k * 0.39 + s * 0.05, y + 0.01, z - s * k * 0.39 + c * 0.05, WOOD, { ry })
  }
}

const house = (b: Builder, h: House) => {
  const r = rng(h.seed)
  const { w, d } = h
  const H = h.h
  b.at(h.x, groundH(h.x, h.z) + 0.25, h.z, h.ry)
  const wall = pick(r, PLASTER)
  const trim = pick(r, PLASTER)
  // 돌 밑단(비탈에서는 아래로 깊이 박힌다) + 흙벽
  b.box(w + 0.3, 3.4, d + 0.3, 0, -3.0, 0, pick(r, STONE), { shade: 0.35 })
  b.box(w, H, d, 0, 0, 0, wall, { shade: 0.2 })
  // 평지붕 바닥 + 난간
  b.box(w - 0.5, 0.06, d - 0.5, 0, H, 0, pick(r, ROOF))
  const t = 0.3
  b.box(w + 0.1, 0.42, t, 0, H, d / 2 - t / 2 + 0.05, trim)
  b.box(w + 0.1, 0.42, t, 0, H, -d / 2 + t / 2 - 0.05, trim)
  b.box(t, 0.42, d - 0.4, w / 2 - t / 2 + 0.05, H, 0, trim)
  b.box(t, 0.42, d - 0.4, -w / 2 + t / 2 - 0.05, H, 0, trim)

  // 문
  const dx = (r() - 0.5) * (w - 3)
  const fz = d / 2
  b.box(1.0, 1.95, 0.12, dx, 0, fz, DARK)
  b.box(0.82, 1.8, 0.1, dx + 0.05, 0, fz + 0.04, r() < 0.5 ? WOOD : '#8a6240')
  b.box(1.4, 0.18, 0.26, dx, 1.95, fz + 0.04, WOOD_D)
  b.box(1.5, 0.16, 0.6, dx, -0.05, fz + 0.3, '#a89a86')
  // 창 — 앞·옆·뒤
  const wx = dx > 0 ? dx - 1.9 - r() * 0.6 : dx + 1.9 + r() * 0.6
  windowAt(b, r, wx, 1.45, fz, 0)
  if (w > 8.5) windowAt(b, r, -wx * 0.9, 1.45, fz, 0)
  windowAt(b, r, w / 2, 1.5, (r() - 0.5) * (d - 2.4), Math.PI / 2)
  windowAt(b, r, -w / 2, 1.5, (r() - 0.5) * (d - 2.4), -Math.PI / 2)
  windowAt(b, r, (r() - 0.5) * (w - 2.4), 1.5, -fz, Math.PI)
  // 서까래 끝
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 0.95) {
    b.cyl(0.07, 0.07, 0.34, x, H - 0.48, fz + 0.1, WOOD_D, 5, { rx: Math.PI / 2 })
    b.cyl(0.07, 0.07, 0.34, x, H - 0.48, -fz - 0.1, WOOD_D, 5, { rx: Math.PI / 2 })
  }

  // 지붕 위 살림 — 항아리·깔개·바구니·널어 둔 것
  const roofSpot = () => [(r() - 0.5) * (w - 2), (r() - 0.5) * (d - 2)] as const
  for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) {
    const [x, z] = roofSpot()
    jar(b, r, x, H + 0.06, z, 0.8 + r() * 0.5)
  }
  if (r() < 0.6) {
    const [x, z] = roofSpot()
    b.box(1.5 + r(), 0.04, 1 + r() * 0.5, x, H + 0.07, z, pick(r, CLOTH), { ry: r() * 3 })
  }
  if (r() < 0.5) {
    const [x, z] = roofSpot()
    b.cyl(0.42, 0.32, 0.16, x, H + 0.06, z, '#b48a52', 9)
    b.cyl(0.36, 0.36, 0.04, x, H + 0.2, z, pick(r, ['#d9a444', '#9c3b2e', '#c9b27a']), 9)
  }

  if (h.upper) {
    // 다락방 — 지붕 한쪽 구석
    const uw = w * 0.46
    const ud = d * 0.62
    const ux = (dx > 0 ? -1 : 1) * (w / 2 - uw / 2)
    const uz = -d / 2 + ud / 2
    b.box(uw, 2.3, ud, ux, H, uz, pick(r, PLASTER), { shade: 0.15 })
    b.box(uw + 0.2, 0.2, ud + 0.2, ux, H + 2.3, uz, trim)
    b.box(0.8, 1.6, 0.1, ux, H + 0.05, uz + ud / 2, DARK)
    windowAt(b, r, ux - Math.sign(ux) * uw / 2, H + 1, uz, ux > 0 ? -Math.PI / 2 : Math.PI / 2)
  } else if (h.dome) {
    b.add(new THREE.SphereGeometry(Math.min(w, d) * 0.28, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#f3ecdc', 0, H + 0.05, 0, { shade: 0.12 })
  }

  if (h.stair) {
    // 바깥 계단 — 옆벽을 따라 지붕으로
    const side = dx > 0 ? 1 : -1
    const n = Math.round(H / 0.3)
    for (let i = 0; i < n; i++) {
      const sh = ((i + 1) * H) / n
      b.box(0.95, sh, 0.42, side * (w / 2 + 0.47), 0, d / 2 - 0.4 - i * 0.42, wall, { shade: 0.15 })
    }
  } else if (r() < 0.5) {
    // 사다리
    const lx = (r() - 0.5) * (w - 2)
    for (const k of [-0.22, 0.22]) b.box(0.06, H + 0.9, 0.06, lx + k, 0, -fz - 0.42, WOOD, { rx: -0.2 })
    for (let y = 0.4; y < H + 0.5; y += 0.42) b.box(0.5, 0.05, 0.05, lx, y, -fz - 0.5 + y * 0.2, WOOD)
  }

  if (h.awning) {
    // 문 옆 그늘막
    const ax = dx > 0 ? dx - 2.6 : dx + 2.6
    const [c1, c2] = r() < 0.5 ? ['#e8dcc4', '#c9b48c'] : [pick(r, CLOTH), '#efe4cf']
    stripes(b, 2.6, 1.7, ax, 2.25, fz + 0.85, c1, c2, 0.26)
    for (const k of [-1.2, 1.2]) b.cyl(0.05, 0.05, 2.05, ax + k, 0, fz + 1.6, WOOD_D, 5)
    b.box(1.6, 0.4, 0.5, ax, 0, fz + 0.5, '#b8a58c')
    jar(b, r, ax + 1.0, 0, fz + 0.45, 1.1)
  } else {
    jar(b, r, dx + 0.95, 0, fz + 0.4, 1.2)
    if (r() < 0.6) jar(b, r, dx - 0.95, 0, fz + 0.38, 0.9)
  }

  if (h.yard) {
    // 뒷마당 — 낮은 담 + 화덕 + 항아리
    const yd = 3.2
    const yw = w * 0.9
    const zb = -fz - yd
    const wc = pick(r, STONE)
    b.box(0.32, 1.15, yd, -yw / 2, -0.3, -fz - yd / 2, wc, { shade: 0.2 })
    b.box(0.32, 1.15, yd, yw / 2, -0.3, -fz - yd / 2, wc, { shade: 0.2 })
    const gate = (r() - 0.5) * (yw - 3)
    b.box(yw / 2 + gate - 0.6, 1.15, 0.32, -yw / 2 + (yw / 2 + gate - 0.6) / 2, -0.3, zb, wc, { shade: 0.2 })
    b.box(yw / 2 - gate - 0.6, 1.15, 0.32, yw / 2 - (yw / 2 - gate - 0.6) / 2, -0.3, zb, wc, { shade: 0.2 })
    const ox = (r() < 0.5 ? -1 : 1) * (yw / 2 - 1)
    b.add(new THREE.SphereGeometry(0.62, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#b98a62', ox, 0, zb + 1, { shade: 0.2 })
    b.box(0.36, 0.3, 0.1, ox, 0.02, zb + 1.6, DARK)
    jar(b, r, -ox * 0.6, 0, zb + 0.8, 1.2)
    jar(b, r, -ox * 0.6 + 0.6, 0, zb + 1, 0.8)
    // 빨랫줄
    if (r() < 0.6) {
      b.cyl(0.04, 0.04, 1.9, -yw / 2 + 0.6, 0, -fz - 1.2, WOOD_D, 5)
      b.cyl(0.04, 0.04, 1.9, yw / 2 - 0.6, 0, -fz - 1.2, WOOD_D, 5)
      b.box(yw - 1.2, 0.02, 0.02, 0, 1.8, -fz - 1.2, '#8a7558')
      for (let x = -yw / 2 + 1.2; x < yw / 2 - 1.2; x += 0.9 + r() * 0.5) {
        b.box(0.6, 0.7 + r() * 0.3, 0.03, x, 1.05, -fz - 1.2, pick(r, [...CLOTH, CREAM, CREAM]))
      }
    }
  }
}

/** 광장 — 우물과 가게 셋 */
const plaza = (b: Builder) => {
  const r = rng(404)
  const y = groundH(PLAZA.x, PLAZA.z)
  b.at(PLAZA.x, y, PLAZA.z, 0)
  // 우물
  b.cyl(1.15, 1.25, 0.85, 0, -0.1, 0, '#9a8f80', 12, { shade: 0.25 })
  b.cyl(0.85, 0.85, 0.02, 0, 0.72, 0, '#2a4a5a', 12)
  b.cyl(1.9, 2.0, 0.14, 0, -0.08, 0, '#b0a590', 14)
  for (const k of [-1, 1]) b.cyl(0.08, 0.09, 2.2, k * 1.0, 0, 0, WOOD_D, 6)
  b.cyl(0.07, 0.07, 2.3, 0, 2.1, 0, WOOD, 6, { rz: Math.PI / 2 })
  b.cyl(0.14, 0.11, 0.24, 0.2, 1.2, 0, WOOD, 7)
  b.box(0.02, 0.75, 0.02, 0.2, 1.42, 0, '#8a7558')
  b.box(1.6, 0.4, 0.55, 2.4, 0, 1.2, '#a39884', { ry: 0.5 })

  // 가게 — 차양 + 좌판
  const stalls: [number, number, number, string][] = [
    [-3.9, 2.6, 0.9, '#c8503f'],
    [3.6, -3.2, -2.2, '#3f6f8a'],
    [-3.4, -3.4, 2.4, '#d9a444'],
  ]
  for (const [sx, sz, ry, col] of stalls) {
    b.at(PLAZA.x + sx, groundH(PLAZA.x + sx, PLAZA.z + sz), PLAZA.z + sz, ry)
    for (const [px, pz, ph] of [[-1.3, -0.8, 2.3], [1.3, -0.8, 2.3], [-1.3, 0.8, 1.9], [1.3, 0.8, 1.9]]) b.cyl(0.05, 0.06, ph, px, 0, pz, WOOD_D, 5)
    stripes(b, 3.1, 2.1, 0, 2.08, 0, col, '#f3e6cf', 0.24)
    b.box(2.5, 0.08, 1.1, 0, 0.82, 0, WOOD)
    for (const [px, pz] of [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]]) b.box(0.08, 0.82, 0.08, px, 0, pz, WOOD_D)
    const goods = ['#d9a444', '#9c3b2e', '#6f8a3a', '#d68a3a', '#e6d7b0', '#7a4a6a']
    for (let i = 0; i < 4; i++) {
      const bx = -0.95 + i * 0.63
      b.cyl(0.26, 0.2, 0.14, bx, 0.9, 0, '#b48a52', 8)
      const g = pick(r, goods)
      for (let k = 0; k < 5; k++) b.ball(0.085, bx + (r() - 0.5) * 0.28, 1.07, (r() - 0.5) * 0.28, g, 0)
    }
    b.box(0.55, 0.4, 0.55, -1.7, 0, 0.9, WOOD)
    b.box(0.5, 0.36, 0.5, -1.75, 0.4, 0.95, '#8a6240', { ry: 0.4 })
    jar(b, r, 1.75, 0, 0.9, 1.5)
    jar(b, r, 2.15, 0, 0.4, 1.0)
    b.box(1.8, 0.03, 1.2, 0.2, 0.02, 1.9, pick(r, CLOTH), { ry: 0.1 })
  }
}

/** 배 — 뱃머리가 +X. 돛을 올린 배(사람 탐)와 뭍에 올려 둔 배 */
const boat = (b: Builder, r: R, sail: boolean, crew = 0) => {
  const shape = new THREE.Shape()
  shape.moveTo(-3.1, 0)
  shape.quadraticCurveTo(-2.2, 1.05, 0.2, 1.0)
  shape.quadraticCurveTo(2.5, 0.9, 3.4, 0)
  shape.quadraticCurveTo(2.5, -0.9, 0.2, -1.0)
  shape.quadraticCurveTo(-2.2, -1.05, -3.1, 0)
  const hull = new THREE.ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.28, bevelSize: 0.2, bevelSegments: 2, curveSegments: 8 })
  hull.rotateX(-Math.PI / 2)
  b.add(hull, pick(r, ['#7a5233', '#6b4a30', '#86603c']), 0, 0, 0, { shade: 0.35 })
  const deck = new THREE.ShapeGeometry(shape, 8)
  deck.rotateX(-Math.PI / 2)
  b.add(deck, '#b58a5c', 0, 0.6, 0, { sx: 0.93, sz: 0.86 })
  for (const x of [-1.6, 0, 1.5]) b.box(0.28, 0.1, 1.9, x, 0.72, 0, WOOD)
  b.cyl(0.07, 0.09, 4.8, 0.4, 0.5, 0, WOOD_D, 6)
  if (sail) {
    b.cyl(0.05, 0.05, 3.4, 0.4, 4.9, 0, WOOD, 5, { rx: Math.PI / 2, ry: 0.5 })
    const sg = new THREE.PlaneGeometry(3.2, 3.4, 5, 4)
    const sp = sg.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin(((sp.getX(i) + 1.6) / 3.2) * Math.PI) * 0.5 * (0.5 + (1.7 - sp.getY(i)) / 3.4))
    sg.computeVertexNormals()
    b.add(sg, CREAM, 0.55, 3.2, 0, { ry: Math.PI / 2 + 0.5, shade: 0.1 })
  } else {
    b.cyl(0.14, 0.14, 3.2, 0.4, 3.0, 0, CREAM, 6, { rx: Math.PI / 2, ry: 0.2 })
    b.box(1.6, 0.14, 1.2, -1.2, 0.74, 0, '#9a8a6a')
  }
  // 어부 — 작게 앉은 사람
  for (let i = 0; i < crew; i++) {
    const x = -1.6 + i * 2.6
    const robe = pick(r, ['#6f8aa3', '#a9925a', '#9c5f52', '#7d9370'])
    b.cyl(0.16, 0.3, 0.62, x, 0.78, 0.2, robe, 7)
    b.ball(0.15, x, 1.56, 0.2, '#dba77c', 1)
    b.add(new THREE.SphereGeometry(0.165, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), pick(r, ['#2c1d13', '#d9c7a6']), x, 1.58, 0.2)
  }
}

/** 나루 — 돌 방파제·그물 건조대·올려 둔 배 */
const harbor = (b: Builder) => {
  const r = rng(808)
  const jx = -8
  const z0 = shoreZ(jx)
  b.at(0, 0, 0, 0)
  for (let i = 0; i < 9; i++) {
    const z = z0 + 3 - i * 1.9
    b.box(2.7 + (r() - 0.5) * 0.2, 4.2, 1.95, jx + (r() - 0.5) * 0.12, -3.5 + (r() - 0.5) * 0.08, z, pick(r, STONE), { shade: 0.3 })
  }
  for (const z of [z0 - 4, z0 - 9, z0 - 12.6]) for (const k of [-1, 1]) b.cyl(0.14, 0.16, 1.5, jx + k * 1.2, 0.2, z, WOOD_D, 6)
  b.box(0.9, 0.4, 0.6, jx - 0.5, 0.7, z0 - 6, WOOD)
  b.cyl(0.3, 0.24, 0.2, jx + 0.5, 0.7, z0 - 7.4, '#b48a52', 8)
  b.cyl(0.35, 0.35, 0.12, jx + 0.4, 0.7, z0 - 10.5, '#8a7558', 9)

  // 그물 건조대
  for (const [x, ry] of [[-20, 0.2], [4, -0.3], [16, 0.1], [-34, 0.4]] as const) {
    const z = shoreZ(x) + 5.5
    b.at(x, groundH(x, z), z, ry)
    for (const k of [-1.6, 1.6]) {
      b.cyl(0.05, 0.06, 2.1, k, 0, -0.35, WOOD_D, 5, { rx: 0.18 })
      b.cyl(0.05, 0.06, 2.1, k, 0, 0.35, WOOD_D, 5, { rx: -0.18 })
    }
    b.cyl(0.04, 0.04, 3.6, 0, 2.02, 0, WOOD, 5, { rz: Math.PI / 2 })
    b.box(3.0, 1.5, 0.04, 0, 0.5, 0.12, '#a5946c', { rx: 0.1 })
    b.box(2.6, 1.2, 0.04, 0.1, 0.78, -0.12, '#8f8262', { rx: -0.1 })
    b.cyl(0.3, 0.24, 0.22, 2.2, 0, 0.6, '#b48a52', 8)
  }
  // 뭍에 올려 둔 배
  for (const [x, ry, tilt] of [[-26, 1.25, 0.16], [9, 1.9, -0.14], [22, 1.5, 0.12], [-44, 1.7, -0.1]] as const) {
    const z = shoreZ(x) + 2.4
    b.base.makeRotationFromEuler(new THREE.Euler(tilt, ry, 0, 'YXZ')).setPosition(x, groundH(x, z) + 0.12, z)
    boat(b, r, false)
  }
  // 방파제에 매어 둔 배
  b.at(jx + 3, -0.32, z0 - 8, 1.5)
  boat(b, r, false)
}

/** 밭 돌담·양 우리·길가 돌 */
const walls = (b: Builder) => {
  const r = rng(515)
  b.at(0, 0, 0, 0)
  const stoneRun = (x0: number, z0: number, x1: number, z1: number, skip?: [number, number]) => {
    const len = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.round(len / 1.1)
    const ry = Math.atan2(-(z1 - z0), x1 - x0)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      if (skip && t > skip[0] && t < skip[1]) continue
      const x = x0 + (x1 - x0) * t
      const z = z0 + (z1 - z0) * t
      b.box(len / n + 0.08, 0.5 + r() * 0.22, 0.42 + r() * 0.12, x, groundH(x, z) - 0.15, z, pick(r, STONE), { ry: ry + (r() - 0.5) * 0.08, shade: 0.25 })
    }
  }
  for (const p of PLOTS) {
    const c = Math.cos(p.ry)
    const s = Math.sin(p.ry)
    const corner = (lx: number, lz: number) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c] as const
    const w = p.w / 2 + 0.5
    const d = p.d / 2 + 0.5
    const cs = [corner(-w, -d), corner(w, -d), corner(w, d), corner(-w, d)]
    cs.forEach((a, i) => {
      const n = cs[(i + 1) % 4]
      stoneRun(a[0], a[1], n[0], n[1], i === 0 ? [0.42, 0.58] : undefined)
    })
  }
  // 양 우리 — 둥근 돌담 + 그늘 지붕
  const N = 30
  for (let i = 0; i < N; i++) {
    if (i >= 6 && i <= 7) continue
    const a0 = (i / N) * Math.PI * 2
    const a1 = ((i + 1) / N) * Math.PI * 2
    stoneRun(PEN.x + Math.cos(a0) * PEN.r, PEN.z + Math.sin(a0) * PEN.r, PEN.x + Math.cos(a1) * PEN.r, PEN.z + Math.sin(a1) * PEN.r)
  }
  const sx = PEN.x - 2.6
  const sz = PEN.z - 2.8
  const sy = groundH(sx, sz)
  for (const [x, z] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) b.cyl(0.07, 0.08, 1.7, sx + x, sy, sz + z, WOOD_D, 5)
  b.box(3.4, 0.16, 2.6, sx, sy + 1.7, sz, '#b89a5e', { rx: 0.1 })
  b.box(1.4, 0.3, 0.5, PEN.x + 2.4, groundH(PEN.x + 2.4, PEN.z + 2) - 0.02, PEN.z + 2, '#9a8f80')
}

export const buildVillage = () => {
  const b = new Builder()
  HOUSES.forEach(h => house(b, h))
  plaza(b)
  harbor(b)
  walls(b)
  return b.build()
}

/** 돛배 하나(바다 위를 떠다니는 배) */
/** 빈 배(돛을 내린) — 사람은 무대가 따로 태운다 */
export const buildBoatHull = (seed: number) => {
  const b = new Builder()
  boat(b, rng(seed), false, 0)
  return b.build()
}

export const buildSailBoat = (seed: number) => {
  const b = new Builder()
  boat(b, rng(seed), true, 2)
  return b.build()
}
