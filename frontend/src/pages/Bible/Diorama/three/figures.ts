// 3D 마을 사람 차림(나무 인형의 옷·머릿수건 색) + 짐승·소품 모형. 사람 모양은 pegdoll.ts
import * as THREE from 'three'
import { Builder, rng } from './build'
import type { Look, Person } from '../scene'

const ROBES = ['#b9856a', '#8f6f8f', '#6f8aa3', '#a9925a', '#7d9370', '#c4a27a', '#9c5f52', '#d8c7a4', '#5f7d7a', '#a7745a', '#c9b08a', '#7a6a8c']
const TRIMS = ['#efe4cf', '#e6d2b0', '#d9c7a6', '#c9a66b', '#f3ead8']
const SKINS = ['#e8bc94', '#d9a57c', '#cf9a70', '#f0cba6', '#e2b48a']
const HAIRS = ['#2c1d13', '#3a2617', '#4a2f1c', '#1f1611']
const VEILS = ['#efe4cf', '#d9c7a6', '#c9b6d0', '#b8cbd6', '#e6cfa8', '#cfd8bf']

const DISCIPLE: Record<string, Partial<Look>> = {
  peter: { robe: '#5f7891', trim: '#d8c3a0', hair: 'short', hairColor: '#3a2617', beard: true },
  andrew: { robe: '#a9925a', trim: '#efe4cf', hair: 'short', hairColor: '#4a2f1c', beard: true },
  james: { robe: '#9c5f52', trim: '#e6d2b0', hair: 'wrap', hairColor: '#2c1d13', veil: '#e6d2b0', beard: true },
  john: { robe: '#7d9370', trim: '#efe4cf', hair: 'short', hairColor: '#4a2f1c' },
}

/** 무리 한 사람의 차림 — 종류(남·여·어르신·아이)를 따른다 */
export const lookOf = (p: Person, i: number): Look => {
  const r = rng(i * 7919 + 13)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const base: Look = { robe: pick(ROBES), trim: pick(TRIMS), skin: pick(SKINS), hair: 'short', hairColor: pick(HAIRS) }
  const art = p.kind ?? ''
  if (DISCIPLE[p.id]) return { ...base, ...DISCIPLE[p.id] }
  if (art.includes('elder-woman')) return { ...base, hair: 'veil', veil: '#e9e2d4', hairColor: '#e6e0d4' }
  if (art.includes('elder')) return { ...base, hair: r() < 0.5 ? 'old' : 'wrap', hairColor: '#e6e0d4', veil: pick(TRIMS), beard: true }
  if (art.includes('woman') || art.includes('girl')) return { ...base, hair: 'veil', veil: pick(VEILS), scale: art.includes('girl') ? 0.7 : 0.96 }
  if (art.includes('boy')) return { ...base, hair: 'kid', scale: 0.7 }
  return { ...base, hair: r() < 0.4 ? 'wrap' : 'short', veil: pick(TRIMS), beard: r() < 0.75 }
}

const sphere = (r: number, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h)

/** 양 — 머리가 +X */
export const sheepGeo = (lamb = false) => {
  const b = new Builder()
  const wool = lamb ? '#fffaf0' : '#f6f0e4'
  for (const [x, y, z, s] of [[0, 0.56, 0, 0.36], [0.26, 0.6, 0.08, 0.28], [-0.28, 0.58, -0.05, 0.31], [0.02, 0.76, 0, 0.27], [-0.08, 0.56, 0.16, 0.27]]) {
    b.add(new THREE.IcosahedronGeometry(s, 1), wool, x, y, z)
  }
  b.add(sphere(0.17, 9, 7), '#3f352e', 0.56, 0.68, 0, { sx: 1.25, sy: 0.95, sz: 0.85 })
  b.add(new THREE.IcosahedronGeometry(0.13, 1), wool, 0.5, 0.84, 0)
  for (const s of [-1, 1]) b.add(sphere(0.07, 6, 4), '#3f352e', 0.5, 0.74, s * 0.17, { sy: 0.5, sz: 1.5 })
  for (const [x, z] of [[0.2, 0.14], [0.2, -0.14], [-0.22, 0.14], [-0.22, -0.14]]) b.cyl(0.04, 0.04, 0.36, x, 0, z, '#3f352e', 5)
  return b.build()
}

