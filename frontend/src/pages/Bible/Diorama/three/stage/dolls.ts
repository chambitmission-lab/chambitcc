// 내 인형과 함께 듣는 성도의 인형 — 걷기·몸짓·자리 잡기.
import * as THREE from 'three'
import { HALF_X, JESUS_AT, Z_S, groundH, inland } from '../layout'
import { PEG_ME_SHOULDER, PEG_SEATED_H, PEG_STAND_H, meLook, pegMeArmGeo, pegMeBodyGeo, pegSeatedGeo } from '../pegdoll'
import { GESTURE_SEC, lerpAngle, pushOut, type MeAct, type MeGesture, type Stage3DProps, type StageCtx } from './types'

export function createDolls(S: StageCtx) {
  const { scene, seats, actors, anchors, pickables, register, lit, p, still, jxs, jzs } = S
  const pegMat = S.mats.peg

  // ── 내 인형 — "오늘 이 말씀을 듣는 나". 본문 속 인물이 아니라서 무리 바깥 가장자리에서 시작하고,
  //    예수님·제자 둘레에는 들어가지 못한다. 땅을 누르면 그리로 통통 걸어가고, 몸짓(아멘·기도·찬양)은 팔을 따로 돌려 한다.
  //    같은 장면을 보는 다른 성도의 인형(peers)도 같은 틀로 세운다 — 자리(가려는 곳)와 몸짓 신호만 받아 이 화면에서 재생한다.
  const ME_START: [number, number] = [JESUS_AT.x + 5.5, JESUS_AT.z + 4.5]
  interface Doll {
    g: THREE.Group
    body: THREE.Group
    mesh: THREE.Mesh
    arms: { m: THREE.Mesh; s: 1 | -1 }[]
    /** 앉은 몸 — 앉아 있을 때만 선 몸(body) 대신 보인다 */
    seat: THREE.Mesh
    robe: string
    x: number
    z: number
    tx: number
    tz: number
    go: boolean
    stuck: number
    heading: number
    phase: number
    gest: MeAct | null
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
    const seat = lit(new THREE.Mesh(new THREE.BufferGeometry(), pegMat))
    seat.rotation.order = 'YXZ'
    seat.visible = false
    g.add(body, seat)
    g.visible = false
    scene.add(g)
    return {
      g, body, mesh, arms, seat, robe: '', x: ME_START[0], z: ME_START[1], tx: 0, tz: 0, go: false, stuck: 0, heading: Math.PI, phase: 0,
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
    d.seat.geometry.dispose()
    d.seat.geometry = pegSeatedGeo(k, 0, 7)
    d.robe = robe
  }
  const me = makeDoll()
  const meG = me.g
  register('me', meG, PEG_STAND_H)
  // 이름표는 앉으면 머리 높이만큼 내려온다
  anchors.set('me', out => out.copy(meG.position).setY(meG.position.y + (me.seat.visible ? PEG_SEATED_H : PEG_STAND_H)))
  setDollLook(me, p.current.me?.robe ?? '#3182f6')
  const peers = new Map<string, Doll>()
  /** 설 수 있는 땅 — 판 안쪽, 물에서 조금 떨어진 뭍 */
  const meOk = (x: number, z: number) => Math.abs(x) < HALF_X - 2 && z < Z_S - 2 && inland(x, z) > 1.2
  /** 예수님 둘레와 앉은 사람 자리에서 밀어낸다 — 살짝 옆으로도 밀어 돌아가게 한다. withPeers 면 다른 성도 인형도 비킨다 */
  const ME_KEEP = 3.3
  const dollOut = (x: number, z: number, withPeers = false): [number, number] => {
    const pt = { x, z }
    pushOut(pt, jxs, jzs - 0.5, ME_KEEP)
    if (!S.alone) for (const st of seats.values()) pushOut(pt, st.mesh.position.x, st.mesh.position.z, 0.42)
    // 판마다 돌아갈 것이 다르다(마을의 집·우리, 빈 들의 먼 무리)
    S.avoid(pt)
    if (withPeers) for (const q of peers.values()) pushOut(pt, q.x, q.z, 0.46)
    return [pt.x, pt.z]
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
  const stepDoll = (d: Doll, dt: number, t: number, withPeers: boolean, sit = false, hopAt?: number) => {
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
    } else if (g === 'bow') {
      // 절하기 — 두 손을 앞에 모으고 허리를 깊이 숙였다 천천히 든다
      ax0 = ax1 = -0.7
      ain = 0.4
      tilt = ga < GESTURE_SEC.bow - 0.9 ? 0.85 : 0
    }
    if (!moving && !still) d.heading = lerpAngle(d.heading, Math.atan2(S.faceX - d.x, S.faceZ - d.z), Math.min(1, dt * 3))
    const ease = still ? 1 : Math.min(1, dt * 9)
    d.armX[0] += (ax0 - d.armX[0]) * ease
    d.armX[1] += (ax1 - d.armX[1]) * ease
    d.armIn += (ain - d.armIn) * ease
    d.tilt += (tilt - d.tilt) * ease
    d.roll += (roll - d.roll) * ease
    if (moving) hop = Math.abs(Math.sin(d.phase)) * 0.08
    // 앉기 — 걷는 동안에는 선 몸으로. 앉은 몸은 팔이 붙어 있어 숙임·흔들림만 따라 한다
    const seated = sit && !moving
    d.body.visible = !seated
    d.seat.visible = seated
    if (seated) {
      const ago = hopAt !== undefined && !still ? t - hopAt : 99
      hop = ago >= 0 && ago < 0.9 ? Math.abs(Math.sin(ago * 7)) * 0.07 * (1 - ago / 0.9) : 0
      spin = 0
      d.seat.rotation.set(d.tilt * 0.6, 0, d.roll)
    }
    d.g.position.set(d.x, groundH(d.x, d.z) + hop - (seated ? 0.02 : 0), d.z)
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
  let meStory: string | null = null
  const stepMe = (dt: number, t: number) => {
    const want = p.current.me
    const show = !!want
    // 처음 설 때와 책장을 넘겨 다른 이야기로 갈 때마다 자리를 다시 잡는다
    const story = p.current.story
    if (show !== meG.visible || (show && meStory !== story)) {
      meG.visible = show
      meStory = show ? story : null
      if (show) {
        // 판에 들어설 때마다 무리 가장자리에서 다시 시작 — 함께 온 성도와 겹치지 않게 조금씩 흩어 선다
        //  이야기가 설 자리를 정해 두었으면 거기서(바다 이야기의 기슭)
        const s0 = S.story?.meStart ?? ME_START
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
      S.me.shown = S.me.seated = false
      return
    }
    if (want.robe !== me.robe) setDollLook(me, want.robe)
    stepDoll(me, dt, t, true, !!p.current.meSeated, S.me.hopAt)
    S.me.shown = true
    S.me.seated = me.seat.visible
    S.me.x = me.x
    S.me.z = me.z
    S.me.heading = me.heading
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
    gesture: (g: MeAct) => {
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
