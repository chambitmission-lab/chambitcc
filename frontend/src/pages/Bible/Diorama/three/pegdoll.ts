// 나무 인형(페그 돌) — 성탄 구유 세트의 나무 인형처럼 종 모양 몸통 + 둥근 머리, 얼굴은 그리지 않는다.
// 사람을 흉내 내지 않고 "칠한 나무 장난감"으로 보이게: 팔다리 관절 없이 팔은 몸에 붙은 덩어리, 밑동은 칠하지 않은 나무 띠.
// 표정은 없고 몸짓(기울기·들썩임)과 시선(몸이 향한 쪽)으로만 말한다. 앞은 +Z.
import * as THREE from 'three'
import { Builder, jarGeo, jitter, rng } from './build'
import type { Look } from '../scene'

/** 칠하지 않은 너도밤나무 — 밑동 띠·손 */
const BEECH = '#e3c398'
/** 얼굴 나무색 — 사람마다 조금씩 다른 나무 */
const WOODS = ['#ecd0a8', '#e3c398', '#d8b386', '#cfa577', '#e9c9a2']

type V3 = [number, number, number]

/** 몸통 옆모습(반지름, 높이) — 아래가 넓은 종 모양 */
const SEAT_PROF: [number, number][] = [[0, 0], [0.235, 0], [0.25, 0.02], [0.25, 0.06], [0.235, 0.15], [0.205, 0.27], [0.175, 0.38], [0.162, 0.44], [0.14, 0.49], [0.09, 0.525], [0, 0.535]]
const STAND_PROF: [number, number][] = [[0, 0], [0.215, 0], [0.228, 0.02], [0.228, 0.06], [0.2, 0.3], [0.17, 0.58], [0.155, 0.78], [0.15, 0.88], [0.128, 0.94], [0.08, 0.975], [0, 0.985]]

const radiusAt = (prof: [number, number][], y: number) => {
  for (let i = 1; i < prof.length; i++) {
    const [r0, y0] = prof[i - 1]
    const [r1, y1] = prof[i]
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1)
  }
  return 0
}

const lathe = (prof: [number, number][]) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28)

const limb = (b: Builder, color: string, p: V3, q: V3, r: number) => {
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  const dz = q[2] - p[2]
  const len = Math.hypot(dx, dy, dz)
  b.add(new THREE.CapsuleGeometry(r, len, 4, 10), color, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, {
    rx: Math.acos(dy / len),
    ry: Math.atan2(dx, dz),
  })
}

/** 몸통 둘레에 칠한 띠 — 몸에 딱 붙게 둘레 반지름을 따라 간다 */
const ring = (b: Builder, prof: [number, number][], y: number, color: string, tube = 0.011) => {
  const g = new THREE.TorusGeometry(radiusAt(prof, y) + tube * 0.4, tube, 6, 32)
  g.rotateX(Math.PI / 2)
  b.add(g, color, 0, y, 0)
}