/** 나귀 몸(다리 빼고) — 머리가 +X, 양옆에 짐 바구니 */
export const donkeyGeo = () => {
  const b = new Builder()
  const c = '#8d7b6a'
  const body = new THREE.CapsuleGeometry(0.27, 0.78, 4, 9)
  body.rotateZ(Math.PI / 2)
  b.add(body, c, 0, 0.98, 0)
  b.cyl(0.13, 0.19, 0.55, 0.62, 0.98, 0, c, 7, { rz: -0.7 })
  b.add(sphere(0.16, 9, 7), c, 0.95, 1.4, 0, { sx: 1.7, sy: 0.9, sz: 0.85 })
  b.add(sphere(0.09, 7, 5), '#d8cbb8', 1.15, 1.36, 0, { sx: 1.1 })
  for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(0.05, 0.28, 5), '#7a6a5a', 0.78, 1.66, s * 0.09, { rz: 0.25, rx: s * 0.2 })
  b.cyl(0.02, 0.03, 0.45, -0.68, 0.72, 0, '#5a4a3e', 5, { rz: -0.25 })
  // 덮개·짐
  b.box(0.7, 0.05, 0.62, -0.02, 1.24, 0, '#b5533c')
  for (const s of [-1, 1]) {
    b.cyl(0.24, 0.19, 0.4, -0.02, 0.92, s * 0.42, '#b48a52', 8)
    b.add(sphere(0.2, 7, 5), s > 0 ? '#d8c7a4' : '#9a8463', -0.02, 1.34, s * 0.42, { sy: 0.7 })
  }
  return b.build()
}
export const donkeyLegGeo = () => new THREE.CylinderGeometry(0.055, 0.045, 0.8, 6).translate(0, -0.4, 0)

/** 갈매기 — 날개 끝을 위아래로 젓는다(scale.y) */
export const birdGeo = () => {
  const g = new THREE.BufferGeometry()
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0.14, 0, 0, -0.14, 0.75, 0.22, -0.05, 0, 0, 0.14, -0.75, 0.22, -0.05, 0, 0, -0.14], 3),
  )
  g.computeVertexNormals()
  return g
}

// ── 오병이어 소품 ─────────────────────────────────────
const BREAD = ['#d9a85c', '#c99448', '#e2b56a']
/** 물고기 한 마리 — 납작한 몸 + 꼬리. 앞은 +X */
const fish = (b: Builder, x: number, y: number, z: number, ry: number) => {
  const keep = b.base.clone()
  b.base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z))
  b.add(sphere(0.06, 9, 6), '#8f9aa0', 0, 0, 0, { sx: 1.9, sy: 0.55, sz: 0.75, shade: 0.4 })
  b.add(new THREE.ConeGeometry(0.045, 0.07, 4), '#7c868c', -0.13, 0, 0, { rz: Math.PI / 2, sz: 0.35 })
  b.base.copy(keep)
}
/** 엮은 바구니 — 아래가 좁고 테두리가 도톰하다. full 이면 남은 떡 조각이 수북하다 */
export const basketGeo = (full: boolean, seed = 1) => {
  const r = rng(seed)
  const b = new Builder()
  const body = new THREE.LatheGeometry(
    [[0, 0], [0.15, 0], [0.2, 0.1], [0.23, 0.2], [0.22, 0.21], [0.19, 0.1], [0.13, 0.015], [0, 0.015]].map(([x, y]) => new THREE.Vector2(x, y)),
    14,
  )
  b.add(body, '#a7804e', 0, 0, 0, { shade: 0.35 })
  // 엮은 결 — 가로 띠 두 줄
  for (const [y, rr] of [[0.07, 0.185], [0.14, 0.215]] as const) {
    const band = new THREE.TorusGeometry(rr, 0.012, 4, 18)
    band.rotateX(Math.PI / 2)
    b.add(band, '#8a663b', 0, y, 0)
  }
  const rim = new THREE.TorusGeometry(0.225, 0.022, 5, 18)
  rim.rotateX(Math.PI / 2)
  b.add(rim, '#b48d58', 0, 0.205, 0)
  if (full) {
    for (let i = 0; i < 7; i++) {
      const a = r() * 6.28
      const d = Math.sqrt(r()) * 0.13
      b.add(sphere(0.055 + r() * 0.025, 7, 5), BREAD[i % 3], Math.cos(a) * d, 0.2 + r() * 0.05, Math.sin(a) * d, { sy: 0.65, ry: r() * 3 })
    }
  }
  return b.build()
}
/** 떡 다섯 개와 물고기 두 마리 — 넓은 광주리 위에 */
export const loavesGeo = () => {
  const b = new Builder()
  b.cyl(0.3, 0.24, 0.07, 0, 0, 0, '#a7804e', 16, { shade: 0.3 })
  const rim = new THREE.TorusGeometry(0.3, 0.022, 5, 20)
  rim.rotateX(Math.PI / 2)
  b.add(rim, '#b48d58', 0, 0.07, 0)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3
    b.add(sphere(0.085, 9, 6), BREAD[i % 3], Math.cos(a) * 0.15, 0.11, Math.sin(a) * 0.15, { sy: 0.55, shade: 0.3 })
  }
  fish(b, -0.02, 0.17, 0.03, 0.4)
  fish(b, 0.04, 0.2, -0.05, 2.6)
  return b.build()
}
