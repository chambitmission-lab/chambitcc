// 카메라 연출 — 이야기 데이터의 장면표(Chapter.shots)를 낭독 시각에 맞춰 튼다.
//
// 장면이 바뀔 때는 잠깐 어두워졌다 밝아지거나(veil), 앞 장면에서 이어 날아간다(shot.move).
// 예수님은 늘 뒷모습으로만 — 가까운 장면은 예수님 앞쪽(북쪽)으로 넘어가지 못하게 여기서 막는다(FRONT_LIMIT).
// 보는 동안 끌면 고개를 조금 돌려 볼 수 있고, 놓으면 제자리로 돌아온다(자리는 옮기지 않으니 앞모습이 보이지 않는다).
import * as THREE from 'three'
import type { Shot, ShotAnchor } from '../../types'
import { groundH } from '../layout'
import type { StageCtx } from './types'

/** 예수님을 가운데 둔 방위 한계 — 0 이 등 뒤, 이보다 앞으로는 가지 않는다 */
const FRONT_LIMIT = 1.32
/** 이보다 멀면 막지 않는다(인형이 점으로 보이는 하늘 장면) */
const NEAR_JESUS = 45
const VEIL_MS = 260
/** 세로 화면에서도 좌우가 이만큼은 보이게 화각을 넓힌다 */
const MIN_HFOV = (25 * Math.PI) / 180
const MAX_VFOV = 62

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
const mix = (a: number, b: number | undefined, k: number) => (b === undefined ? a : a + (b - a) * k)

export interface Director {
  step: (dt: number, now: number) => void
  /** 처음부터 — 지금 카메라 자리에서 첫 장면으로 이어 날아간다 */
  reset: () => void
  look: (dx: number, dy: number) => void
  letGo: () => void
  /** 지금 바라보는 점 */
  target: THREE.Vector3
}

