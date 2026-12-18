// 무대의 배경 식구 — 길을 걷는 마을 사람·나귀·가만히 선 사람·양·돛배·갈매기.
import * as THREE from 'three'
import type { Look } from '../../scene'
import { rng } from '../build'
import { birdGeo, donkeyGeo, donkeyLegGeo, sheepGeo } from '../figures'
import { FLOCK, PEN, PLAZA, ROADS, at, groundH, shoreZ, type Board, type RoadName } from '../layout'
import { PEG_STAND_H } from '../pegdoll'
import { buildSailBoat } from '../village'
import { lerpAngle, type Rig, type StageCtx } from './types'

/** 걷는 사람이 오가는 길 구간(길 길이의 비율)과 걸음 빠르기(m/s) */
const ROUTES: Record<string, { road: RoadName; from: number; to: number; speed: number }> = {
  'w-baker': { road: 'main', from: 0.3, to: 0.62, speed: 1.0 },
  'w-boy': { road: 'hill', from: 0.02, to: 0.5, speed: 2.1 },
  'w-jar': { road: 'shore', from: 0.3, to: 0.92, speed: 0.85 },
  'w-fisher': { road: 'shore', from: 0.05, to: 0.98, speed: 1.05 },
  'w-elder': { road: 'main', from: 0.44, to: 0.7, speed: 0.5 },
  'w-girl': { road: 'hill', from: 0.12, to: 0.56, speed: 1.5 },
  'w-guest': { road: 'south', from: 0.04, to: 0.9, speed: 1.0 },
}

interface Walk extends Rig {
  id: string
  curve: THREE.CatmullRomCurve3
  len: number
  a: number
  b: number
  u: number
  dir: 1 | -1
  side: number
  speed: number
  v: number
  pause: number
  heading: number
  phase: number
}

interface Graze {
  m: THREE.Mesh
  cx: number
  cz: number
  r: number
  x: number
  z: number
  tx: number
  tz: number
  wait: number
  heading: number
  nod: number
}