const woodOf = (k: Look) => {
  // 피부색 대신 나무색 — 밝기 순서만 이어받는다
  const i = Math.abs([...k.skin].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % WOODS.length
  return WOODS[i]
}

/** 머리 — 얼굴 자리는 맨 나무로 비워 둔다(눈·코·입 없음). 머리칼·머릿수건으로 앞뒤를 알아본다 */
const head = (b: Builder, y: number, k: Look, R: number, turn = 0, nod = 0) => {
  const keep = b.base.clone()
  b.base.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(nod, turn, 0, 'YXZ')).setPosition(0, y, 0))
  b.add(new THREE.SphereGeometry(R, 22, 16), woodOf(k), 0, 0, 0, { sy: 1.04 })
  const cap = (r: number, color: string, tilt: number, cover: number) =>
    b.add(new THREE.SphereGeometry(r, 22, 10, 0, Math.PI * 2, 0, Math.PI * cover), color, 0, 0.004, 0, { rx: -tilt, sy: 1.04 })
  // 어깨 쪽으로 흘러내리는 천·머리칼 — 등 쪽(뒤)만 감싼다
  const drape = (top: number, rt: number, rb: number, h: number, color: string, wrap: number) =>
    b.add(new THREE.CylinderGeometry(rt, rb, h, 22, 1, true, Math.PI - wrap / 2, wrap), color, 0, top - h / 2, 0)
  const cloth = k.veil ?? '#efe4cf'
  const hr = R + 0.008
  if (k.hair === 'veil') {
    cap(hr + 0.006, cloth, 0.62, 0.62)
    drape(0.02, hr + 0.004, R * 1.75, R * 2.6, cloth, 4.0)
  } else if (k.hair === 'wrap') {
    cap(hr + 0.004, cloth, 0.36, 0.52)
    const band = new THREE.TorusGeometry(hr - 0.002, R * 0.15, 6, 26)
    band.rotateX(Math.PI / 2)
    b.add(band, k.trim === cloth ? '#8a5a3c' : k.trim, 0, R * 0.36, 0, { rx: -0.16 })
    drape(0.0, hr, R * 1.45, R * 1.6, cloth, 3.2)
  } else if (k.hair === 'long') {
    cap(hr + 0.004, k.hairColor, 0.42, 0.6)
    // 어깨까지 내려오는 머리 — 매끈한 한 덩어리(나무에 칠한 머리)
    drape(0.03, hr + 0.002, R * 1.32, R * 2.0, k.hairColor, 3.3)
  } else if (k.hair === 'old') {
    cap(hr, k.hairColor, 0.95, 0.4)
  } else {
    cap(hr, k.hairColor, k.hair === 'kid' ? 0.4 : 0.5, 0.56)
  }
  // 수염 — 얼굴 아래 둥근 덩어리 하나(앞이 어디인지 알려 준다)
  if (k.beard) b.add(new THREE.SphereGeometry(R * 0.62, 14, 10), k.hairColor, 0, -R * 0.55, R * 0.52, { sx: 1.05, sy: 0.85, sz: 0.62 })
  b.base.copy(keep)
}

const hand = (b: Builder, p: V3, r = 0.042) => b.add(new THREE.SphereGeometry(r, 12, 9), BEECH, p[0], p[1], p[2])
/** 몸에 붙은 팔 — 어깨에서 팔꿈치를 지나 손까지 한 덩어리 */
const arm = (b: Builder, color: string, s: number, sh: V3, el: V3, wr: V3, r = 0.05) => {
  const a: V3 = [s * sh[0], sh[1], sh[2]]
  const e: V3 = [s * el[0], el[1], el[2]]
  const w: V3 = [s * wr[0], wr[1], wr[2]]
  limb(b, color, a, e, r)
  limb(b, color, e, w, r * 0.92)
  hand(b, w)
}

/**
 * 앉은 나무 인형 — 자세 다섯 가지(pose 0~4)
 * 0 손을 무릎에 / 1 무릎 꿇고 손 모음 / 2 한 손은 무릎, 한 손은 바닥 / 3 턱 괴고 듣기 / 4 무릎 끌어안기(아이)
 */
export const pegSeatedGeo = (k: Look, pose = 0, seed = 1) => {
  const r = rng(seed)
  const b = new Builder()
  const P = SEAT_PROF
  b.add(lathe(P), k.robe, 0, 0, 0)
  // 칠하지 않은 밑동 — 나무 인형이라는 표시
  b.add(new THREE.CylinderGeometry(0.252, 0.252, 0.03, 28), BEECH, 0, 0.015, 0)
  ring(b, P, 0.045, k.trim, 0.013)
  ring(b, P, 0.27, k.trim, 0.012)
  // 앞으로 내민 무릎(옷에 덮인 둥근 덩어리)
  if (pose === 4) b.add(new THREE.SphereGeometry(0.17, 20, 14), k.robe, 0, 0.22, 0.15, { sx: 1.05, sy: 1.05, sz: 0.95 })
  else if (pose === 1) b.add(new THREE.SphereGeometry(0.17, 20, 14), k.robe, 0, 0.09, 0.12, { sx: 1.1, sy: 0.5, sz: 0.9 })
  else b.add(new THREE.SphereGeometry(0.2, 20, 14), k.robe, 0, 0.1, 0.13, { sx: 1.18, sy: 0.55, sz: 1.0 })
  const sleeve = k.robe
  const SH: V3 = [0.15, 0.46, 0]
  if (pose === 1) {
    for (const s of [-1, 1]) arm(b, sleeve, s, SH, [0.18, 0.33, 0.1], [0.03, 0.42, 0.2])
  } else if (pose === 3) {
    arm(b, sleeve, 1, SH, [0.2, 0.31, 0.12], [0.08, 0.22, 0.25])
    arm(b, sleeve, -1, SH, [0.13, 0.32, 0.24], [0.04, 0.54, 0.15])
  } else if (pose === 4) {
    for (const s of [-1, 1]) arm(b, sleeve, s, SH, [0.19, 0.33, 0.14], [0.07, 0.3, 0.3])
  } else if (pose === 2) {
    arm(b, sleeve, 1, SH, [0.2, 0.31, 0.1], [0.08, 0.22, 0.26])
    arm(b, sleeve, -1, SH, [0.22, 0.3, -0.02], [0.27, 0.08, -0.06])
  } else {
    for (const s of [-1, 1]) arm(b, sleeve, s, SH, [0.2, 0.31, 0.1], [0.08, 0.22, 0.26])
  }
  // 겉옷 — 어깨에 걸친 짧은 천
  if (r() < 0.55 && k.hair !== 'veil') {
    const g = new THREE.CylinderGeometry(0.15, 0.21, 0.2, 26, 1, true, Math.PI - 2, 4)
    b.add(g, k.trim, 0, 0.4, 0)
  }
  head(b, 0.665, k, 0.14, (r() - 0.5) * 0.4, pose === 3 ? 0.14 : (r() - 0.5) * 0.18)
  return b.build()
}
export const PEG_SEATED_H = 0.82

