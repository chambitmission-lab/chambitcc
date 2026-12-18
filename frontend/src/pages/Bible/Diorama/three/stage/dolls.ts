import * as THREE from 'three'
import { HALF_X, HOUSES, JESUS_AT, PEN, Z_S, groundH, inland } from '../layout'
import { PEG_ME_SHOULDER, PEG_STAND_H, meLook, pegMeArmGeo, pegMeBodyGeo } from '../pegdoll'
import { GESTURE_SEC, lerpAngle, type MeGesture, type Stage3DProps, type StageCtx } from './types'

export function createDolls(S: StageCtx, sea: { SEA_X: number; SEA_SHORE: number }) {
  const { scene, seats, actors, anchors, pickables, register, lit, p, still, jxs, jzs, farSpots } = S
  const pegMat = S.mats.peg
  const { SEA_X, SEA_SHORE } = sea

  // ── 내 인형 — "오늘 이 말씀을 듣는 나". 본문 속 인물이 아니라서 무리 바깥 가장자리에서 시작하고,
  //    예수님·제자 둘레에는 들어가지 못한다. 땅을 누르면 그리로 통통 걸어가고, 몸짓(아멘·기도·찬양)은 팔을 따로 돌려 한다.
  //    같은 장면을 보는 다른 성도의 인형(peers)도 같은 틀로 세운다 — 자리(가려는 곳)와 몸짓 신호만 받아 이 화면에서 재생한다.
  const ME_START: [number, number] = [JESUS_AT.x + 5.5, JESUS_AT.z + 4.5]
  interface Doll {
    g: THREE.Group
    body: THREE.Group
    mesh: THREE.Mesh
    arms: { m: THREE.Mesh; s: 1 | -1 }[]
    robe: string
    x: number
    z: number
    tx: number
    tz: number
    go: boolean
    stuck: number
    heading: number
    phase: number
    gest: MeGesture | null
    g0: number
    armX: [number, number]
    armIn: number
    tilt: number
    roll: number
  }
  const makeDoll = (): Doll => {
    const g = new THREE.Group()
    const body = new THREE.Group()
    const mesh = lit(new THREE.Mesh(new THREE.BufferGeometry(), pegMat))
    const arms = ([1, -1] as const).map(s => {
      const m = lit(new THREE.Mesh(new THREE.BufferGeometry(), pegMat))
      m.position.set(s * PEG_ME_SHOULDER[0], PEG_ME_SHOULDER[1], PEG_ME_SHOULDER[2])
      // 먼저 앞·위로 들고(X) 그다음 안팎으로 모은다(Y)
      m.rotation.order = 'YXZ'
      body.add(m)
      return { m, s }
    })
    body.add(mesh)
    g.add(body)
    g.visible = false
    scene.add(g)
    return {
      g, body, mesh, arms, robe: '', x: ME_START[0], z: ME_START[1], tx: 0, tz: 0, go: false, stuck: 0, heading: Math.PI, phase: 0,
      gest: null, g0: 0, armX: [0, 0], armIn: 0, tilt: 0, roll: 0,
    }
  }
  const setDollLook = (d: Doll, robe: string) => {
    const k = meLook(robe)
    d.mesh.geometry.dispose()
    d.mesh.geometry = pegMeBodyGeo(k)
    for (const a of d.arms) {
      a.m.geometry.dispose()
      a.m.geometry = pegMeArmGeo(k, a.s)
    }
    d.robe = robe
  }
  const me = makeDoll()
  const meG = me.g
  register('me', meG, PEG_STAND_H)
  setDollLook(me, p.current.me?.robe ?? '#3182f6')
  const peers = new Map<string, Doll>()
  /** 설 수 있는 땅 — 판 안쪽, 물에서 조금 떨어진 뭍 */
  const meOk = (x: number, z: number) => Math.abs(x) < HALF_X - 2 && z < Z_S - 2 && inland(x, z) > 1.2
  /** 예수님 둘레와 앉은 사람 자리에서 밀어낸다 — 살짝 옆으로도 밀어 돌아가게 한다. withPeers 면 다른 성도 인형도 비킨다 */
  const ME_KEEP = 3.3
  const dollOut = (x: number, z: number, withPeers = false): [number, number] => {
    const push = (ox: number, oz: number, r: number) => {
      const dx = x - ox
      const dz = z - oz
      const d = Math.hypot(dx, dz)
      if (d >= r) return
      const nx = d > 1e-4 ? dx / d : 0
      const nz = d > 1e-4 ? dz / d : 1
      const pen = r - d
      x += nx * pen - nz * pen * 0.6
      z += nz * pen + nx * pen * 0.6
    }
    push(jxs, jzs - 0.5, ME_KEEP)
    if (!S.alone) for (const st of seats.values()) push(st.mesh.position.x, st.mesh.position.z, 0.42)
    if (S.board === 'wild') {
      if (!S.alone) for (const q of farSpots) push(q.x, q.z, 0.4)
    } else {
      // 마을 판 — 집(마당 없는 몸통 네모)과 양 우리는 돌아간다
      for (const h of HOUSES) {
        const hx = h.w / 2 + 0.35
        const hz = h.d / 2 + 0.35
        const dx = x - h.x
        const dz = z - h.z
        if (Math.abs(dx) > hx + hz || Math.abs(dz) > hx + hz) continue
        const c = Math.cos(h.ry)
        const s = Math.sin(h.ry)
        // 집 기준 좌표로 돌려 네모 안이면 가까운 벽 쪽으로 밀어낸다
        let lx = dx * c - dz * s
        let lz = dx * s + dz * c
        if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue
        if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = (lx < 0 ? -1 : 1) * hx
        else lz = (lz < 0 ? -1 : 1) * hz
        x = h.x + lx * c + lz * s
        z = h.z - lx * s + lz * c
      }
      push(PEN.x, PEN.z, PEN.r + 0.4)
    }
    if (withPeers) for (const q of peers.values()) push(q.x, q.z, 0.46)
    return [x, z]
  }
  // 가려는 자리 표시 — 땅에 번졌다 사라지는 고리
  const meMark = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.3, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }),
  )
  meMark.visible = false
  scene.add(meMark)
  let markAt = -9
  /** 화면에서 누른 자리의 땅 — 보는 선을 따라가며 땅 높이와 만나는 곳을 찾는다 */
  const groundHit = (r: THREE.Ray) => {
    if (r.direction.y > -0.02) return null
    const yAt = (s: number) => r.origin.y + r.direction.y * s
    const under = (s: number) => yAt(s) < Math.max(0, groundH(r.origin.x + r.direction.x * s, r.origin.z + r.direction.z * s))
    let a = Math.max(0, (r.origin.y - 16) / -r.direction.y)
    let b = a
    let found = false
    for (let i = 0; i < 600; i++) {
      b = a + 0.3
      if (under(b)) {
        found = true
        break
      }
      a = b
    }
    if (!found) return null
    for (let i = 0; i < 10; i++) {
      const m = (a + b) / 2
      if (under(m)) b = m
      else a = m
    }
    return { x: r.origin.x + r.direction.x * b, z: r.origin.z + r.direction.z * b }
  }
  const meWalkTo = (x: number, z: number) => {
    if (!meOk(x, z)) return
    me.tx = x
    me.tz = z
    me.go = true
    me.stuck = 0
    me.gest = null
    markAt = S.clock
    meMark.position.set(x, groundH(x, z) + 0.05, z)
    p.current.onMeAt?.(x, z, true)
  }
  /** 인형 하나의 한 걸음 — 걷기 + 몸짓 + 자세 반영 */
  const stepDoll = (d: Doll, dt: number, t: number, withPeers: boolean) => {
    const SPEED = 2.6
    let moving = false
    if (d.go) {
      const dx = d.tx - d.x
      const dz = d.tz - d.z
      const dist = Math.hypot(dx, dz)
      if (dist < 0.08) d.go = false
      else if (still) {
        ;[d.x, d.z] = dollOut(d.tx, d.tz, withPeers)
        d.heading = Math.atan2(dx, dz)
        d.go = false
      } else {
        const sp = Math.min(dist, SPEED * dt)
        const [nx, nz] = dollOut(d.x + (dx / dist) * sp, d.z + (dz / dist) * sp, withPeers)
        const adv = Math.hypot(nx - d.x, nz - d.z)
        // 사람들에 막혀 더 못 가면 그 자리에 선다
        d.stuck = adv < sp * 0.3 ? d.stuck + dt : 0
        if (!meOk(nx, nz) || d.stuck > 0.45) d.go = false
        else {
          if (adv > 1e-4) d.heading = lerpAngle(d.heading, Math.atan2(nx - d.x, nz - d.z), Math.min(1, dt * 8))
          d.x = nx
          d.z = nz
          d.phase += SPEED * dt * 4.2
          moving = true
        }
      }
    }
    // 몸짓 — 팔 드는 각(armX)·모으는 각(armIn)·숙임(tilt)·좌우 흔들림(roll)·뜀(hop)·돌기(spin)
    let g = d.gest
    const ga = t - d.g0
    if (g && ga > GESTURE_SEC[g]) g = d.gest = null
    const mv = still ? 0 : 1
    let ax0 = 0
    let ax1 = 0
    let ain = 0
    let tilt = 0
    let roll = 0
    let hop = 0
    let spin = 0
    if (g === 'amen') {
      ax0 = ax1 = -1.15
      ain = 0.45
      tilt = still ? 0.2 : 0.3 * Math.max(0, Math.sin(ga * 7.4))
    } else if (g === 'pray') {
      ax0 = ax1 = -1.15
      ain = 0.45
      tilt = 0.3 + Math.sin(ga * 1.3) * 0.015 * mv
    } else if (g === 'praise') {
      ax0 = -2.7 + Math.sin(ga * 2.6) * 0.1 * mv
      ax1 = -2.7 - Math.sin(ga * 2.6) * 0.1 * mv
      ain = -0.3
      tilt = -0.06
      roll = Math.sin(ga * 2.6) * 0.09 * mv
    } else if (g === 'joy') {
      ax0 = -2.5 + Math.sin(ga * 8) * 0.45 * mv
      ax1 = -2.5 - Math.sin(ga * 8) * 0.45 * mv
      ain = -0.35
      hop = Math.abs(Math.sin(ga * 8)) * 0.16 * mv
      const k = ga / GESTURE_SEC.joy
      spin = mv * Math.PI * 2 * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
    }
    if (!moving && !still) d.heading = lerpAngle(d.heading, Math.atan2(S.faceX - d.x, S.faceZ - d.z), Math.min(1, dt * 3))
    const ease = still ? 1 : Math.min(1, dt * 9)
    d.armX[0] += (ax0 - d.armX[0]) * ease
    d.armX[1] += (ax1 - d.armX[1]) * ease
    d.armIn += (ain - d.armIn) * ease
    d.tilt += (tilt - d.tilt) * ease
    d.roll += (roll - d.roll) * ease
    if (moving) hop = Math.abs(Math.sin(d.phase)) * 0.08
    d.g.position.set(d.x, groundH(d.x, d.z) + hop, d.z)
    d.g.rotation.y = d.heading + spin
    d.body.rotation.set(d.tilt + (moving ? 0.05 : 0), 0, moving ? Math.sin(d.phase) * 0.1 : d.roll)
    d.arms.forEach((a, i) => {
      a.m.rotation.x = d.armX[i]
      a.m.rotation.y = -a.s * d.armIn
    })
  }
  // 다른 성도 인형 — 목록(props.peers)이 바뀌면 세우고·옮기고·거둔다
  const NO_PEERS: NonNullable<Stage3DProps['peers']> = []
  let peersSeen: Stage3DProps['peers'] = NO_PEERS
  const dropPeer = (id: string, d: Doll) => {
    const key = `peer:${id}`
    actors.delete(key)
    anchors.delete(key)
    const i = pickables.indexOf(d.g)
    if (i >= 0) pickables.splice(i, 1)
    scene.remove(d.g)
    d.mesh.geometry.dispose()
    for (const a of d.arms) a.m.geometry.dispose()
    peers.delete(id)
  }
  const syncPeers = () => {
    const list = meG.visible ? (p.current.peers ?? NO_PEERS) : NO_PEERS
    if (list === peersSeen) return
    peersSeen = list
    const keep = new Set(list.map(q => q.id))
    for (const [id, d] of [...peers]) if (!keep.has(id)) dropPeer(id, d)
    for (const q of list) {
      let d = peers.get(q.id)
      if (!d) {
        d = makeDoll()
        setDollLook(d, q.robe)
        ;[d.x, d.z] = dollOut(q.x, q.z)
        d.tx = q.x
        d.tz = q.z
        d.heading = Math.atan2(jxs - d.x, jzs - d.z)
        d.g.visible = true
        register(`peer:${q.id}`, d.g, PEG_STAND_H)
        peers.set(q.id, d)
        continue
      }
      if (q.robe !== d.robe) setDollLook(d, q.robe)
      if (q.x !== d.tx || q.z !== d.tz) {
        d.tx = q.x
        d.tz = q.z
        d.go = true
        d.stuck = 0
        d.gest = null
      }
    }
  }
  let meBoard: string | null = null
  const stepMe = (dt: number, t: number) => {
    const want = p.current.me
    const show = !!want
    // 처음 설 때와 판이 바뀔 때(책장을 넘겨 다른 이야기로)마다 자리를 다시 잡는다
    const stageKey = S.alone ? `${S.board}+sea` : S.board
    if (show !== meG.visible || (show && meBoard !== stageKey)) {
      meG.visible = show
      meBoard = show ? stageKey : null
      if (show) {
        // 판에 들어설 때마다 무리 가장자리에서 다시 시작 — 함께 온 성도와 겹치지 않게 조금씩 흩어 선다
        //  바다 이야기에선 기슭에 서서 지켜본다(본문엔 제자들만 배에 있다)
        const s0: [number, number] = S.alone ? [SEA_X + 7, SEA_SHORE + 5] : ME_START
        ;[me.x, me.z] = dollOut(s0[0] + (Math.random() - 0.5) * 5, s0[1] + (Math.random() - 0.5) * 4)
        me.go = false
        me.gest = null
        me.heading = Math.atan2(S.faceX - me.x, S.faceZ - me.z)
        p.current.onMeAt?.(me.x, me.z, false)
      }
    }
    syncPeers()
    if (!show || !want) {
      meMark.visible = false
      return
    }
    if (want.robe !== me.robe) setDollLook(me, want.robe)
    stepDoll(me, dt, t, true)
    for (const d of peers.values()) stepDoll(d, dt, t, false)
    const ma = t - markAt
    meMark.visible = !still && ma < 0.9
    if (meMark.visible) {
      meMark.scale.setScalar(1 + ma * 2.2)
      meMark.material.opacity = 0.85 * (1 - ma / 0.9)
    }
  }

  return {
    me,
    peers,
    step: stepMe,
    walkTo: meWalkTo,
    groundHit,
    /** 내 인형이 몸짓을 한다(걷던 중이면 멈춘다) */
    gesture: (g: MeGesture) => {
      if (!meG.visible) return
      me.go = false
      me.gest = g
      me.g0 = S.clock
    },
    peerGesture: (id: string, g: MeGesture) => {
      const d = peers.get(id)
      if (!d) return
      d.go = false
      d.gest = g
      d.g0 = S.clock
    },
  }
}
