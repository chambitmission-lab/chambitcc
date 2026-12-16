// 3D 마을 짓기 도구 — 작은 덩어리(상자·기둥·공)를 색을 입혀 모은 뒤 한 덩어리로 합친다.
// 집 마흔 채를 따로 그리면 그리기 호출이 수천 번이라, 꼭짓점 색을 쓰는 한 덩어리로 묶는다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const _c = new THREE.Color()
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()

export interface PartOpt {
  rx?: number
  ry?: number
  rz?: number
  /** 아래쪽을 어둡게(0~1) — 땅에 닿은 느낌 */
  shade?: number
  sx?: number
  sy?: number
  sz?: number
}

export class Builder {
  private parts: THREE.BufferGeometry[] = []
  /** 지금 짓는 물건의 자리(집 하나를 통째로 옮길 때) */
  base = new THREE.Matrix4()

  at(x: number, y: number, z: number, ry = 0) {
    this.base.makeRotationY(ry).setPosition(x, y, z)
    return this
  }

  /** 도형 하나를 색 입혀 넣는다. (x, y, z)는 도형 가운데 */
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, o: PartOpt = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)).premultiply(this.base)
    g.applyMatrix4(_m)
    g.deleteAttribute('uv')
    const pos = g.attributes.position as THREE.BufferAttribute
    const cols = new Float32Array(pos.count * 3)
    _c.set(color)
    let y0 = Infinity
    let y1 = -Infinity
    if (o.shade) {
      for (let i = 0; i < pos.count; i++) {
        const v = pos.getY(i)
        if (v < y0) y0 = v
        if (v > y1) y1 = v
      }
    }
    for (let i = 0; i < pos.count; i++) {
      const k = o.shade ? 1 - o.shade * (1 - (pos.getY(i) - y0) / (y1 - y0 || 1)) : 1
      cols[i * 3] = _c.r * k
      cols[i * 3 + 1] = _c.g * k
      cols[i * 3 + 2] = _c.b * k
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3))
    this.parts.push(g)
    geo.dispose()
    return this
  }

  /** 상자 — y 는 바닥 높이 */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o?: PartOpt) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o)
  }

  /** 기둥 — y 는 바닥 높이 */
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, seg = 8, o?: PartOpt) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z, o)
  }

  ball(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, detail = 1, o?: PartOpt) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z, o)
  }

  get empty() {
    return !this.parts.length
  }

  build() {
    const g = mergeGeometries(this.parts, false)
    this.parts.forEach(p => p.dispose())
    this.parts = []
    return g
  }
}

/** 결정적 난수 — 새로고침해도 같은 마을 */
export const rng = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** 꼭짓점을 조금씩 흩어 바위·나뭇잎 덩어리처럼 울퉁불퉁하게 */
export const jitter = (g: THREE.BufferGeometry, amt: number, r: () => number) => {
  const pos = g.attributes.position as THREE.BufferAttribute
  // 같은 자리 꼭짓점은 같이 움직여야 틈이 안 벌어진다
  const moved = new Map<string, [number, number, number]>()
  for (let i = 0; i < pos.count; i++) {
    // -0 과 0 이 다른 글자가 되면 원기둥 이음매가 벌어진다 — 정수로 맞춰 비교
    const key = `${Math.round(pos.getX(i) * 1000) + 0},${Math.round(pos.getY(i) * 1000) + 0},${Math.round(pos.getZ(i) * 1000) + 0}`
    let d = moved.get(key)
    if (!d) {
      d = [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt]
      moved.set(key, d)
    }
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2])
  }
  g.computeVertexNormals()
  return g
}

/** 항아리 */
export const jarGeo = (s = 1) =>
  new THREE.LatheGeometry(
    [[0, 0], [0.16, 0], [0.26, 0.14], [0.28, 0.3], [0.2, 0.46], [0.11, 0.52], [0.13, 0.58], [0, 0.58]].map(
      ([x, y]) => new THREE.Vector2(x * s, y * s),
    ),
    9,
  )