/** 선 나무 인형(걷는 사람·마을 사람) — 팔은 몸에 붙어 있고, 걸을 때는 통째로 통통 뛴다 */
export const pegStandingGeo = (k: Look, id = '') => {
  const r = rng(id.length * 31 + 5)
  const b = new Builder()
  const P = STAND_PROF
  b.add(lathe(P), k.robe, 0, 0, 0)
  b.add(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 28), BEECH, 0, 0.015, 0)
  ring(b, P, 0.05, k.trim, 0.013)
  ring(b, P, 0.52, k.trim, 0.012)
  const SH: V3 = [0.14, 0.9, 0]
  if (id === 'w-jar') {
    // 왼팔을 들어 머리에 인 항아리를 잡는다
    arm(b, k.robe, 1, SH, [0.22, 1.06, 0.02], [0.13, 1.27, 0.02], 0.045)
    arm(b, k.robe, -1, SH, [0.19, 0.72, 0.04], [0.15, 0.56, 0.1], 0.045)
    b.add(jarGeo(0.52), '#b9653e', 0, 1.28, 0)
  } else if (id === 'w-baker') {
    for (const s of [-1, 1]) arm(b, k.robe, s, SH, [0.2, 0.74, 0.1], [0.12, 0.7, 0.28], 0.045)
    b.cyl(0.24, 0.18, 0.1, 0, 0.7, 0.3, '#b48a52', 14)
    for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(0.06, 10, 8), '#d9a85c', (r() - 0.5) * 0.24, 0.82, 0.3 + (r() - 0.5) * 0.2, { sy: 0.6 })
  } else if (id === 'w-elder' || id === 'w-guest' || id === 'shepherd' || id === 'driver') {
    arm(b, k.robe, -1, SH, [0.22, 0.74, 0.08], [0.24, 0.66, 0.2], 0.045)
    arm(b, k.robe, 1, SH, [0.19, 0.72, 0.04], [0.15, 0.56, 0.1], 0.045)
    b.cyl(0.018, 0.022, 1.42, -0.25, 0, 0.22, '#6b4a30', 8)
    if (id === 'w-guest') b.add(new THREE.SphereGeometry(0.17, 12, 10), '#9a8463', 0, 0.68, -0.2, { sy: 1.2, sz: 0.7 })
  } else if (id === 'w-fisher') {
    for (const s of [-1, 1]) arm(b, k.robe, s, SH, [0.19, 0.72, 0.04], [0.15, 0.56, 0.1], 0.045)
    b.add(new THREE.SphereGeometry(0.2, 12, 10), '#a5946c', 0, 0.78, -0.24, { sy: 1.25, sz: 0.7 })
  } else if (id.startsWith('serve')) {
    // 떡 바구니를 두 손으로 안고 나눠 주러 다니는 제자
    for (const s of [-1, 1]) arm(b, k.robe, s, SH, [0.2, 0.74, 0.12], [0.15, 0.7, 0.3], 0.045)
    b.add(new THREE.CylinderGeometry(0.17, 0.12, 0.14, 18), '#a7804e', 0, 0.68, 0.32)
    const rim = new THREE.TorusGeometry(0.17, 0.018, 6, 20)
    rim.rotateX(Math.PI / 2)
    b.add(rim, '#b48d58', 0, 0.75, 0.32)
    for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(0.055, 10, 8), i % 2 ? '#d9a85c' : '#c99448', (r() - 0.5) * 0.18, 0.78, 0.32 + (r() - 0.5) * 0.14, { sy: 0.6 })
  } else if (id === 'w-girl') {
    for (const s of [-1, 1]) arm(b, k.robe, s, SH, [0.2, 0.74, 0.1], [0.06, 0.72, 0.24], 0.045)
    for (const [c, x, y] of [['#e7a0bf', 0.02, 0.8], ['#f2d27a', 0.07, 0.84], ['#c48ad6', -0.03, 0.85]] as const) b.ball(0.04, x, y, 0.27, c, 1)
  } else {
    for (const s of [-1, 1]) arm(b, k.robe, s, SH, [0.19, 0.72, 0.04], [0.15, 0.56, 0.1], 0.045)
  }
  if (id.length % 2 === 0 && k.hair !== 'veil') {
    const g = new THREE.CylinderGeometry(0.14, 0.2, 0.26, 26, 1, true, Math.PI - 2, 4)
    b.add(g, k.trim, 0, 0.84, 0)
  }
  head(b, 1.12, k, 0.14)
  return b.build()
}
export const PEG_STAND_H = 1.28

