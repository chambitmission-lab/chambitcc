// 물 위를 걸으심(마 14:22-33) — 제자들의 배·물 위를 걸으시는 예수님·베드로.
import * as THREE from 'three'
import type { WalkingProp } from '../../stories/walking'
import { WATER_Y, shoreZ } from '../layout'
import { PEG_JESUS_H, PEG_JESUS_LOOK, PEG_ME_SHOULDER, PEG_STAND_H, pegJesusStandGeo, pegMeArmGeo, pegRockGeo, pegSeatedGeo } from '../pegdoll'
import { seaWave } from '../terrain'
import { buildBoatHull } from '../village'
import { lerpAngle, radialTex, type StageCtx, type StoryStage } from './types'

export function createSeaStory(S: StageCtx): StoryStage {
  const { scene, seats, seatLooks, actors, anchors, pickables, makeRig, anyLook, register, lit, p, still, jg, jxs, jzs } = S
  const pegMat = S.mats.peg
  const flatMat = S.mats.flat

  // ── 물 위를 걸으심(마 14:22-33) — 무리를 보내신 뒤의 빈 들과 밤바다.
  //    배는 기슭을 떠나 바람에 시달리고(storm), 예수님이 기슭에서 배를 향해 물 위를 걸어가신다(walk — 북쪽으로 가시므로 늘 뒷모습).
  //    베드로가 배에서 내려 걷다가(come) 빠지고(sink) 붙들리며(hold), 함께 배에 오르면(aboard) 바람이 그치고 제자들이 절한다(worship).
  const SEA_X = 3
  const SEA_SHORE = shoreZ(SEA_X)
  const BOAT_NEAR = SEA_SHORE - 9
  const BOAT_FAR = SEA_SHORE - 27
  const seaBoat = new THREE.Group()
  seaBoat.add(lit(new THREE.Mesh(buildBoatHull(91), flatMat)))
  // 배 안 자리(배 기준 x·z) — 첫 자리가 베드로(남쪽 뱃전, 예수님이 오시는 쪽)
  const BOAT_SEATS: [number, number][] = [[0.3, 0.55], [1.5, -0.5], [1.5, 0.5], [2.5, 0], [0.3, -0.55], [-2.5, 0]]
  const boatLooks = ['peter', 'andrew', 'james', 'john'].map(id => seatLooks.get(id))
  const boatDolls = BOAT_SEATS.map(([x, z], i) => {
    const k = boatLooks[i] ?? anyLook(20 + i, false)
    const m = lit(new THREE.Mesh(pegSeatedGeo(k, i % 3 === 1 ? 1 : 0, 900 + i), pegMat))
    m.position.set(x, 0.6, z)
    m.rotation.order = 'YXZ'
    m.rotation.y = Math.PI / 2
    m.scale.setScalar(0.92)
    seaBoat.add(m)
    return { m, x, z, ph: i * 1.9, ry: Math.PI / 2, tilt: 0 }
  })
  seaBoat.visible = false
  scene.add(seaBoat)
  // 물 위를 걸으시는 예수님 — 선 나무 인형, 오른팔만 따로(말씀하실 때·붙드실 때)
  const JW_S = 1.12
  const JW_H = PEG_STAND_H * JW_S
  const jw = new THREE.Group()
  jw.add(lit(new THREE.Mesh(pegJesusStandGeo(), pegMat)))
  const jwArm = lit(new THREE.Mesh(pegMeArmGeo(PEG_JESUS_LOOK, -1), pegMat))
  jwArm.position.set(-PEG_ME_SHOULDER[0], PEG_ME_SHOULDER[1], PEG_ME_SHOULDER[2])
  jw.add(jwArm)
  jw.scale.setScalar(JW_S)
  jw.rotation.y = Math.PI
  jw.visible = false
  jw.userData.id = 'jesus'
  scene.add(jw)
  pickables.push(jw)
  anchors.set('jesus', out => {
    const o = jw.visible ? jw : jg
    return out.copy(o.position).setY(o.position.y + (jw.visible ? JW_H : PEG_JESUS_H))
  })
  // 발밑 물빛 — 밤바다에서도 어디 계신지 보이게
  const jwGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,240,205,.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  jwGlow.visible = false
  scene.add(jwGlow)
  // 산 위 빈 바위 — 내려가신 뒤
  const rockOnly = lit(new THREE.Mesh(pegRockGeo(), pegMat))
  rockOnly.position.copy(jg.position)
  rockOnly.rotation.y = Math.PI
  rockOnly.visible = false
  scene.add(rockOnly)
  // 물 위에 내려선 베드로
  const pw = makeRig('sea-peter', boatLooks[0] ?? anyLook(20, false))
  pw.g.visible = false
  register('sea-peter', pw.g, PEG_STAND_H * pw.scale)
  const seaSt = {
    on: false, storm: 0, boatZ: BOAT_NEAR, walking: false, inBoat: false, viewed: false,
    jx: SEA_X - 1.2, jz: SEA_SHORE - 0.5, jHead: Math.PI, jPhase: 0,
    pOut: false, px: 0, pz: 0, pHead: 0, pPhase: 0, sink: 0,
  }
  const stepSea = (dt: number, t: number) => {
    const want = p.current.stageProps as readonly WalkingProp[]
    const on = want.includes('alone')
    if (on !== seaSt.on) {
      seaSt.on = on
      S.alone = on
      for (const st of seats.values()) st.mesh.visible = !on
      seaBoat.visible = on
      Object.assign(seaSt, { boatZ: BOAT_NEAR, walking: false, inBoat: false, viewed: false, pOut: false, sink: 0 })
      jw.visible = jwGlow.visible = rockOnly.visible = pw.g.visible = false
      jg.visible = true
      actors.set('jesus', { id: 'jesus', obj: jg, h: PEG_JESUS_H })
      S.faceX = jxs
      S.faceZ = jzs
    }
    // 밤바다엔 제자들의 배 한 척뿐 — 낮에 떠다니던 돛배와 갈매기는 거둔다
    for (const b of S.boats) b.m.visible = !on
    for (const b of S.birds) b.m.visible = !on
    const storm = on && want.includes('storm')
    const k = (rate: number) => (still ? 1 : Math.min(1, dt * rate))
    seaSt.storm += ((storm ? 1 : 0) - seaSt.storm) * k(storm ? 0.7 : 0.9)
    if (!on) return
    const w = still ? 0 : seaSt.storm
    const hAt = (x: number, z: number) => (still ? WATER_Y : seaWave(x, z, t, seaSt.storm))
    /** (x,z) 를 목표로 한 걸음 — 닿았으면 true */
    const go = (o: { x: number; z: number }, tx: number, tz: number, speed: number) => {
      const dx = tx - o.x
      const dz = tz - o.z
      const d = Math.hypot(dx, dz)
      const s = still ? d : Math.min(d, speed * dt)
      if (d > 1e-4) {
        o.x += (dx / d) * s
        o.z += (dz / d) * s
      }
      return d - s < 0.12
    }
    // 배 — 기슭을 떠나 멀리 나간다. 바람이 거스르면 크게 흔들린다
    const bz = { x: 0, z: seaSt.boatZ }
    go(bz, 0, BOAT_FAR, 1.7)
    seaSt.boatZ = bz.z
    const boatY = hAt(SEA_X, seaSt.boatZ) - 0.34
    seaBoat.position.set(SEA_X, boatY, seaSt.boatZ)
    seaBoat.rotation.set(Math.sin(t * 1.5 + 1) * 0.17 * w, 0, Math.sin(t * 1.9) * 0.13 * w)
    // 바람이 일면 바다 쪽으로 다가가 본다(한 번만)
    if (storm && !seaSt.viewed && !S.turning()) {
      seaSt.viewed = true
      S.flyTo(new THREE.Vector3(SEA_X, 0, BOAT_FAR + 9), 60, 2600)
    }

    const walk = want.includes('walk')
    const come = want.includes('come')
    const sink = want.includes('sink')
    const hold = want.includes('hold')
    const aboard = want.includes('aboard')
    if (walk !== seaSt.walking) {
      seaSt.walking = walk
      jw.visible = rockOnly.visible = walk
      jg.visible = !walk
      actors.set('jesus', { id: 'jesus', obj: walk ? jw : jg, h: walk ? JW_H : PEG_JESUS_H })
      seaSt.jx = SEA_X - 1.2
      seaSt.jz = SEA_SHORE - 0.5
      seaSt.inBoat = false
    }
    if (!aboard) seaSt.inBoat = false
    if (come !== seaSt.pOut) {
      seaSt.pOut = come
      seaSt.px = SEA_X + 0.3
      seaSt.pz = seaSt.boatZ + 1.7
      seaSt.sink = 0
    }
    // 베드로 — 배에서 내려 예수님께 걷다가, 바람을 보고 빠지고, 붙들려 올라온다
    const showP = come && !seaSt.inBoat
    pw.g.visible = showP
    boatDolls[0].m.visible = !showP
    if (showP) {
      const o = { x: seaSt.px, z: seaSt.pz }
      let moving = false
      if (aboard) moving = !go(o, SEA_X + 0.3, seaSt.boatZ + 1.7, 1.6)
      else if (!sink && !hold) moving = !go(o, SEA_X - 0.6, seaSt.boatZ + 3.9, 1.0)
      seaSt.px = o.x
      seaSt.pz = o.z
      seaSt.sink += ((sink ? 1 : 0) - seaSt.sink) * k(sink ? 2.2 : 3)
      seaSt.pPhase += moving ? dt * 7 : 0
      seaSt.pHead = lerpAngle(seaSt.pHead, Math.atan2(seaSt.jx - o.x, seaSt.jz - o.z), k(5))
      const flail = still ? 0 : seaSt.sink
      pw.g.position.set(o.x, hAt(o.x, o.z) - 0.78 * seaSt.sink * pw.scale + (moving && !still ? Math.abs(Math.sin(seaSt.pPhase)) * 0.04 : 0), o.z)
      pw.g.rotation.y = seaSt.pHead
      pw.body.rotation.set(-0.12 * flail, 0, Math.sin(t * 9) * 0.13 * flail + (moving && !still ? Math.sin(seaSt.pPhase) * 0.08 : 0))
    }
    // 예수님 — 기슭에서 배 쪽으로. 베드로가 빠지면 곧 다가가 손을 내미신다
    if (walk) {
      const o = { x: seaSt.jx, z: seaSt.jz }
      let moving = false
      if (seaSt.inBoat) {
        o.x = SEA_X - 1.2
        o.z = seaSt.boatZ
      } else if (aboard) {
        if (go(o, SEA_X - 1.2, seaSt.boatZ + 1.6, 2.2)) seaSt.inBoat = true
        else moving = true
      } else if (hold && showP) moving = !go(o, seaSt.px - 0.2, seaSt.pz + 0.8, 2.6)
      else moving = !go(o, SEA_X - 1.2, seaSt.boatZ + 5.5, 2.4)
      seaSt.jx = o.x
      seaSt.jz = o.z
      seaSt.jPhase += moving ? dt * 6 : 0
      const lookX = hold && showP ? seaSt.px : SEA_X - 1.2
      const lookZ = hold && showP ? seaSt.pz : seaSt.boatZ - 3
      seaSt.jHead = lerpAngle(seaSt.jHead, Math.atan2(lookX - o.x, lookZ - o.z), k(4))
      const y = seaSt.inBoat ? boatY + 0.88 : hAt(o.x, o.z) + 0.02 + (moving && !still ? Math.abs(Math.sin(seaSt.jPhase)) * 0.025 : 0)
      jw.position.set(o.x, y, o.z)
      jw.rotation.y = seaSt.jHead
      // 오른팔 — 붙드실 때는 앞으로 내밀고, 말씀하실 때는 드신다
      const armTo = hold ? -1.3 : p.current.jesusSpeaking ? -2.05 + (still ? 0 : Math.sin(t * 1.6) * 0.08) : 0
      jwArm.rotation.x += (armTo - jwArm.rotation.x) * k(4)
      jwGlow.visible = !seaSt.inBoat
      jwGlow.position.set(o.x, y + 0.07, o.z)
    } else jwGlow.visible = false
    S.faceX = walk ? seaSt.jx : SEA_X
    S.faceZ = walk ? seaSt.jz : seaSt.boatZ
    // 배 안 제자들 — 걸어오심을 보면 그쪽을 보고, 무서워 몸을 젖히고(fear), 끝에는 절한다(worship)
    const fear = want.includes('fear')
    const worship = want.includes('worship')
    const jlx = seaSt.jx - SEA_X
    const jlz = seaSt.jz - seaSt.boatZ
    for (const d of boatDolls) {
      d.ry = lerpAngle(d.ry, walk ? Math.atan2(jlx - d.x, jlz - d.z) : Math.PI / 2, k(3))
      d.tilt += ((worship ? 0.6 : fear ? -0.24 : 0) - d.tilt) * k(worship ? 2.2 : 4)
      const shake = fear && !still ? Math.sin(t * 23 + d.ph) * 0.035 : 0
      d.m.rotation.set(d.tilt + shake, d.ry + (still ? 0 : Math.sin(t * 0.6 + d.ph) * 0.05), shake)
    }
  }

  return {
    step: stepSea,
    storm: () => seaSt.storm,
    // '나'는 기슭에 서서 지켜본다(본문엔 제자들만 배에 있다)
    meStart: [SEA_X + 7, SEA_SHORE + 5],
  }
}
