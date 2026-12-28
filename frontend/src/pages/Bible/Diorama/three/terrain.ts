// 3D 마을 땅 — 땅 그림(캔버스)·땅 조각·흙 단면·갈릴리 바다.
import * as THREE from 'three'
import { rng } from './build'
import {
  BLOCK_BOTTOM, HALF_X, HOUSES, JESUS_AT, PEN, PLAZA, PLOTS, ROADS, ROAD_W, SIZE_X, SIZE_Z, WATER_Y, Z_N, Z_S,
  groundH, inland, landOf, shoreZ, type Board, type RoadName,
} from './layout'

/** 땅 그림 — 풀·모래·흙길·밭·집터를 캔버스에 칠해 땅 위에 씌운다 */
export const paintGround = (board: Board) => {
  const { roadDist } = landOf(board)
  const S = 2048 / SIZE_X
  const cv = document.createElement('canvas')
  cv.width = 2048
  cv.height = Math.round(SIZE_Z * S)
  const g = cv.getContext('2d')!
  g.scale(S, S)
  g.translate(HALF_X, -Z_N)
  const r = rng(7)
  const rx = () => -HALF_X + r() * SIZE_X
  const rz = () => Z_N + r() * SIZE_Z

  g.fillStyle = '#86a955'
  g.fillRect(-HALF_X, Z_N, SIZE_X, SIZE_Z)

  // 풀 얼룩 — 높은 비탈일수록 마른 풀빛
  const low = ['#7fa44e', '#8fb35c', '#76a049', '#9bbb66', '#6d9644']
  const high = ['#a9b866', '#b7bd70', '#98ad5c', '#c2c07a', '#8fa653']
  for (let i = 0; i < 5200; i++) {
    const x = rx()
    const z = rz()
    if (inland(x, z) < 2) continue
    const pal = groundH(x, z) > 5 + r() * 4 ? high : low
    g.fillStyle = pal[Math.floor(r() * pal.length)]
    g.globalAlpha = 0.2 + r() * 0.3
    g.beginPath()
    g.ellipse(x, z, 0.5 + r() * 2.6, 0.4 + r() * 1.6, r() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1

  // 물속 바닥 — 얕은 곳은 모래빛, 깊을수록 푸르게
  const shorePath = (off: number) => {
    g.beginPath()
    g.moveTo(-HALF_X, Z_N)
    for (let x = -HALF_X; x <= HALF_X; x += 1) g.lineTo(x, shoreZ(x) + off)
    g.lineTo(HALF_X, Z_N)
    g.closePath()
  }
  const deep = g.createLinearGradient(0, Z_N, 0, -35)
  deep.addColorStop(0, '#3f7f93')
  deep.addColorStop(0.7, '#7fb0a8')
  deep.addColorStop(1, '#d8caa0')
  g.fillStyle = deep
  shorePath(0.5)
  g.fill()
  // 모래밭
  const shoreLine = (off: number, w: number, color: string, blur = 0) => {
    g.strokeStyle = color
    g.lineWidth = w
    g.lineJoin = 'round'
    g.shadowColor = color
    g.shadowBlur = blur * S
    g.beginPath()
    for (let x = -HALF_X - 2; x <= HALF_X + 2; x += 1) g.lineTo(x, shoreZ(x) + off)
    g.stroke()
    g.shadowBlur = 0
  }
  shoreLine(2.6, 6.5, '#e3d4a8', 1.6)
  shoreLine(2.2, 4.4, '#ead9b0')
  shoreLine(0.5, 1.5, '#cdb98a')
  shoreLine(-0.25, 0.45, 'rgba(255,255,255,.75)')
  // 모래 위 자갈·조개
  for (let i = 0; i < 900; i++) {
    const x = rx()
    const z = shoreZ(x) + r() * 5.5
    g.fillStyle = r() < 0.5 ? 'rgba(140,120,90,.45)' : 'rgba(255,250,235,.6)'
    g.fillRect(x, z, 0.08 + r() * 0.14, 0.08 + r() * 0.12)
  }

  // 집터·광장·우리 — 다져진 흙
  const dirt = (x: number, z: number, rad: number, color: string, blur = 1.2) => {
    g.fillStyle = color
    g.shadowColor = color
    g.shadowBlur = blur * S
    g.beginPath()
    g.arc(x, z, rad, 0, Math.PI * 2)
    g.fill()
    g.shadowBlur = 0
  }
  const wild = board === 'wild'
  if (!wild) {
    for (const h of HOUSES) dirt(h.x, h.z, Math.hypot(h.w, h.d) / 2 + (h.yard ? 1.6 : 0.6), 'rgba(205,180,135,.8)', 1.6)
    dirt(PLAZA.x, PLAZA.z, PLAZA.r + 0.6, '#d3bb8e', 1.4)
    dirt(PEN.x, PEN.z, PEN.r - 0.4, 'rgba(190,165,120,.85)', 1)
  }
  // 예수님·무리 자리 — 사람들이 밟아 조금 눕고 밝아진 풀(빈 들에서는 오천 명이라 넓게)
  if (wild) dirt(JESUS_AT.x, JESUS_AT.z - 12, 24, 'rgba(176,204,112,.3)', 8)
  else dirt(JESUS_AT.x, JESUS_AT.z - 4.5, 8, 'rgba(170,200,105,.35)', 4)
  // 예수님 바위 밑 그늘 — 그림 속 바위가 땅에 붙어 보이게
  dirt(JESUS_AT.x, JESUS_AT.z - 0.3, 0.42, 'rgba(38,52,24,.55)', 0.35)

  // 흙길 — 바깥 그늘 → 흙 → 가운데 밝은 자국
  const stroke = (name: RoadName, w: number, color: string, blur = 0) => {
    const pts = ROADS[name].getSpacedPoints(160)
    g.strokeStyle = color
    g.lineWidth = w
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.shadowColor = color
    g.shadowBlur = blur * S
    g.beginPath()
    pts.forEach(p => g.lineTo(p.x, p.z))
    g.stroke()
    g.shadowBlur = 0
  }
  if (wild) {
    // 빈 들 — 길은 없고, 배에서 내린 기슭부터 언덕까지 무리가 걸어 올라오며 밟아 눕힌 풀 자국만(마 14:13 "걸어서 따라간지라")
    for (const n of ['shore', 'hill'] as const) {
      stroke(n, 3.4, 'rgba(196,212,128,.35)', 1.4)
      stroke(n, 1.2, 'rgba(214,200,150,.35)', 0.6)
    }
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }
  const names = Object.keys(ROADS) as RoadName[]
  names.forEach(n => stroke(n, ROAD_W[n] + 1, 'rgba(150,125,80,.45)', 0.8))
  names.forEach(n => stroke(n, ROAD_W[n], '#cdb184'))
  names.forEach(n => stroke(n, ROAD_W[n] * 0.55, '#dbc397'))
  for (let i = 0; i < 6000; i++) {
    const x = rx()
    const z = rz()
    if (roadDist(x, z) > 0.2) continue
    g.fillStyle = r() < 0.5 ? 'rgba(120,95,60,.4)' : 'rgba(245,232,200,.55)'
    g.fillRect(x, z, 0.08 + r() * 0.16, 0.08 + r() * 0.12)
  }

  // 밭 — 흙 바탕 + 고랑 줄
  const PLOT_COL = { wheat: ['#d9bd6a', '#c7a650'], veg: ['#8a6f4b', '#6f9a4a'], fallow: ['#a5835a', '#8c6c47'], vine: ['#9c8158', '#7d6444'] }
  for (const p of PLOTS) {
    g.save()
    g.translate(p.x, p.z)
    g.rotate(-p.ry)
    const [a, b] = PLOT_COL[p.kind]
    g.fillStyle = a
    g.fillRect(-p.w / 2, -p.d / 2, p.w, p.d)
    g.strokeStyle = b
    g.lineWidth = p.kind === 'wheat' ? 0.28 : 0.4
    const gap = p.kind === 'wheat' ? 0.7 : 1.3
    g.beginPath()
    for (let z = -p.d / 2 + gap / 2; z < p.d / 2; z += gap) {
      g.moveTo(-p.w / 2 + 0.3, z)
      g.lineTo(p.w / 2 - 0.3, z)
    }
    g.stroke()
    g.restore()
  }

  // 집 발치 그늘 — 집이 땅에 붙어 보이게
  for (const h of HOUSES) {
    g.save()
    g.translate(h.x, h.z)
    g.rotate(-h.ry)
    g.fillStyle = 'rgba(70,50,30,.5)'
    g.shadowColor = 'rgba(70,50,30,.6)'
    g.shadowBlur = 0.7 * S
    g.fillRect(-h.w / 2, -h.d / 2, h.w, h.d)
    g.restore()
  }
  g.shadowBlur = 0

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** 땅 조각(윗면 + 지층이 보이는 네 옆면 + 받침) */
export const buildTerrain = (tex: THREE.Texture) => {
  const group = new THREE.Group()
  const geo = new THREE.PlaneGeometry(SIZE_X, SIZE_Z, 220, 168)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, (Z_N + Z_S) / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundH(pos.getX(i), pos.getZ(i)))
  geo.computeVertexNormals()
  const top = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }))
  top.receiveShadow = true
  group.add(top)

  // 옆면 — 겉흙 → 밝은 흙 → 붉은 흙 → 바위 → 짙은 받침(색 띠가 또렷한 지층)
  const bands: [number, string][] = [
    [0.5, '#a98a5c'],
    [2.6, '#93714a'],
    [5.2, '#7d5d43'],
    [7.6, '#5d4a44'],
  ]
  const side = (pts: [number, number][], flip: boolean) => {
    const verts: number[] = []
    const cols: number[] = []
    const c = new THREE.Color()
    const quad = (a: number[], b: number[], y0a: number, y1a: number, y0b: number, y1b: number, color: string) => {
      c.set(color)
      const v = [a[0], y0a, a[1], a[0], y1a, a[1], b[0], y0b, b[1], b[0], y0b, b[1], a[0], y1a, a[1], b[0], y1b, b[1]]
      if (flip) for (let i = 0; i < 18; i += 9) [v[i + 3], v[i + 4], v[i + 5], v[i + 6], v[i + 7], v[i + 8]] = [v[i + 6], v[i + 7], v[i + 8], v[i + 3], v[i + 4], v[i + 5]]
      verts.push(...v)
      for (let i = 0; i < 6; i++) cols.push(c.r, c.g, c.b)
    }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      const ha = groundH(a[0], a[1])
      const hb = groundH(b[0], b[1])
      let ta = ha
      let tb = hb
      bands.forEach(([depth, color], k) => {
        // 띠 경계는 땅 모양을 조금 따라가다 아래로 갈수록 평평해진다
        const f = 1 - (k + 1) / (bands.length + 1)
        const ya = k === bands.length - 1 ? BLOCK_BOTTOM + 1.2 : Math.min(ta - 0.3, ha * f - depth)
        const yb = k === bands.length - 1 ? BLOCK_BOTTOM + 1.2 : Math.min(tb - 0.3, hb * f - depth)
        quad(a, b, ta, ya, tb, yb, color)
        ta = ya
        tb = yb
      })
      quad(a, b, ta, BLOCK_BOTTOM, tb, BLOCK_BOTTOM, '#2c3a44')
    }
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    sg.computeVertexNormals()
    const mesh = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
    group.add(mesh)
  }
  const N = 160
  const edge = (f: (t: number) => [number, number], flip: boolean) => side(Array.from({ length: N + 1 }, (_, i) => f(i / N)), flip)
  edge(t => [-HALF_X + t * SIZE_X, Z_S], false)
  edge(t => [-HALF_X, Z_N + t * SIZE_Z], false)
  edge(t => [HALF_X, Z_N + t * SIZE_Z], true)
  edge(t => [-HALF_X + t * SIZE_X, Z_N], true)

  const bottom = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE_X, SIZE_Z).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#1f2a32' }),
  )
  bottom.position.set(0, BLOCK_BOTTOM, (Z_N + Z_S) / 2)
  group.add(bottom)
  return group
}