/** 예수님 — 바위에 앉은 나무 인형. 크림색 옷, 등을 비스듬히 가로지르는 붉은 띠, 어깨까지 오는 갈색 머리. 얼굴 없음.
 *  오른팔은 따로(jesusArm) — 말씀하실 때 드신다. 바위 꼭대기 높이 ROCK_TOP 에 앉는다 */
export const PEG_JESUS_LOOK: Look = { robe: '#f1e8d6', trim: '#b23a34', skin: '#e9bf98', hair: 'long', hairColor: '#6b472c' }
export const PEG_ROCK_TOP = 0.36
export const PEG_JESUS_S = 1.16
/** 바위 — 울퉁불퉁한 잿빛 돌(아래는 땅에 묻힌다) */
const addRock = (b: Builder) => {
  const rock = jitter(new THREE.IcosahedronGeometry(0.42, 2), 0.07, rng(77))
  b.add(rock, '#9a948a', 0, 0.06, -0.02, { sx: 1.35, sy: 0.75, sz: 1.15, shade: 0.35 })
}
/** 빈 바위 — 예수님이 내려가신 뒤 */
export const pegRockGeo = () => {
  const b = new Builder()
  addRock(b)
  return b.build()
}
/** 서 계신 예수님(물 위를 걸으실 때) — 같은 크림색 옷·붉은 띠·긴 머리. 오른팔은 무대가 따로 단다(pegMeArmGeo) */
export const pegJesusStandGeo = () => {
  const k = PEG_JESUS_LOOK
  const b = new Builder()
  const P = STAND_PROF
  b.add(lathe(P), k.robe, 0, 0, 0)
  ring(b, P, 0.05, '#d6c5a2', 0.013)
  for (let i = 0; i <= 64; i++) {
    const t = i / 64
    const th = 0.75 + t * 4.6
    const y = 0.92 - t * 0.44
    const rr = radiusAt(P, y) + 0.008
    b.add(new THREE.SphereGeometry(0.06, 10, 8), k.trim, Math.sin(th) * rr, y, Math.cos(th) * rr, { ry: th, sx: 1.15, sy: 1.25, sz: 0.28 })
  }
  arm(b, k.robe, 1, [0.14, 0.9, 0], [0.19, 0.72, 0.04], [0.15, 0.56, 0.1], 0.045)
  head(b, 1.12, k, 0.14)
  return b.build()
}
export const pegJesusGeo = () => {
  const k = PEG_JESUS_LOOK
  const b = new Builder()
  addRock(b)
  const keep = b.base.clone()
  b.base.multiply(new THREE.Matrix4().makeScale(PEG_JESUS_S, PEG_JESUS_S, PEG_JESUS_S).setPosition(0, PEG_ROCK_TOP, 0))
  const P = SEAT_PROF
  b.add(lathe(P), k.robe, 0, 0, 0)
  // 바위 앞으로 흘러내리는 옷자락과 발
  b.add(new THREE.SphereGeometry(0.2, 20, 14), k.robe, 0, 0.06, 0.15, { sx: 1.15, sy: 0.6, sz: 1.0 })
  b.cyl(0.17, 0.22, 0.32, 0, -0.3, 0.3, k.robe, 22, { sz: 0.75 })
  for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(0.05, 10, 8), '#8a6440', s * 0.08, -0.29, 0.4, { sz: 1.6, sy: 0.6 })
  ring(b, P, 0.27, '#d6c5a2', 0.013)
  // 붉은 띠 — 왼어깨에서 등을 비스듬히 지나 오른 허리로(몸 둘레에 붙여 이어 붙인다)
  for (let i = 0; i <= 56; i++) {
    const t = i / 56
    const th = 0.75 + t * 4.6
    const y = 0.47 - t * 0.27
    const rr = radiusAt(P, y) + 0.008
    b.add(new THREE.SphereGeometry(0.06, 10, 8), k.trim, Math.sin(th) * rr, y, Math.cos(th) * rr, { ry: th, sx: 1.15, sy: 1.25, sz: 0.28 })
  }
  // 왼팔은 무릎 위에
  arm(b, k.robe, 1, [0.15, 0.46, 0], [0.2, 0.31, 0.1], [0.08, 0.22, 0.26])
  head(b, 0.665, k, 0.14)
  b.base.copy(keep)
  return b.build()
}
/** 예수님 오른팔 — 어깨가 원점. 가만히 있을 때는 무릎 위로 내려와 있고, rotation.x 를 음수로 돌리면 앞·위로 드신다 */
export const pegJesusArm = () => {
  const k = PEG_JESUS_LOOK
  const b = new Builder()
  b.add(new THREE.SphereGeometry(0.055, 12, 9), k.robe, 0, 0, 0)
  const e: V3 = [-0.04, -0.15, 0.1]
  const w: V3 = [0.06, -0.24, 0.26]
  limb(b, k.robe, [0, 0, 0], e, 0.05)
  limb(b, k.robe, e, w, 0.046)
  hand(b, w)
  const g = b.build()
  g.scale(PEG_JESUS_S, PEG_JESUS_S, PEG_JESUS_S)
  return g
}
/** 오른어깨 자리(바위 밑동 기준) */
export const PEG_JESUS_SHOULDER = new THREE.Vector3(-0.15 * PEG_JESUS_S, PEG_ROCK_TOP + 0.46 * PEG_JESUS_S, 0)
export const PEG_JESUS_H = PEG_ROCK_TOP + 0.82 * PEG_JESUS_S