export function createDirector(S: StageCtx, getVeil: () => HTMLElement | null): Director {
  const { camera, still, p } = S
  let key = ''
  let shot: Shot | null = null
  let t0 = 0
  let pending: { key: string; shot: Shot; at: number } | null = null
  const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30, t0: 0, sec: 0 }
  const pos = new THREE.Vector3()
  const look = new THREE.Vector3()
  const target = new THREE.Vector3()
  // 움직이는 기준점(물 위를 걸으시는 예수님·배)은 부드럽게 따라간다
  const soft: Record<ShotAnchor, THREE.Vector3> = { jesus: new THREE.Vector3(), face: new THREE.Vector3(), me: new THREE.Vector3() }
  let snapAnchors = true
  let started = false
  let dragging = false
  let yaw = 0
  let pitch = 0

  const veil = (on: boolean) => {
    const el = getVeil()
    if (el) el.style.opacity = on ? '1' : '0'
  }

  const stepAnchors = (dt: number) => {
    const k = snapAnchors || still ? 1 : Math.min(1, dt * 3)
    const to = (v: THREE.Vector3, x: number, z: number) => {
      v.x += (x - v.x) * k
      v.z += (z - v.z) * k
      v.y = Math.max(0, groundH(v.x, v.z))
    }
    to(soft.jesus, S.jxs, S.jzs)
    to(soft.face, S.faceX, S.faceZ)
    to(soft.me, S.me.x, S.me.z)
    snapAnchors = false
  }

  /** 장면 하나의 자리·바라보는 곳 */
  const pose = (s: Shot, k: number) => {
    const a = soft[s.on]
    const b0 = s.on === 'me' ? Math.atan2(S.me.x - S.faceX, S.me.z - S.faceZ) : 0
    // 세로 화면은 옆으로 비켜 선 만큼 주인공이 화면 밖으로 밀린다 — 비낌을 줄여 가운데로 모은다
    const side = camera.aspect < 0.9 && Math.abs(s.b) < FRONT_LIMIT ? 0.55 : 1
    const b = b0 + mix(s.b, s.to?.b, k) * side
    const r = mix(s.r, s.to?.r, k)
    pos.set(a.x + r * Math.sin(b), 0, a.z + r * Math.cos(b))
    // 예수님 앞쪽으로 넘어갔으면 옆으로 물린다
    const jx = pos.x - S.faceX
    const jz = pos.z - S.faceZ
    const d = Math.hypot(jx, jz)
    const jb = Math.atan2(jx, jz)
    if (d < NEAR_JESUS && Math.abs(jb) > FRONT_LIMIT) {
      const c = Math.sign(jb) * FRONT_LIMIT
      pos.x = S.faceX + d * Math.sin(c)
      pos.z = S.faceZ + d * Math.cos(c)
    }
    pos.y = Math.max(a.y + mix(s.h, s.to?.h, k), Math.max(0, groundH(pos.x, pos.z)) + 0.55)
    const la = soft[s.lookOn ?? s.on]
    const l0 = s.look ?? [0, 0.8, 0]
    const l1 = s.to?.look ?? l0
    look.set(la.x + mix(l0[0], l1[0], k) * side, la.y + mix(l0[1], l1[1], k), la.z + mix(l0[2], l1[2], k))
  }

  const fovOf = (s: Shot) => {
    const v = ((s.fov ?? 36) * Math.PI) / 180
    const need = 2 * Math.atan(Math.tan(Math.max(MIN_HFOV, v * 0.72) / 2) / camera.aspect)
    return Math.min(MAX_VFOV, (Math.max(v, need) * 180) / Math.PI)
  }

  const begin = (s: Shot, k: string, now: number, sec: number) => {
    from.pos.copy(camera.position)
    from.look.copy(target)
    from.fov = camera.fov
    from.t0 = now
    from.sec = still ? 0 : sec
    if (!from.sec) snapAnchors = true
    shot = s
    key = k
    t0 = now
  }

  const choose = (now: number) => {
    const at = p.current.clock?.() ?? null
    const film = p.current.film
    if (!film) return
    let want: Shot | null = null
    let wantKey = key
    if (!at) {
      want = film.opening
      wantKey = `${p.current.story}:open`
    } else {
      const list = film.shots[at.v]
      if (film.act?.give && at.v === film.act.v && p.current.passing) {
        want = p.current.passing === 'done' ? film.act.give.after : film.act.give.shot
        wantKey = `${p.current.story}:${p.current.passing}`
      } else if (film.act?.shot && at.v === film.act.v && p.current.acted) {
        want = film.act.shot
        wantKey = `${p.current.story}:act`
      } else if (list) {
        let i = 0
        list.forEach((s, n) => {
          if ((s.at ?? 0) <= at.f) i = n
        })
        want = list[i]
        wantKey = `${p.current.story}:${at.v}:${i}`
      }
    }
    if (!want || wantKey === key || wantKey === pending?.key) return
    if (!started) {
      started = true
      begin(want, wantKey, now, 4.5)
    } else if (want.move && !pending) begin(want, wantKey, now, want.move)
    else if (still) begin(want, wantKey, now, 0)
    else {
      pending = { key: wantKey, shot: want, at: now + VEIL_MS }
      veil(true)
    }
  }

  return {
    target,
    reset: () => {
      key = ''
      shot = null
      pending = null
      started = false
      snapAnchors = true
      yaw = pitch = 0
      veil(false)
    },
    look: (dx, dy) => {
      dragging = true
      yaw = Math.max(-0.6, Math.min(0.6, yaw + dx * 0.0028))
      pitch = Math.max(-0.3, Math.min(0.3, pitch + dy * 0.0024))
    },
    letGo: () => {
      dragging = false
    },
    step: (dt, now) => {
      if (pending && now >= pending.at) {
        const q = pending
        pending = null
        begin(q.shot, q.key, now, 0)
        veil(false)
      }
      choose(now)
      if (!shot) return
      stepAnchors(dt)
      pose(shot, still ? 0 : ease(Math.min(1, (now - t0) / 1000 / (shot.sec ?? 11))))
      let fov = fovOf(shot)
      if (from.sec) {
        const k = Math.min(1, (now - from.t0) / 1000 / from.sec)
        const e = ease(k)
        pos.lerpVectors(from.pos, pos, e)
        look.lerpVectors(from.look, look, e)
        fov = from.fov + (fov - from.fov) * e
        // 비탈을 스치지 않게
        pos.y = Math.max(pos.y, Math.max(0, groundH(pos.x, pos.z)) + 0.55)
        if (k >= 1) from.sec = 0
      }
      if (!dragging) {
        const k = still ? 1 : Math.min(1, dt * 1.6)
        yaw -= yaw * k
        pitch -= pitch * k
      }
      camera.position.copy(pos)
      target.copy(look)
      camera.lookAt(look)
      if (yaw) camera.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, yaw)
      if (pitch) camera.rotateX(pitch)
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
    },
  }
}
