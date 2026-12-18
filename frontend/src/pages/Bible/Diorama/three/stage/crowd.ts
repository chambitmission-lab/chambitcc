// 예수님과 앉은 무리 — 나무 인형을 세우고, 말씀에 따라 몸짓하게 한다. 선 인형 한 개를 만드는 틀(makeRig)도 여기 둔다.
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import type { Look } from '../../scene'
import { lookOf } from '../figures'
import { JESUS_AT, at, groundH } from '../layout'
import { PEG_JESUS_H, PEG_JESUS_SHOULDER, PEG_SEATED_H, pegJesusArm, pegJesusGeo, pegSeatedGeo, pegStandingGeo } from '../pegdoll'
import { seatOf, type Rig, type Seat, type Stage3DProps, type StageCtx } from './types'

interface Base {
  scene: THREE.Scene
  pegMat: THREE.Material
  lit: StageCtx['lit']
  register: StageCtx['register']
  p: MutableRefObject<Stage3DProps>
  still: boolean
}

export function createCrowd({ scene, pegMat, lit, register, p, still }: Base) {
  // ── 예수님 — 바위에 앉은 나무 인형. 북쪽(무리와 바다)을 보신다. 오른팔만 따로 달아 말씀하실 때 드신다
  const jg = new THREE.Group()
  jg.add(lit(new THREE.Mesh(pegJesusGeo(), pegMat)))
  const jesusArm = lit(new THREE.Mesh(pegJesusArm(), pegMat))
  jesusArm.position.copy(PEG_JESUS_SHOULDER)
  jg.add(jesusArm)
  jg.position.copy(at(JESUS_AT.x, JESUS_AT.z - 0.3, -0.12))
  jg.rotation.y = Math.PI
  scene.add(jg)
  register('jesus', jg, PEG_JESUS_H)

  // ── 무리 — 비탈에 부채꼴로 앉은 나무 인형. 몸이 예수님 쪽을 향한다
  const seats = new Map<string, Seat>()
  const seatLooks = new Map<string, Look>()
  p.current.crowd.forEach((c, i) => {
    const { x, z } = seatOf(c)
    const y = groundH(x, z) - 0.02
    const k = lookOf(c, i)
    seatLooks.set(c.id, k)
    // 자세를 섞는다 — 아이는 무릎을 끌어안고, 어른은 네 가지 중 하나
    const kid = (k.scale ?? 1) < 0.8
    const pose = kid ? (i % 2 ? 4 : 0) : [0, 0, 1, 2, 3, 0, 1, 2][(i * 5 + 3) % 8]
    const m = lit(new THREE.Mesh(pegSeatedGeo(k, pose, i * 17 + 3), pegMat))
    const s = (k.scale ?? 1) * (0.95 + ((i * 37) % 13) / 100)
    m.scale.setScalar(s)
    const ry = Math.atan2(JESUS_AT.x - x, JESUS_AT.z - 0.3 - z) + (((i * 53) % 17) / 17 - 0.5) * 0.3
    m.position.set(x, y, z)
    m.rotation.order = 'YXZ'
    m.rotation.y = ry
    scene.add(m)
    register(c.id, m, PEG_SEATED_H * s)
    seats.set(c.id, { mesh: m, y, ry, ph: i * 1.7, base: c.expr, expr: c.expr, since: -99, tilt: 0 })
  })

  // ── 선 나무 인형 한 개(걷는 사람·제자·베드로가 함께 쓴다)
  const makeRig = (id: string, k: Look): Rig => {
    const g = new THREE.Group()
    const body = lit(new THREE.Mesh(pegStandingGeo(k, id), pegMat))
    g.add(body)
    const scale = k.scale ?? 1
    g.scale.setScalar(scale)
    scene.add(g)
    return { g, body, scale }
  }
  const anyLook = (i: number, woman: boolean) => lookOf({ id: `v${i}`, x: 0, y: 0, expr: 'calm', kind: woman ? 'woman1' : 'man1' }, 500 + i)

  /** armTo — 이야기가 정한 예수님 팔 각(축사). null 이면 말씀하실 때만 드신다 */
  const step = (dt: number, t: number, armTo: number | null) => {
    // 예수님 — 말씀하실 때 오른팔을 앞·위로 천천히 드신다
    const to = armTo ?? (p.current.jesusSpeaking ? -2.05 + (still ? 0 : Math.sin(t * 1.6) * 0.08) : 0)
    jesusArm.rotation.x += (to - jesusArm.rotation.x) * Math.min(1, dt * 3)

    // 무리 — 표정 대신 몸짓으로: 기쁨은 들썩, 놀람은 몸을 젖히고, 눈물은 고개를 숙인다
    const idle = still ? 0 : 1
    for (const [id, s] of seats) {
      const ex = p.current.exprs[id] ?? s.base
      if (ex !== s.expr) {
        s.expr = ex
        s.since = t
      }
      const since = t - s.since
      const hop = !still && ex === 'joy' && since < 2.6 ? Math.abs(Math.sin(since * 7)) * 0.07 * (1 - since / 2.6) : 0
      const hopAgo = s.hopAt !== undefined && !still ? t - s.hopAt : 99
      const hop2 = hopAgo >= 0 && hopAgo < 0.9 ? Math.abs(Math.sin(hopAgo * 7)) * 0.07 * (1 - hopAgo / 0.9) : 0
      const tiltTo = ex === 'tear' ? 0.32 : ex === 'wonder' ? -0.16 : ex === 'joy' ? -0.05 : 0
      s.tilt += (tiltTo - s.tilt) * Math.min(1, dt * 3)
      s.mesh.rotation.set(s.tilt + Math.sin(t * 0.7 + s.ph) * 0.02 * idle, s.ry + Math.sin(t * 0.31 + s.ph * 2) * 0.07 * idle, Math.sin(t * 0.5 + s.ph) * 0.025 * idle)
      s.mesh.position.y = s.y + hop + hop2
    }
  }

  return { jg, seats, seatLooks, makeRig, anyLook, step }
}
