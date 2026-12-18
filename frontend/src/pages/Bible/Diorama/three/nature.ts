// 3D 마을 자연 — 올리브·사이프러스·대추야자·덤불·풀포기·들꽃·밭작물·바위·갈대.
// 종류마다 모양 몇 가지를 지어 두고 인스턴스로 수백 그루를 한 번에 그린다. 잎은 바람에 살짝 흔들린다.
import * as THREE from 'three'
import { Builder, jitter, rng } from './build'
import { FLOCK, HALF_X, HOUSES, JESUS_AT, PLAZA, PLOTS, ROADS, Z_N, Z_S, SIZE_X, SIZE_Z, groundH, inland, landOf, shoreZ, type Board } from './layout'

/** 바람 — 뿌리는 그대로, 위로 갈수록 살짝 흔들린다 */
const windTime = { value: 0 }
const sway = <T extends THREE.Material>(mat: T, amount: number) => {
  // 흔들림 세기가 다르면 셰이더도 따로 만들어야 한다
  mat.customProgramCacheKey = () => `sway${amount}`
  mat.onBeforeCompile = shader => {
    shader.uniforms.uWind = windTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float wPh = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
          float wK = max(0.0, transformed.y) * ${amount.toFixed(4)};
          transformed.x += sin(uWind * 1.3 + wPh) * wK;
          transformed.z += cos(uWind * 0.9 + wPh * 1.3) * wK * 0.6;
        #endif`,
      )
  }
  return mat
}

const flat = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })

type R = () => number
const pick = <T,>(r: R, a: readonly T[]) => a[Math.floor(r() * a.length)]

/** 잎 덩어리 여러 개로 둥근 나무 머리를 만든다 — 위쪽 덩어리는 밝게, 아래쪽은 어둡게 */
const canopy = (b: Builder, r: R, cy: number, rx: number, ry: number, n: number, size: number, cols: readonly string[]) => {
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2
    const v = r() * 2 - 1
    const k = Math.sqrt(1 - v * v) * (0.55 + r() * 0.45)
    const y = cy + v * ry * 0.8
    const s = size * (0.7 + r() * 0.6)
    c.set(pick(r, cols)).multiplyScalar(0.78 + (v + 1) * 0.2)
    b.add(jitter(new THREE.IcosahedronGeometry(s, 0), s * 0.35, r), c, Math.cos(a) * k * rx, y, Math.sin(a) * k * rx, { sy: 0.8, ry: r() * 6 })
  }
}

const OLIVE = ['#8aa56a', '#7d9a5c', '#9bb37a', '#72905a', '#a5b987']
const olive = (seed: number) => {
  const r = rng(seed)
  const b = new Builder()
  const lean = (r() - 0.5) * 0.3
  b.cyl(0.16, 0.3, 1.5, 0, 0, 0, '#6e5440', 6, { rz: lean, shade: 0.3 })
  b.cyl(0.1, 0.16, 1.3, 0.35, 1.2, 0.05, '#6e5440', 5, { rz: -0.7 })
  b.cyl(0.1, 0.15, 1.2, -0.3, 1.2, -0.1, '#665038', 5, { rz: 0.65, rx: 0.3 })
  canopy(b, r, 2.9, 1.9, 1.15, 46, 0.58, OLIVE)
  return b.build()
}

const CYPRESS = ['#4a7a4e', '#3f6e47', '#568657', '#386440']
const cypress = (seed: number) => {
  const r = rng(seed)
  const b = new Builder()
  b.cyl(0.12, 0.16, 1, 0, 0, 0, '#5a4433', 5)
  const c = new THREE.Color()
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const rad = 0.95 * Math.sin(Math.PI * (0.18 + t * 0.8)) + 0.1
    c.set(pick(r, CYPRESS)).multiplyScalar(0.8 + t * 0.35)
    b.add(jitter(new THREE.ConeGeometry(rad, 2.1, 7), 0.22, r), c, (r() - 0.5) * 0.15, 1.5 + t * 6.2, (r() - 0.5) * 0.15, { ry: r() * 6 })
  }
  return b.build()
}