/** 내 인형 — 성경 속 인물이 아니라 "오늘 이 말씀을 듣는 나". 몸과 두 팔을 따로 지어 몸짓(기도·찬양)을 한다.
 *  옛 옷빛이 아닌 또렷한 색 + 흰 띠로 무리와 구분한다 */
export const meLook = (robe: string): Look => ({ robe, trim: '#fbf6ea', skin: '#e3c398', hair: 'short', hairColor: '#2f2118' })
export const pegMeBodyGeo = (k: Look) => {
  const b = new Builder()
  const P = STAND_PROF
  b.add(lathe(P), k.robe, 0, 0, 0)
  b.add(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 28), BEECH, 0, 0.015, 0)
  ring(b, P, 0.05, k.trim, 0.013)
  ring(b, P, 0.52, k.trim, 0.012)
  head(b, 1.12, k, 0.14)
  return b.build()
}
/** 내 인형 어깨 자리(발밑 기준) — 팔은 여기에 달아 돌린다 */
export const PEG_ME_SHOULDER: V3 = [0.14, 0.9, 0]
/** 내 인형 팔 — 어깨가 원점, 가만히 있을 때는 몸 옆으로 내려와 있다. rotation.x 를 음수로 돌리면 앞·위로 든다 */
export const pegMeArmGeo = (k: Look, s: 1 | -1) => {
  const b = new Builder()
  b.add(new THREE.SphereGeometry(0.05, 12, 9), k.robe, 0, 0, 0)
  const e: V3 = [s * 0.05, -0.18, 0.04]
  const w: V3 = [s * 0.01, -0.34, 0.1]
  limb(b, k.robe, [0, 0, 0], e, 0.045)
  limb(b, k.robe, e, w, 0.041)
  hand(b, w)
  return b.build()
}

/** 무릎에 받아 든 떡 한 덩이 */
export const pegBreadGeo = () => {
  const b = new Builder()
  b.add(new THREE.SphereGeometry(0.075, 12, 9), '#d9a85c', 0, 0, 0, { sy: 0.6, shade: 0.3 })
  return b.build()
}

/** 칠한 나무 — 살짝 윤이 나는 무광 칠 */
export const pegMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide })
