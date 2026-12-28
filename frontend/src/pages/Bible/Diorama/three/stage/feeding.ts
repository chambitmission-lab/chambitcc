// 오병이어(마 14:13-21) — 떡·바구니 소품과, 제자들이 무리 사이를 돌며 떡을 나누는 연출.
import * as THREE from 'three'
import { BESIDE } from '../../scene'
import type { FeedingProp } from '../../stories/feeding'
import { basketGeo, loavesGeo } from '../figures'
import { JESUS_AT, at, groundH } from '../layout'
import { PEG_SEATED_H, PEG_STAND_H, pegBreadGeo, pegStandingGeo } from '../pegdoll'
import { SEAT_K, lerpAngle, type Rig, type Seat, type StageCtx, type StoryStage } from './types'

export function createFeeding(S: StageCtx): StoryStage {
  const { scene, seats, seatLooks, actors, anchors, pickables, makeRig, lit, p, still } = S
  const pegMat = S.mats.peg
  const figMat = S.mats.fig

  // ── 오병이어 소품 — 떡 다섯 개와 물고기 두 마리(예수님 곁), 남은 조각을 거둔 열두 바구니(예수님 양옆에 줄지어)
  //  이야기 흐름(절)에 맞춰 톡 솟아오른다. 처음엔 숨겨 둔다
  interface PropItem { m: THREE.Mesh; kind: FeedingProp; delay: number; k: number; on: number }
  const propItems: PropItem[] = []
  const jx0 = JESUS_AT.x
  const jz0 = JESUS_AT.z - 0.3
  const loaves = lit(new THREE.Mesh(loavesGeo(), figMat))
  loaves.position.copy(at(jx0 + 0.72, jz0 - 0.42))
  loaves.rotation.y = 0.4
  loaves.visible = false
  scene.add(loaves)
  propItems.push({ m: loaves, kind: 'loaves', delay: 0, k: 0, on: -1 })
  {
    // 앉은 사람과 겹치지 않는 자리만 — 예수님 양옆으로 세 줄씩
    const seatXZ = [...seats.values()].map(st => st.mesh.position)
    const spots: [number, number][] = []
    for (let row = 0; row < 4 && spots.length < 12; row++) {
      for (let col = 0; col < 8 && spots.length < 12; col++) {
        const side = col % 2 ? 1 : -1
        const x = jx0 + side * (1.05 + Math.floor(col / 2) * 0.55)
        const z = jz0 + 0.25 - row * 0.55
        if (seatXZ.some(q => Math.hypot(q.x - x, q.z - z) < 0.55)) continue
        if (Math.hypot(x - loaves.position.x, z - loaves.position.z) < 0.5) continue
        spots.push([x, z])
      }
    }
    spots.forEach(([x, z], i) => {
      const m = lit(new THREE.Mesh(basketGeo(true, 70 + i), figMat))
      m.position.copy(at(x, z))
      m.rotation.y = i * 1.7
      m.visible = false
      scene.add(m)
      propItems.push({ m, kind: 'baskets', delay: 0.25 + i * 0.16, k: 0, on: -1 })
    })
  }

  // ── 오병이어 연출(나무 인형일 때만) — 제자 넷이 일어나 예수님 앞에 나아오고(gather),
  //    떡 바구니를 안고 무리 사이 통로(앉은 줄과 줄 사이 원호)를 지그재그로 돌며 떡을 나눈다(serve).
  //    제자가 곁을 지나면 그 사람 무릎에 떡이 톡 생기고 한 번 통 뛴다. 20절(bread)엔 아직 못 받은 사람도 모두 받는다
  interface Server { id: string; seat: Seat; rig: Rig; carry: THREE.Mesh; x: number; z: number; heading: number; phase: number; up: boolean; route: [number, number][]; ri: number; home: [number, number]; spot: [number, number] }
  const servers: Server[] = []
  const DISC = ['peter', 'andrew', 'james', 'john']
  const jxs = JESUS_AT.x
  const jzs = JESUS_AT.z - 0.3
  // 예수님 앞 — 제자들이 나아와 서는 자리
  const SPOTS: [number, number][] = [[jxs - 1.25, jzs - 1.15], [jxs - 0.5, jzs - 1.45], [jxs + 0.5, jzs - 1.45], [jxs + 1.25, jzs - 1.15]]
  // 무리는 한 점을 가운데 둔 원호 줄로 앉아 있다(seatOf) — 그 가운데와 줄 반지름
  const CC = { x: JESUS_AT.x, z: JESUS_AT.z - (26 / 0.6) * SEAT_K - 0.5 }
  const crowdSeats = [...seats.entries()].filter(([id]) => !DISC.includes(id)).map(([id, st]) => {
    // 내 둘레 사람들은 원호 줄이 아니라 통로 계산에서 뺀다(떡은 함께 받는다)
    const beside = id.startsWith(BESIDE)
    const dx = st.mesh.position.x - CC.x
    const dz = st.mesh.position.z - CC.z
    return { id, st, beside, R: Math.hypot(dx, dz), a: Math.atan2(dx, -dz) }
  })
  let breadMesh: THREE.InstancedMesh | null = null
  const breadK: number[] = []
  const breadOn: number[] = []
  if (crowdSeats.length) {
    breadMesh = new THREE.InstancedMesh(pegBreadGeo(), pegMat, crowdSeats.length)
    breadMesh.castShadow = true
    breadMesh.frustumCulled = false
    crowdSeats.forEach((_, i) => {
      breadK[i] = 0
      breadOn[i] = -1
    })
    scene.add(breadMesh)
    const rowSeats = crowdSeats.filter(c => !c.beside)
    // 통로 — 첫 줄 앞, 그리고 줄과 줄 사이
    const rowR = (k: number) => SEAT_K * (178 + 72 * k)
    const maxR = Math.max(...rowSeats.map(c => c.R))
    const aisles: { R: number; E: number }[] = []
    for (let k = -1; rowR(k + 1) - 0.55 < maxR + 0.6; k++) {
      const R = k < 0 ? rowR(0) - 0.55 : rowR(k) + 0.55
      const near = rowSeats.filter(c => Math.abs(c.R - R) < 1.2)
      if (!near.length) continue
      aisles.push({ R, E: Math.max(...near.map(c => Math.abs(c.a))) + 0.3 })
    }
    const pt = (R: number, a: number): [number, number] => [CC.x + R * Math.sin(a), CC.z - R * Math.cos(a)]
    DISC.forEach((id, di) => {
      const seat = seats.get(id)
      const k = seatLooks.get(id)
      if (!seat || !k) return
      // 나아올 때는 빈손, 나눌 때는 떡 바구니를 안은 몸으로 바꿔 낀다
      const rig = makeRig(`up-${id}`, k)
      const carry = lit(new THREE.Mesh(pegStandingGeo(k, `serve-${id}`), pegMat))
      carry.visible = false
      rig.g.add(carry)
      rig.g.visible = false
      rig.g.userData.id = id
      pickables.push(rig.g)
      // 제자마다 통로를 나눠 맡는다(0·4·8 / 1·5 / 2·6 / 3·7 …), 왼쪽 제자는 왼쪽 끝에서 출발
      const mine = aisles.filter((_, ai) => ai % 4 === di)
      let side = di < 2 ? -1 : 1
      const route: [number, number][] = []
      let prevE = 0
      let prevR = aisles[0]?.R ?? 2
      route.push(pt(prevR, side * (aisles[0]?.E ?? 1.8)))
      for (const a of mine) {
        // 끝자락(무리 바깥)을 따라 다음 통로로 옮겨 간 뒤 통로를 따라 반대편 끝까지
        const E = Math.max(a.E, prevE)
        route.push(pt(prevR, side * E), pt(a.R, side * E))
        const n = Math.max(2, Math.ceil((a.R * a.E * 2) / 0.6))
        for (let j = 0; j <= n; j++) route.push(pt(a.R, side * a.E * (1 - (2 * j) / n)))
        side = -side
        prevE = a.E
        prevR = a.R
      }
      // 다 나누면 바깥으로 돌아 예수님 앞으로
      const E0 = Math.max(prevE, aisles[0]?.E ?? 1.8)
      route.push(pt(prevR, side * E0), pt(aisles[0]?.R ?? 2, side * E0))
      const home: [number, number] = [seat.mesh.position.x, seat.mesh.position.z]
      servers.push({ id, seat, rig, carry, x: home[0], z: home[1], heading: seat.ry, phase: di, up: false, route, ri: 0, home, spot: SPOTS[di] })
      anchors.set(id, out => {
        const o = rig.g.visible ? rig.g.position : seat.mesh.position
        return out.copy(o).setY(o.y + (rig.g.visible ? PEG_STAND_H * rig.scale : PEG_SEATED_H))
      })
    })
  }
  // ── 앉아 있는 내 인형에게도 — 가장 가까운 제자가 바구니를 안고 걸어와 떡을 건넨다(나도 오천 명 가운데 한 사람)
  const myBread = lit(new THREE.Mesh(pegBreadGeo(), pegMat))
  myBread.visible = false
  scene.add(myBread)
  /** by 내게 오는 제자, here 내 앞에 와 섰다 — 손을 내밀 때(acted)까지 떡을 들고 기다린다 */
  const mine = { on: -1, k: 0, by: null as Server | null, here: false }

  // ── 옆 사람에게 건네기 — 내 떡을 떼어 끌면 옆 사람이 받고, 그 사람이 또 옆으로 건넨다.
  //    본문에는 제자들이 나눠 준 것까지만 있다. 상상으로 더한 장면이라고 자막 줄에 밝힌다(stories/feeding.ts act.give)
  /** 건넬 수 있는 거리(m) · 놓을 때 이만큼 가까우면 받는다 */
  const REACH = 2.6
  const CATCH = 1.1
  /** 옆으로 이어지는 사람 수 */
  const HOPS = 8
  const piece = lit(new THREE.Mesh(pegBreadGeo(), pegMat))
  piece.visible = false
  scene.add(piece)
  // 받을 수 있는 사람 발밑의 빛
  const glows = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.6, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffd77a', transparent: true, opacity: 0, depthWrite: false }),
    )
    m.visible = false
    scene.add(m)
    return m
  })
  const pass = {
    phase: 'idle' as 'idle' | 'held' | 'back' | 'chain' | 'done',
    near: [] as number[],
    chain: [] as number[],
    leg: 0,
    t0: 0,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
  }
  const besideBy = (x: number, z: number, max: number, skip: number[]) =>
    crowdSeats
      .map((c, i) => ({ i, d: Math.hypot(c.st.mesh.position.x - x, c.st.mesh.position.z - z), ok: c.beside && !skip.includes(i) }))
      .filter(c => c.ok && c.d < max)
      .sort((a, b) => a.d - b.d)
      .map(c => c.i)
  /** 앉은 사람 무릎 위 */
  const lapOf = (i: number, out: THREE.Vector3) => {
    const m = crowdSeats[i].st.mesh
    return out.set(0, 0.24 * m.scale.x, 0.3 * m.scale.x).applyAxisAngle(_up, crowdSeats[i].st.ry).add(m.position)
  }
  const startChain = (first: number | undefined) => {
    pass.chain = []
    let at = first
    while (at !== undefined && pass.chain.length < HOPS) {
      pass.chain.push(at)
      const q = crowdSeats[at].st.mesh.position
      at = besideBy(q.x, q.z, 2.6, pass.chain)[0]
    }
    pass.phase = 'chain'
    pass.leg = 0
    pass.t0 = S.clock
    pass.from.copy(piece.position)
    p.current.onGave?.()
  }
  const stepPass = (dt: number, t: number) => {
    const state = p.current.passing
    if (!state || mine.on < 0) {
      pass.phase = 'idle'
      piece.visible = false
      for (const g of glows) g.visible = false
      return
    }
    // 화면에 잘 보이는 사람만 — 자막·단추에 가리거나 화면 끝에 걸린 사람은 고르지 않는다
    if (pass.phase === 'idle')
      pass.near = besideBy(S.me.x, S.me.z, REACH, [])
        .filter(i => {
          _bp.copy(crowdSeats[i].st.mesh.position).project(S.camera)
          return Math.abs(_bp.x) < 0.85 && _bp.y > -0.35
        })
        .slice(0, glows.length)
    const offered = state === 'offer' && pass.phase !== 'chain' && pass.phase !== 'done'
    glows.forEach((g, n) => {
      const i = pass.near[n]
      g.visible = offered && i !== undefined
      if (!g.visible) return
      const q = crowdSeats[i].st.mesh.position
      // 비탈에 눕힌다 — 반듯하게 두면 반쪽이 땅에 묻힌다
      g.position.set(q.x, groundH(q.x, q.z) + 0.07, q.z)
      _bp.set(groundH(q.x - 0.4, q.z) - groundH(q.x + 0.4, q.z), 0.8, groundH(q.x, q.z - 0.4) - groundH(q.x, q.z + 0.4)).normalize()
      g.quaternion.setFromUnitVectors(_up, _bp)
      const close = pass.phase === 'held' && Math.hypot(piece.position.x - q.x, piece.position.z - q.z) < CATCH
      g.scale.setScalar(close ? 1.25 : still ? 1 : 1 + Math.sin(t * 3) * 0.07)
      g.material.opacity = close ? 1 : 0.7
    })
    if (pass.phase === 'idle') {
      // 떼어 낼 수 있다 — 무릎 위 떡이 살짝 떠서 숨 쉰다
      piece.visible = offered
      piece.position.copy(myBread.position)
      piece.position.y += still ? 0.08 : 0.1 + Math.sin(t * 3) * 0.03
      piece.scale.setScalar(1.35)
    } else if (pass.phase === 'back') {
      piece.position.lerp(myBread.position, still ? 1 : Math.min(1, dt * 9))
      if (piece.position.distanceTo(myBread.position) < 0.06) pass.phase = 'idle'
    } else if (pass.phase === 'chain') {
      const i = pass.chain[pass.leg]
      if (i === undefined) {
        pass.phase = 'done'
        piece.visible = false
        return
      }
      const k = still ? 1 : Math.min(1, (t - pass.t0) / (pass.leg ? 0.6 : 0.35))
      lapOf(i, pass.to)
      piece.position.lerpVectors(pass.from, pass.to, k)
      piece.position.y += Math.sin(k * Math.PI) * 0.32
      piece.scale.setScalar(1.2)
      if (k >= 1) {
        giveBread(i, t)
        p.current.onMeBread?.()
        pass.from.copy(pass.to)
        pass.leg++
        pass.t0 = t + 0.12
      }
    }
  }

  // ── 먼 무리(오천 명)의 떡 — 내 무릎에서 시작해 언덕 끝까지 물결처럼 번진다
  /** 떡이 번지는 빠르기(m/s) */
  const WAVE = 7.5
  const far = S.far
  const farBread = far ? new THREE.InstancedMesh(pegBreadGeo(), pegMat, far.spots.length) : null
  const wave = { on: false, t0: 0, settled: true, far: 0 }
  if (farBread) {
    farBread.frustumCulled = false
    farBread.visible = false
    scene.add(farBread)
  }
  const stepWave = (t: number) => {
    if (!far || !farBread) return
    const on = wanted().includes('bread')
    if (on !== wave.on) {
      wave.on = on
      wave.t0 = t
      wave.settled = false
      wave.far = Math.max(...far.spots.map(s => Math.hypot(s.x - S.me.x, s.z - S.me.z)))
      farBread.visible = on
      if (!on) far.spots.forEach((_, i) => far.lift(i, 0))
      if (!on) far.commit()
    }
    if (!on || wave.settled) return
    const ago = still ? 99 : t - wave.t0
    far.spots.forEach((s, i) => {
      const a = ago - Math.hypot(s.x - S.me.x, s.z - S.me.z) / WAVE - ((i * 37) % 11) * 0.04
      const k = Math.max(0, Math.min(1, a / 0.35))
      const hop = a > 0 && a < 1.5 ? Math.abs(Math.sin(a * 6.3)) * 0.2 * (1 - a / 1.5) : 0
      far.lift(i, hop)
      _bp.set(0, 0.3 * s.s, 0.27 * s.s).applyAxisAngle(_up, s.ry)
      _bp.x += s.x
      _bp.y += groundH(s.x, s.z) + hop
      _bp.z += s.z
      _bq.setFromAxisAngle(_up, s.ry)
      _bs.setScalar(Math.max(0.0001, k * 1.15 * s.s))
      farBread.setMatrixAt(i, _bm.compose(_bp, _bq, _bs))
    })
    far.commit()
    farBread.instanceMatrix.needsUpdate = true
    if (ago > wave.far / WAVE + 2.6) wave.settled = true
  }
  const _bm = new THREE.Matrix4()
  const _bq = new THREE.Quaternion()
  const _bs = new THREE.Vector3()
  const _bp = new THREE.Vector3()
  const _up = new THREE.Vector3(0, 1, 0)
  let breadDirty = true
  /** 지금 절의 연출 — 다른 이야기 중이면 이 이야기 이름이 하나도 없어 모두 거둔다 */
  const wanted = () => p.current.stageProps as readonly FeedingProp[]
  const giveBread = (i: number, t: number) => {
    if (breadOn[i] >= 0) return
    breadOn[i] = t
    crowdSeats[i].st.hopAt = t
  }
  const stepServe = (dt: number, t: number) => {
    if (!breadMesh) return
    const want = wanted()
    const serve = want.includes('serve')
    const gather = want.includes('gather')
    if (!serve && !want.includes('bread')) {
      for (let i = 0; i < breadOn.length; i++) if (breadOn[i] >= 0 || breadK[i] > 0) {
        breadOn[i] = -1
        breadK[i] = 0
        crowdSeats[i].st.hopAt = undefined
        breadDirty = true
      }
    }
    if (want.includes('bread')) {
      // 20절 — 아직 못 받은 사람도 내 곁에서부터 차례로 다 받는다
      crowdSeats.forEach((c, i) => {
        const m = c.st.mesh.position
        if (breadOn[i] < 0) breadOn[i] = t + (still ? 0 : Math.hypot(m.x - S.me.x, m.z - S.me.z) / WAVE + Math.random() * 0.3)
      })
    }
    // 내 인형 — 나누는 동안 앉아 있으면 받는다. 일어서면 거둔다
    const me = S.me
    const meWaits = (serve || want.includes('bread')) && me.shown && me.seated
    if (!meWaits) {
      mine.on = -1
      mine.by = null
      mine.here = false
    } else if (mine.on < 0 && !mine.by && serve) {
      let best = Infinity
      for (const sv of servers) {
        const d = Math.hypot(sv.x - me.x, sv.z - me.z)
        if (sv.up && d < best) {
          best = d
          mine.by = sv
        }
      }
    }
    // 내 앞 한 걸음 — 제자가 와서 서는 자리
    const meFront: [number, number] = [me.x + Math.sin(me.heading) * 0.95, me.z + Math.cos(me.heading) * 0.95]
    for (const sv of servers) {
      const { rig, seat } = sv
      if (!serve) sv.ri = 0
      if (!serve && !gather) {
        // 자리로 — 장이 바뀌거나 앞 절로 돌아가면 곧바로 제자리에 앉는다
        if (sv.up) {
          sv.up = false
          rig.g.visible = false
          seat.mesh.visible = true
          actors.set(sv.id, { id: sv.id, obj: seat.mesh, h: PEG_SEATED_H })
          sv.x = sv.home[0]
          sv.z = sv.home[1]
        }
        continue
      }
      if (!sv.up) {
        sv.up = true
        rig.g.visible = true
        seat.mesh.visible = false
        actors.set(sv.id, { id: sv.id, obj: rig.g, h: PEG_STAND_H * rig.scale })
      }
      const toMe = serve && mine.by === sv
      const target = toMe ? meFront : serve && sv.ri < sv.route.length ? sv.route[sv.ri] : sv.spot
      const dx = target[0] - sv.x
      const dz = target[1] - sv.z
      const d = Math.hypot(dx, dz)
      const speed = serve ? 2.4 : 1.5
      let moving = false
      if (still) {
        sv.x = target[0]
        sv.z = target[1]
        if (serve && !toMe) sv.ri = sv.route.length
      } else if (d > 0.05) {
        const stepLen = Math.min(d, speed * dt)
        sv.x += (dx / d) * stepLen
        sv.z += (dz / d) * stepLen
        sv.heading = lerpAngle(sv.heading, Math.atan2(dx, dz), Math.min(1, dt * 8))
        moving = true
      }
      if (toMe) {
        // 다 왔으면 떡을 들고 서서 기다리다, 내가 손을 내밀면 건네고 하던 길로 돌아간다
        const here = Math.hypot(target[0] - sv.x, target[1] - sv.z) < 0.15
        if (here && !mine.here) p.current.onActReady?.()
        mine.here = here
        if (here && (p.current.acted || want.includes('bread'))) {
          mine.on = t
          mine.here = false
          mine.by = null
          me.hopAt = t
          p.current.onMeBread?.()
        }
      } else if (serve && sv.ri < sv.route.length && d < 0.12) sv.ri++
      if (!moving) sv.heading = lerpAngle(sv.heading, toMe ? Math.atan2(me.x - sv.x, me.z - sv.z) : Math.atan2(jxs - sv.x, jzs - sv.z), Math.min(1, dt * 4))
      const foot = Math.floor(sv.phase / Math.PI)
      sv.phase += moving ? speed * dt * 4.2 : 0
      // 통 뛰었다 땅에 닿을 때마다 한 걸음
      if (moving && Math.floor(sv.phase / Math.PI) !== foot) {
        const near = 1 - Math.hypot(sv.x - me.x, sv.z - me.z) / 7
        if (near > 0) p.current.onStep?.(near)
      }
      const hop = moving ? Math.abs(Math.sin(sv.phase)) * 0.08 : 0
      rig.g.position.set(sv.x, groundH(sv.x, sv.z) + hop, sv.z)
      rig.g.rotation.y = sv.heading
      rig.body.rotation.set(moving ? 0.05 : 0, 0, moving ? Math.sin(sv.phase) * 0.1 : 0)
      sv.carry.rotation.copy(rig.body.rotation)
      sv.carry.visible = serve
      rig.body.visible = !serve
      // 지나가며 곁에 앉은 사람에게 떡을 건넨다
      if (serve && sv.ri > 0 && sv.ri < sv.route.length) {
        crowdSeats.forEach((c, i) => {
          if (breadOn[i] < 0 && !c.beside && Math.hypot(c.st.mesh.position.x - sv.x, c.st.mesh.position.z - sv.z) < 0.85) giveBread(i, t)
        })
      }
    }
    // 무릎 위 떡 — 받은 순간 톡 커졌다 제자리
    crowdSeats.forEach((c, i) => {
      const to = breadOn[i] >= 0 && t >= breadOn[i] ? 1 : 0
      if (to && c.st.hopAt === undefined) c.st.hopAt = breadOn[i]
      const k0 = breadK[i]
      breadK[i] = still ? to : k0 + (to - k0) * Math.min(1, dt * 6)
      if (Math.abs(breadK[i] - k0) > 1e-4 || breadDirty) {
        const m = c.st.mesh
        const sc = m.scale.x
        const pop = breadK[i] + Math.sin(Math.min(1, breadK[i]) * Math.PI) * 0.35 * to
        _bp.set(0, 0.24 * sc, 0.3 * sc).applyAxisAngle(_up, c.st.ry).add(m.position)
        _bq.setFromAxisAngle(_up, c.st.ry)
        _bs.setScalar(Math.max(0.0001, pop * sc))
        breadMesh!.setMatrixAt(i, _bm.compose(_bp, _bq, _bs))
        breadMesh!.instanceMatrix.needsUpdate = true
      }
    })
    breadDirty = false
    // 내 무릎 위 떡
    const to = mine.on >= 0 ? 1 : 0
    mine.k = still ? to : mine.k + (to - mine.k) * Math.min(1, dt * 6)
    myBread.visible = mine.k > 0.01
    if (myBread.visible) {
      // 떼어 건넨 만큼 작아진다
      const left = pass.phase === 'held' || pass.phase === 'chain' || pass.phase === 'done' ? 0.75 : 1
      const pop = (mine.k + Math.sin(Math.min(1, mine.k) * Math.PI) * 0.35 * to) * left
      myBread.position.set(0, 0.24, 0.3).applyAxisAngle(_up, me.heading)
      myBread.position.x += me.x
      myBread.position.y += groundH(me.x, me.z)
      myBread.position.z += me.z
      myBread.rotation.y = me.heading
      myBread.scale.setScalar(Math.max(0.0001, pop))
    }
  }

  // 소품 — 차례로 톡 솟아오른다(조금 넘쳤다 제자리로)
  const stepProps = (dt: number, t: number) => {
    const want = wanted()
    for (const it of propItems) {
      const on = want.includes(it.kind)
      if (on && it.on < 0) it.on = t
      if (!on) it.on = -1
      const to = on && t - it.on >= it.delay ? 1 : 0
      it.k = still ? to : it.k + (to - it.k) * Math.min(1, dt * (to ? 4.5 : 9))
      const sc = it.k + (still ? 0 : Math.sin(Math.min(1, it.k) * Math.PI) * 0.25 * to)
      it.m.visible = sc > 0.01
      it.m.scale.setScalar(Math.max(0.001, sc))
    }
  }

  return {
    step: (dt: number, t: number) => {
      stepProps(dt, t)
      stepServe(dt, t)
      stepPass(dt, t)
      stepWave(t)
    },
    grab: r => {
      if (p.current.passing !== 'offer' || !piece.visible || (pass.phase !== 'idle' && pass.phase !== 'back')) return false
      // 손가락으로도 집히게 넉넉히
      if (r.distanceToPoint(piece.position) > 0.42) return false
      pass.phase = 'held'
      pass.plane.constant = -(myBread.position.y + 0.3)
      return true
    },
    drag: r => {
      if (pass.phase !== 'held' || !r.intersectPlane(pass.plane, _bp)) return
      const dx = _bp.x - S.me.x
      const dz = _bp.z - S.me.z
      const k = Math.min(1, REACH / Math.max(0.01, Math.hypot(dx, dz)))
      piece.position.set(S.me.x + dx * k, _bp.y, S.me.z + dz * k)
    },
    drop: () => {
      if (pass.phase !== 'held') return
      const to = pass.near
        .map(i => ({ i, d: Math.hypot(crowdSeats[i].st.mesh.position.x - piece.position.x, crowdSeats[i].st.mesh.position.z - piece.position.z) }))
        .sort((a, b) => a.d - b.d)[0]
      if (to && to.d < CATCH) startChain(to.i)
      else pass.phase = 'back'
    },
    pass: () => {
      if (p.current.passing === 'offer' && pass.phase !== 'chain' && pass.phase !== 'done') startChain(pass.near[0])
    },
    // 축사하실 때(14:19 "하늘을 우러러 축사하시고")는 손을 하늘 높이
    jesusArm: () => (wanted().includes('bless') ? -2.85 : null),
  }
}