export function createAmbient(S: StageCtx) {
  const { scene, lit, p, lite, makeRig, anyLook, register } = S
  const flatMat = S.mats.flat
  const figMat = S.mats.fig
  /** 마을 판에만 있는 것(마을 사람·걷는 사람·나귀·우리 안 양) */
  const villageOnly: THREE.Object3D[] = []

  // ── 걷는 사람
  const makeWalker = (id: string, k: Look, road: RoadName, from: number, to: number, speed: number, pick = true): Walk => {
    const rig = makeRig(id, k)
    const curve = ROADS[road]
    const len = curve.getLength()
    const w: Walk = {
      ...rig, id, curve, len,
      a: from * len, b: to * len, u: (from + (to - from) * ((id.length * 0.37) % 1)) * len,
      dir: id.length % 2 ? 1 : -1, side: 0, speed, v: 0, pause: 0.4 + (id.length % 5) * 0.5, heading: 0, phase: id.length,
    }
    if (pick) register(id, rig.g, PEG_STAND_H * rig.scale)
    return w
  }
  const walks: Walk[] = []
  for (const w of p.current.walkers) {
    const rt = ROUTES[w.id]
    if (rt) walks.push(makeWalker(w.id, w.look, rt.road, rt.from, rt.to, rt.speed))
  }
  // 나귀를 끄는 사람 — 마을 큰길을 끝에서 끝까지 오간다
  const driverLook: Look = { robe: '#a9925a', trim: '#e6d2b0', skin: '#d9a57c', hair: 'wrap', hairColor: '#2c1d13', veil: '#efe4cf', beard: true }
  const driver = makeWalker('driver', driverLook, 'main', 0.06, 0.94, 0.95, false)
  walks.push(driver)
  const donkey = new THREE.Group()
  donkey.add(lit(new THREE.Mesh(donkeyGeo(), figMat)))
  const legG = donkeyLegGeo()
  const legMat = new THREE.MeshLambertMaterial({ color: '#7d6c5c' })
  const legs = [[0.36, 0.13], [0.36, -0.13], [-0.4, 0.13], [-0.4, -0.13]].map(([x, z]) => {
    const m = lit(new THREE.Mesh(legG, legMat))
    m.position.set(x, 0.8, z)
    donkey.add(m)
    return m
  })
  scene.add(donkey)
  villageOnly.push(donkey, ...walks.map(w => w.g))
  const dk = { follow: 2, phase: 0, heading: 0, x: 0, z: 0, init: false }

  // ── 가만히 선 마을 사람들 — 우물가·가게·양 떼 곁
  const stand = (id: string, x: number, z: number, ry: number, k: Look) => {
    const rig = makeRig(id, k)
    rig.g.position.copy(at(x, z))
    rig.g.rotation.y = ry
    villageOnly.push(rig.g)
    return rig.g
  }
  stand('v-well', PLAZA.x + 1.7, PLAZA.z - 0.6, -1.9, anyLook(1, true))
  stand('v-well2', PLAZA.x - 1.9, PLAZA.z + 0.4, 1.4, anyLook(2, true))
  stand('v-stall1', PLAZA.x - 4.6, PLAZA.z + 1.6, 2.2, anyLook(3, false))
  stand('v-stall2', PLAZA.x + 4.4, PLAZA.z - 2.4, -0.9, anyLook(4, false))
  stand('v-buy', PLAZA.x - 2.6, PLAZA.z + 3.6, -2.4, anyLook(5, true))
  stand('shepherd', FLOCK.x - 5, FLOCK.z + 3, 1.2, anyLook(6, false))
  stand('shepherd', PEN.x + 7.4, PEN.z - 1, -1.7, anyLook(7, false))
  stand('v-net', -19, shoreZ(-19) + 4.2, 0.4, anyLook(8, false))
  stand('v-jetty', -8.4, shoreZ(-8) - 9, 3.0, anyLook(9, false)).position.y = 0.7

  // ── 양 — 우리 안과 언덕 풀밭
  const sheepG = sheepGeo()
  const grazers: Graze[] = []
  const addSheep = (cx: number, cz: number, r: number, n: number, seed: number) => {
    const rr = rng(seed)
    for (let i = 0; i < n; i++) {
      const a = rr() * 6.28
      const d = Math.sqrt(rr()) * r
      const m = lit(new THREE.Mesh(sheepG, figMat))
      const x = cx + Math.cos(a) * d
      const z = cz + Math.sin(a) * d
      m.scale.setScalar(0.8 + rr() * 0.3)
      m.rotation.order = 'YXZ'
      m.position.copy(at(x, z))
      scene.add(m)
      if (cx === PEN.x) villageOnly.push(m)
      grazers.push({ m, cx, cz, r, x, z, tx: x, tz: z, wait: rr() * 6, heading: rr() * 6, nod: 0 })
    }
  }
  addSheep(PEN.x, PEN.z, PEN.r - 1.6, 7, 11)
  addSheep(FLOCK.x, FLOCK.z, FLOCK.r, 11, 12)

  // ── 돛배 — 바다 위를 천천히 돈다
  const boats = [
    { cx: -30, cz: -62, a: 34, b: 7, sp: 0.022, ph: 0.4 },
    { cx: 34, cz: -63, a: 30, b: 7, sp: -0.027, ph: 2.6 },
    { cx: 4, cz: -68, a: 58, b: 5, sp: 0.014, ph: 4.4 },
  ].map((o, i) => {
    const m = lit(new THREE.Mesh(buildSailBoat(60 + i), flatMat))
    scene.add(m)
    return { ...o, m }
  })

  // ── 갈매기
  const birdG = birdGeo()
  const birdMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
  const birds = Array.from({ length: lite ? 4 : 7 }, (_, i) => {
    const m = new THREE.Mesh(birdG, birdMat)
    scene.add(m)
    return { m, cx: -8 + (i - 3) * 9, cz: -50 - (i % 3) * 4, r: 7 + (i % 4) * 4, h: 9 + (i % 3) * 3, sp: (i % 2 ? 1 : -1) * (0.25 + i * 0.03), ph: i * 1.3 }
  })

  // ── 걷기 한 걸음
  const pt = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const stepWalk = (w: Walk, dt: number, t: number) => {
    const said = p.current.bubbles[w.id]
    const talking = !!said && !said.out
    if (w.pause > 0) w.pause -= dt
    const want = talking || w.pause > 0 ? 0 : 1
    w.v += (want - w.v) * Math.min(1, dt * 3.5)
    w.u += w.dir * w.speed * w.v * dt
    if (w.u > w.b || w.u < w.a) {
      w.u = Math.min(w.b, Math.max(w.a, w.u))
      w.dir = w.dir === 1 ? -1 : 1
      w.pause = 1.5 + Math.random() * 4
    }
    const k = w.u / w.len
    w.curve.getPointAt(k, pt)
    w.curve.getTangentAt(k, tan)
    // 길 오른쪽으로 붙어 걷는다 — 마주 오는 사람과 겹치지 않게
    w.side += (w.dir * 0.75 - w.side) * Math.min(1, dt * 1.2)
    const x = pt.x - tan.z * w.side
    const z = pt.z + tan.x * w.side
    w.heading = lerpAngle(w.heading, Math.atan2(tan.x * w.dir, tan.z * w.dir), Math.min(1, dt * 4))
    // 나무 인형 — 손으로 쥐고 옮기듯 통통 뛰며 좌우로 뒤뚱인다. 말할 때는 멈춰 고개 끄덕이듯 앞뒤로
    w.phase += w.speed * w.v * dt * 7.5
    const hop = Math.abs(Math.sin(w.phase)) * 0.07 * w.v * w.scale
    w.g.position.set(x, groundH(x, z) + hop, z)
    w.g.rotation.y = w.heading
    const nodTo = talking ? Math.sin(t * 4) * 0.06 : 0.04 * w.v
    w.body.rotation.set(nodTo, 0, Math.sin(w.phase) * 0.1 * w.v)
  }

  const step = (dt: number, t: number) => {
    for (const w of walks) stepWalk(w, dt, t)

    // 나귀 — 끄는 사람 뒤를 따라간다(돌아설 때는 옆으로 비켜 돌아선다)
    dk.follow += (driver.dir * 2.1 - dk.follow) * Math.min(1, dt * 0.9)
    const du = Math.min(driver.len - 0.5, Math.max(0.5, driver.u - dk.follow)) / driver.len
    driver.curve.getPointAt(du, pt)
    driver.curve.getTangentAt(du, tan)
    const swing = driver.side + (1 - Math.abs(dk.follow) / 2.1) * 1.3
    const nx = pt.x - tan.z * swing
    const nz = pt.z + tan.x * swing
    if (!dk.init) {
      dk.x = nx
      dk.z = nz
      dk.init = true
    }
    const moved = Math.hypot(nx - dk.x, nz - dk.z)
    if (moved > 0.002) dk.heading = lerpAngle(dk.heading, Math.atan2(-(nz - dk.z), nx - dk.x), Math.min(1, dt * 5))
    dk.phase += moved * 5.2
    dk.x = nx
    dk.z = nz
    const going = Math.min(1, (moved / Math.max(dt, 0.001)) * 2)
    donkey.position.set(nx, groundH(nx, nz) + Math.abs(Math.sin(dk.phase)) * 0.02 * going, nz)
    donkey.rotation.y = dk.heading
    legs.forEach((l, i) => (l.rotation.z = Math.sin(dk.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42 * going))

    // 양 — 느릿느릿 옮겨 다니다 멈춰 풀을 뜯는다
    for (const g of grazers) {
      let walking = false
      if (g.wait > 0) {
        g.wait -= dt
        if (g.wait <= 0) {
          const a = Math.random() * 6.28
          const d = Math.sqrt(Math.random()) * g.r
          g.tx = g.cx + Math.cos(a) * d
          g.tz = g.cz + Math.sin(a) * d
        }
      } else {
        const dx = g.tx - g.x
        const dz = g.tz - g.z
        const d = Math.hypot(dx, dz)
        if (d < 0.15) g.wait = 3 + Math.random() * 9
        else {
          walking = true
          g.heading = lerpAngle(g.heading, Math.atan2(-dz, dx), Math.min(1, dt * 2.5))
          const sp = Math.min(d, 0.45 * dt)
          g.x += Math.cos(g.heading) * sp
          g.z -= Math.sin(g.heading) * sp
        }
      }
      g.nod += ((walking ? 0 : 1) - g.nod) * Math.min(1, dt * 1.5)
      g.m.position.set(g.x, groundH(g.x, g.z) + (walking ? Math.abs(Math.sin(t * 9 + g.cx + g.x)) * 0.025 : 0), g.z)
      g.m.rotation.set(0, g.heading, -0.2 * g.nod + Math.sin(t * 5 + g.x) * 0.03 * g.nod)
    }

    boats.forEach((b, i) => {
      const a = b.ph + t * b.sp
      const x = b.cx + Math.cos(a) * b.a
      const z = b.cz + Math.sin(a) * b.b
      const dx = -Math.sin(a) * b.a * Math.sign(b.sp)
      const dz = Math.cos(a) * b.b * Math.sign(b.sp)
      b.m.position.set(x, -0.34 + Math.sin(t * 1.1 + i * 2) * 0.07, z)
      b.m.rotation.set(Math.sin(t * 0.9 + i) * 0.05, Math.atan2(-dz, dx), Math.sin(t * 0.7 + i * 3) * 0.03)
    })
    for (const b of birds) {
      const a = b.ph + t * b.sp
      b.m.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 0.6 + b.ph) * 1.2, b.cz + Math.sin(a) * b.r)
      b.m.rotation.y = Math.atan2(-Math.sin(a) * b.sp, Math.cos(a) * b.sp)
      b.m.scale.y = Math.sin(t * 8 + b.ph) * 1.3
    }
  }

  return {
    boats,
    birds,
    step,
    /** 판이 바뀌면 — 마을 식구는 마을 판에서만 보인다 */
    onBoard: (b: Board) => {
      for (const o of villageOnly) o.visible = b === 'village'
    },
  }
}