const palm = (seed: number) => {
  const r = rng(seed)
  const b = new Builder()
  // 살짝 휜 줄기
  const bend = (r() - 0.5) * 0.5
  let x = 0
  const H = 7.5 + r() * 2
  const SEG = 7
  for (let i = 0; i < SEG; i++) {
    const t = i / SEG
    b.cyl(0.2 - t * 0.06, 0.24 - t * 0.06, H / SEG + 0.05, x, t * H, 0, i % 2 ? '#8a6f50' : '#7d6446', 6, { rz: -bend * 0.25 })
    x += bend * (H / SEG) * 0.22
  }
  b.ball(0.36, x, H + 0.05, 0, '#6f7f3d', 0)
  // 잎 — 아래로 휘어 늘어지는 띠
  const c = new THREE.Color()
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + r() * 0.3
    const droop = 0.25 + r() * 0.5
    c.set(pick(r, ['#5f8f45', '#6fa050', '#55833f', '#7dab5a']))
    for (let k = 0; k < 4; k++) {
      const d = 0.55 + k * 0.85
      const y = H + 0.25 - droop * k * k * 0.16
      b.box(0.95, 0.04, 0.62 - k * 0.12, x + Math.cos(a) * d, y, Math.sin(a) * d, c, { ry: -a, rz: -(droop * k * 0.32) })
    }
  }
  for (let i = 0; i < 3; i++) b.ball(0.2, x + Math.cos(i * 2.1) * 0.3, H - 0.3, Math.sin(i * 2.1) * 0.3, '#b5762f', 0)
  return b.build()
}

const bush = (seed: number) => {
  const r = rng(seed)
  const b = new Builder()
  canopy(b, r, 0.45, 0.6, 0.35, 12, 0.32, ['#6f9450', '#7fa35c', '#5f8546', '#8bab66'])
  return b.build()
}

const rock = (seed: number) => {
  const r = rng(seed)
  const g = jitter(new THREE.IcosahedronGeometry(0.6, 1), 0.3, r)
  g.scale(1.2, 0.7, 1)
  const b = new Builder()
  b.add(g, pick(r, ['#a39a8c', '#8f877b', '#b0a798', '#7f786e']), 0, 0.12, 0, { shade: 0.35 })
  return b.build()
}

/** 풀포기 — 세 갈래 잎 */
const tuft = () => {
  const b = new Builder()
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1
    const g = new THREE.BufferGeometry()
    const w = 0.06
    const tip = [Math.cos(a) * 0.12, 0.26, Math.sin(a) * 0.12]
    const l = [-Math.sin(a) * w, 0, Math.cos(a) * w]
    const rr = [Math.sin(a) * w, 0, -Math.cos(a) * w]
    // 앞뒤 두 장 — 어느 쪽에서 봐도 같은 밝기
    g.setAttribute('position', new THREE.Float32BufferAttribute([...l, ...rr, ...tip, ...rr, ...l, ...tip], 3))
    // 잎은 땅과 같은 밝기로 — 빛을 위에서 받는 것처럼 법선을 세운다
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
    b.add(g, '#ffffff', 0, 0, 0, { shade: 0.22 })
  }
  return b.build()
}

interface Spot {
  x: number
  z: number
  s: number
  ry: number
  color?: THREE.Color
  lift?: number
  sy?: number
}

const dummy = new THREE.Object3D()
const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], shadow: boolean) => {
  const m = new THREE.InstancedMesh(geo, mat, spots.length)
  spots.forEach((p, i) => {
    dummy.position.set(p.x, groundH(p.x, p.z) + (p.lift ?? 0), p.z)
    dummy.rotation.set(0, p.ry, 0)
    dummy.scale.set(p.s, p.s * (p.sy ?? 1), p.s)
    dummy.updateMatrix()
    m.setMatrixAt(i, dummy.matrix)
    if (p.color) m.setColorAt(i, p.color)
  })
  m.castShadow = shadow
  m.receiveShadow = true
  // 인스턴스가 온 땅에 흩어져 있어 덩어리 하나의 경계로는 잘려 보일 수 있다
  m.frustumCulled = false
  return m
}

export const buildNature = (lite: boolean, board: Board) => {
  const { isFree, roadDist, inCrowdZone } = landOf(board)
  const wild = board === 'wild'
  const group = new THREE.Group()
  const r = rng(91)
  const rx = () => -HALF_X + r() * SIZE_X
  const rz = () => Z_N + r() * SIZE_Z
  const treeMat = sway(flat(), 0.012)
  const leafMat = sway(flat(), 0.03)
  const solid = flat()
  const taken: [number, number, number][] = []
  const clear = (x: number, z: number, d: number) => taken.every(([a, b, c]) => Math.hypot(a - x, b - z) > d + c)
  const variants = <T,>(n: number, f: (seed: number) => T, seed: number) => Array.from({ length: n }, (_, i) => f(seed + i * 13))
  const split = (spots: Spot[], n: number) => Array.from({ length: n }, (_, k) => spots.filter((_, i) => i % n === k))

  // ── 올리브 — 동쪽 숲 + 서쪽 언덕 + 마을 여기저기
  const olives: Spot[] = []
  const tryOlive = (x: number, z: number, need = 2.2) => {
    if (!isFree(x, z, 2.2) || !clear(x, z, need) || Math.hypot(x - FLOCK.x, z - FLOCK.z) < 5) return
    // 빈 들 — 나무는 드문드문(숲이 아니라 트인 들판)
    if (wild && r() < 0.6) return
    olives.push({ x, z, s: 0.8 + r() * 0.5, ry: r() * 6 })
    taken.push([x, z, 1.6])
  }
  for (let gx = 34; gx < 78; gx += 5.6) for (let gz = 2; gz < 54; gz += 5.6) if (r() < 0.82) tryOlive(gx + (r() - 0.5) * 2.4, gz + (r() - 0.5) * 2.4)
  for (let i = 0; i < 260; i++) {
    const x = rx()
    const z = rz()
    // 언덕 꼭대기 뒤쪽·서쪽 언덕·마을 사이사이
    const want = (z > 30 && x > -20 && x < 40) || x < -44 || (z < 0 && r() < 0.35) || r() < 0.12
    if (want) tryOlive(x, z, 3)
  }
  variants(3, olive, 300).forEach((g, k) => group.add(instanced(g, treeMat, split(olives, 3)[k], true)))

  // ── 사이프러스 — 길가·집 옆에 뾰족하게(빈 들에는 없다)
  const cyps: Spot[] = []
  for (const h of wild ? [] : HOUSES) {
    if (r() < 0.45) {
      const a = r() * 6
      const d = Math.hypot(h.w, h.d) / 2 + (h.yard ? 3 : 1.6)
      const x = h.x + Math.cos(a) * d
      const z = h.z + Math.sin(a) * d
      if (isFree(x, z, 1) && clear(x, z, 1.5)) {
        cyps.push({ x, z, s: 0.75 + r() * 0.5, ry: r() * 6 })
        taken.push([x, z, 1])
      }
    }
  }
  for (const [name, n] of wild ? [] : ([['hill', 9], ['south', 8], ['main', 10]] as const)) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 + (r() - 0.5) * 0.5) / n
      const p = ROADS[name].getPointAt(t)
      const tan = ROADS[name].getTangentAt(t)
      const side = r() < 0.5 ? 1 : -1
      const x = p.x - tan.z * side * (3 + r() * 1.5)
      const z = p.z + tan.x * side * (3 + r() * 1.5)
      if (isFree(x, z, 1) && clear(x, z, 1.8)) {
        cyps.push({ x, z, s: 0.8 + r() * 0.55, ry: r() * 6 })
        taken.push([x, z, 1])
      }
    }
  }
  variants(2, cypress, 500).forEach((g, k) => group.add(instanced(g, treeMat, split(cyps, 2)[k], true)))

  // ── 대추야자 — 바닷가와 광장
  const palms: Spot[] = []
  for (let i = 0; i < 60 && palms.length < 16; i++) {
    const x = rx() * 0.9
    const z = shoreZ(x) + 6 + r() * 6
    if (isFree(x, z, 1.5) && clear(x, z, 3)) {
      palms.push({ x, z, s: 0.85 + r() * 0.3, ry: r() * 6 })
      taken.push([x, z, 1.2])
    }
  }
  if (!wild) for (const [dx, dz] of [[5.4, 3.2], [-5.8, -1.5]]) palms.push({ x: PLAZA.x + dx, z: PLAZA.z + dz, s: 1, ry: dx })
  variants(2, palm, 700).forEach((g, k) => group.add(instanced(g, treeMat, split(palms, 2)[k], true)))

  // ── 덤불·바위
  const bushes: Spot[] = []
  const rocks: Spot[] = []
  for (let i = 0; i < 1400; i++) {
    const x = rx()
    const z = rz()
    if (!isFree(x, z, 0.8) || !clear(x, z, 0.6)) continue
    const h = groundH(x, z)
    if (r() < 0.32 + (h > 6 ? 0.25 : 0)) rocks.push({ x, z, s: 0.4 + r() * r() * 1.6, ry: r() * 6, lift: -0.08 })
    else if (bushes.length < 320) bushes.push({ x, z, s: 0.7 + r() * 0.9, ry: r() * 6 })
  }
  // 바닷가 돌
  for (let i = 0; i < 90; i++) {
    const x = rx()
    rocks.push({ x, z: shoreZ(x) - 0.6 + r() * 3.2, s: 0.3 + r() * 0.7, ry: r() * 6, lift: -0.1 })
  }
  variants(2, bush, 900).forEach((g, k) => group.add(instanced(g, leafMat, split(bushes, 2)[k], true)))
  variants(3, rock, 1100).forEach((g, k) => group.add(instanced(g, solid, split(rocks.slice(0, 380), 3)[k], true)))

  // ── 풀포기 — 온 풀밭에
  const tufts: Spot[] = []
  const greens = ['#8fb85c', '#9dc468', '#84ae54', '#a9cb72', '#b4c874', '#95bd60'].map(c => new THREE.Color(c))
  const TUFTS = lite ? 5000 : 12000
  for (let i = 0; i < TUFTS * 3 && tufts.length < TUFTS; i++) {
    const x = rx()
    const z = rz()
    if (inland(x, z) < 5 || roadDist(x, z) < 0.3 || Math.abs(x) > HALF_X - 0.4 || z > Z_S - 0.4) continue
    if (!isFree(x, z, 0) && !inCrowdZone(x, z)) continue
    tufts.push({ x, z, s: 0.5 + r() * 0.7, ry: r() * 6, color: pick(r, greens), sy: inCrowdZone(x, z) ? 0.45 : 1 })
  }
  // 예수님 바위 밑동 둘레 — 그림 판이 땅과 만나는 선을 풀이 덮어 돌이 땅에 박혀 보이게
  //  세 겹, 키는 낮게 — 안쪽은 바위 가장자리에 바짝 붙여 밑선만 가리고(바위 몸통은 보이게), 바깥은 더 낮게 풀밭으로 이어 준다
  for (const [n, d0, dd, s0, sy0] of [[90, 0.3, 0.14, 0.5, 0.6], [60, 0.44, 0.16, 0.45, 0.55], [40, 0.6, 0.25, 0.4, 0.5]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.15
      const d = d0 + r() * dd
      tufts.push({ x: JESUS_AT.x + Math.sin(a) * d * 1.2, z: JESUS_AT.z - 0.3 + Math.cos(a) * d, s: s0 + r() * 0.2, ry: r() * 6, color: pick(r, greens), sy: sy0 + r() * 0.25 })
    }
  }
  group.add(instanced(tuft(), sway(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.22), tufts, false))

  // ── 들꽃 — 무더기로
  const flowers: Spot[] = []
  const fCols = ['#e7a0bf', '#c48ad6', '#f2d27a', '#ffffff', '#b58bd8', '#e86a5a', '#f6f0d8'].map(c => new THREE.Color(c))
  // 빈 들은 봄 들판 — 들꽃을 더 많이
  const FLOWERS = (lite ? 1400 : 3200) * (wild ? 1.8 : 1)
  for (let i = 0; i < 3600 && flowers.length < FLOWERS; i++) {
    const cx = rx()
    const cz = rz()
    if (!isFree(cx, cz, 0.5)) continue
    if (inland(cx, cz) < 6) continue
    const col = pick(r, fCols)
    for (let k = 0, n = 10 + Math.floor(r() * 22); k < n; k++) {
      const x = cx + (r() - 0.5) * 3.2
      const z = cz + (r() - 0.5) * 2.4
      if (roadDist(x, z) < 0.3 || Math.abs(x) > HALF_X - 0.5 || z > Z_S - 0.5 || inCrowdZone(x, z, -2)) continue
      flowers.push({ x, z, s: 0.7 + r() * 0.7, ry: r() * 6, color: col, lift: 0.12 + r() * 0.1 })
    }
  }
  group.add(instanced(new THREE.IcosahedronGeometry(0.055, 0), sway(new THREE.MeshLambertMaterial({ flatShading: true }), 0.25), flowers, false))

  // ── 갈대 — 물가에
  const reeds: Spot[] = []
  for (let i = 0; i < 40; i++) {
    const cx = rx()
    if (Math.abs(cx + 8) < 6) continue
    for (let k = 0; k < 14; k++) {
      const x = cx + (r() - 0.5) * 3
      reeds.push({ x, z: shoreZ(x) - 0.9 + r() * 1.8, s: 0.8 + r() * 0.7, ry: r() * 6, color: new THREE.Color(pick(r, ['#9aa85a', '#b5b56a', '#86984e'])) })
    }
  }
  const reedGeo = new THREE.ConeGeometry(0.05, 1.5, 4)
  reedGeo.translate(0, 0.75, 0)
  group.add(instanced(reedGeo, sway(new THREE.MeshLambertMaterial({ flatShading: true }), 0.09), reeds, false))

  // ── 밭작물 — 고랑을 따라 줄지어
  const wheat: Spot[] = []
  const greensCrop: Spot[] = []
  const posts: Spot[] = []
  for (const p of wild ? [] : PLOTS) {
    if (p.kind === 'fallow') continue
    const c = Math.cos(p.ry)
    const s = Math.sin(p.ry)
    const gap = p.kind === 'wheat' ? 0.7 : 1.3
    const step = p.kind === 'wheat' ? 0.42 : p.kind === 'vine' ? 1.1 : 0.8
    for (let lz = -p.d / 2 + gap / 2; lz < p.d / 2; lz += gap) {
      for (let lx = -p.w / 2 + 0.5; lx < p.w / 2 - 0.4; lx += step) {
        const jx = lx + (r() - 0.5) * 0.12
        const x = p.x + jx * c + lz * s
        const z = p.z - jx * s + lz * c
        if (p.kind === 'wheat') wheat.push({ x, z, s: 0.85 + r() * 0.35, ry: r() * 6, color: new THREE.Color(pick(r, ['#e2c46e', '#d6b55c', '#ecd386', '#cfa94e'])) })
        else if (p.kind === 'veg') greensCrop.push({ x, z, s: 0.32 + r() * 0.18, ry: r() * 6, color: new THREE.Color(pick(r, ['#5f9a46', '#74ab52', '#4f8a3e', '#8dbb5e'])), sy: 0.7 })
        else {
          greensCrop.push({ x, z, s: 0.5 + r() * 0.2, ry: r() * 6, color: new THREE.Color(pick(r, ['#5a8f48', '#6fa055', '#4c7f3f'])), lift: 0.75 })
          posts.push({ x, z, s: 1, ry: 0 })
        }
      }
    }
  }
  const wheatGeo = new THREE.ConeGeometry(0.16, 0.95, 4, 1, true)
  wheatGeo.rotateX(Math.PI)
  wheatGeo.translate(0, 0.47, 0)
  group.add(instanced(wheatGeo, sway(new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide }), 0.2), wheat, false))
  group.add(instanced(jitter(new THREE.IcosahedronGeometry(1, 0), 0.3, r), sway(new THREE.MeshLambertMaterial({ flatShading: true }), 0.02), greensCrop, true))
  const postGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.9, 4)
  postGeo.translate(0, 0.45, 0)
  group.add(instanced(postGeo, new THREE.MeshLambertMaterial({ color: '#6b4a30' }), posts, false))

  return { group, update: (t: number) => (windTime.value = t) }
}