/** 갈릴리 바다 — 잔물결 이는 수면 + 유리처럼 비치는 물 단면 */
/** 물결 높이 — storm 0 잔잔 ~ 1 큰 물결(바람이 거스를 때). 배·물 위를 걷는 사람이 이 높이를 탄다 */
export const seaWave = (x: number, z: number, t: number, storm = 0) => {
  // 뭍에 닿는 쪽은 큰 물결을 누그러뜨린다(기슭 위로 물이 솟지 않게)
  const s = storm * Math.min(1, Math.max(0, (shoreZ(x) - z) / 10))
  return (
    WATER_Y +
    (Math.sin(x * 0.35 + t * 1.1) * 0.07 + Math.cos(z * 0.5 + t * 0.8 + x * 0.12) * 0.06) * (1 + s * 1.6) +
    s * (Math.sin(x * 0.16 + t * 1.7) * 0.42 + Math.cos(z * 0.23 + t * 1.3 + x * 0.07) * 0.34)
  )
}

export const buildSea = () => {
  const group = new THREE.Group()
  // 수면은 바닷가 선보다 조금 뭍 쪽까지 깔아 둔다(땅이 물 위로 올라오며 자연스럽게 가린다)
  const zMax = -31
  const depthZ = zMax - Z_N
  const geo = new THREE.PlaneGeometry(SIZE_X, depthZ, 96, 28)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, WATER_Y, Z_N + depthZ / 2)
  const mat = new THREE.MeshStandardMaterial({
    color: '#3a97b8',
    roughness: 0.22,
    metalness: 0.1,
    transparent: true,
    opacity: 0.8,
    flatShading: true,
  })
  const surface = new THREE.Mesh(geo, mat)
  surface.receiveShadow = true
  group.add(surface)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const base = Float32Array.from(pos.array)

  const wallMat = new THREE.MeshBasicMaterial({ color: '#2f86a8', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  // 물 단면 — 북쪽 벽 전체, 동·서쪽은 바닷가까지
  const wall = (pts: [number, number][]) => {
    const v: number[] = []
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1]
      const [bx, bz] = pts[i]
      const ya = Math.min(WATER_Y, groundH(ax, az))
      const yb = Math.min(WATER_Y, groundH(bx, bz))
      v.push(ax, WATER_Y, az, ax, ya, az, bx, WATER_Y, bz, bx, WATER_Y, bz, ax, ya, az, bx, yb, bz)
    }
    const wg = new THREE.BufferGeometry()
    wg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    group.add(new THREE.Mesh(wg, wallMat))
  }
  const E = 0.02
  wall(Array.from({ length: 41 }, (_, i) => [-HALF_X + (i / 40) * SIZE_X, Z_N - E] as [number, number]))
  for (const x of [-HALF_X - E, HALF_X + E]) {
    const zs = shoreZ(x)
    wall(Array.from({ length: 21 }, (_, i) => [x, Z_N + (i / 20) * (zs - Z_N)] as [number, number]))
  }

  const update = (t: number, storm = 0) => {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const z = base[i * 3 + 2]
      // 가장자리는 가만히 둬야 물 단면과 틈이 안 생긴다
      const k = Math.abs(x) > HALF_X - 0.1 || z < Z_N + 0.1 ? 0 : 1
      pos.setY(i, k ? seaWave(x, z, t, storm) : WATER_Y)
    }
    pos.needsUpdate = true
  }
  /** 밤에는 물빛을 가라앉힌다 — 낮의 옥색이 달빛 아래서 새파랗게 뜨지 않게 */
  const night = (on: boolean) => {
    mat.color.set(on ? '#4d6b85' : '#3a97b8')
    // 바닥에 진 그림자가 물속에 따로 떠 보이지 않게
    mat.opacity = on ? 0.97 : 0.8
    wallMat.color.set(on ? '#2c4460' : '#2f86a8')
  }
  return { group, update, night }
}
