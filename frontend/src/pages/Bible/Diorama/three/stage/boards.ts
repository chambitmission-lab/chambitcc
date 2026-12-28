// 무대 판 — 이야기가 펼쳐지는 장소. 판마다 땅 그림·나무·그 판에만 있는 것·내 인형이 돌아갈 것을 한데 묶는다.
// 처음 쓸 때 짓는다(마을 판만 보는 사람은 빈 들을 짓지 않는다). 성경 장소가 다르면 판을 재사용하지 말고 새로 더한다:
//   types.ts 의 Board 에 이름 → 여기 BOARDS 에 짓는 함수 → (땅 쓰임이 다르면) layout.ts BOARD_LAND.
import * as THREE from 'three'
import { rng } from '../build'
import { HALF_X, HOUSES, JESUS_AT, PEN, WILD_CROWD_R, Z_S, groundH, inland, shoreZ, type Board } from '../layout'
import { buildNature } from '../nature'
import { paintGround } from '../terrain'
import { buildSailBoat, buildVillage } from '../village'
import { SEAT_K, pushOut, type BoardStage, type StageCtx } from './types'

/** 갈릴리 바닷가 마을 — 집·길·밭·광장·양 우리. 마을 사람·나귀(ambient)는 무대 뼈대가 only 에 더한다 */
function buildVillageBoard(S: StageCtx): BoardStage {
  const { scene, lit, lite } = S
  const ground = paintGround('village')
  const nature = buildNature(lite, 'village')
  scene.add(nature.group)
  const houses = lit(new THREE.Mesh(buildVillage(), S.mats.flat))
  scene.add(houses)
  return {
    ground,
    nature,
    only: [nature.group, houses],
    withCrowd: [],
    // 집(마당 없는 몸통 네모)과 양 우리는 돌아간다
    avoid: p => {
      for (const h of HOUSES) {
        const hx = h.w / 2 + 0.35
        const hz = h.d / 2 + 0.35
        const dx = p.x - h.x
        const dz = p.z - h.z
        if (Math.abs(dx) > hx + hz || Math.abs(dz) > hx + hz) continue
        const c = Math.cos(h.ry)
        const s = Math.sin(h.ry)
        // 집 기준 좌표로 돌려 네모 안이면 가까운 벽 쪽으로 밀어낸다
        let lx = dx * c - dz * s
        let lz = dx * s + dz * c
        if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue
        if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = (lx < 0 ? -1 : 1) * hx
        else lz = (lz < 0 ? -1 : 1) * hz
        p.x = h.x + lx * c + lz * s
        p.z = h.z - lx * s + lz * c
      }
      pushOut(p, PEN.x, PEN.z, PEN.r + 0.4)
    },
  }
}

/** 빈 들(마 14:13) — 집·길·밭 없이 땅 그림·나무를 다시 칠하고, 기슭에 댄 배 한 척("배를 타고 떠나사"),
 *  언덕을 넓게 덮은 먼 무리("여자와 어린이 외에 오천 명") — 앞쪽 무리는 그대로 두고 그 바깥에 작은 나무 인형을 한꺼번에(인스턴스) */
function buildWildBoard(S: StageCtx): BoardStage {
  const { scene, seats, lit, lite } = S
  const flatMat = S.mats.flat
  /** 먼 무리가 앉은 자리 — 내 인형이 비켜 걷는다 */
  const farSpots: { x: number; z: number }[] = []
  const ground = paintGround('wild')
  const nature = buildNature(lite, 'wild')
  scene.add(nature.group)
  const g = new THREE.Group()
  const bx = -1.5
  const beached = lit(new THREE.Mesh(buildSailBoat(81), flatMat))
  beached.position.set(bx, 0.05, shoreZ(bx) + 0.4)
  beached.rotation.set(0, -Math.PI / 2 + 0.25, 0.08)
  g.add(beached)
  // 먼 무리 — 원호 줄로 예수님을 향해 앉는다. 무리 지어 앉도록 군데군데 비운다
  const CCx = JESUS_AT.x
  const CCz = JESUS_AT.z - (26 / 0.6) * SEAT_K - 0.5
  const near = [...seats.values()].map(st => st.mesh.position)
  const r0 = Math.max(...near.map(q => Math.hypot(q.x - CCx, q.z - CCz))) + 1.1
  const fr = rng(5000)
  const spots: { x: number; z: number; ry: number; s: number }[] = []
  for (let R = r0; R < WILD_CROWD_R - 1; R += 0.95) {
    const step = 0.78 / R
    for (let a = -2.0; a <= 2.0; a += step) {
      // 무리 덩어리 사이 빈 풀밭 — 각도·반지름에 따라 물결처럼 비운다
      //  (막 6:40 "백 명씩, 오십 명씩 떼를 지어" 앉은 모습처럼 덩어리로)
      if (Math.sin(a * 4.2 + 0.6) * Math.sin(R * 0.62 + a * 1.3) > 0.3 || fr() < 0.1) continue
      const x = CCx + R * Math.sin(a) + (fr() - 0.5) * 0.25
      const z = CCz - R * Math.cos(a) + (fr() - 0.5) * 0.25
      if (inland(x, z) < 5 || Math.abs(x) > HALF_X - 2 || z > Z_S - 2) continue
      if (Math.hypot(x - JESUS_AT.x, z - JESUS_AT.z) < 3) continue
      spots.push({ x, z, ry: Math.atan2(JESUS_AT.x - x, JESUS_AT.z - z), s: fr() < 0.15 ? 0.72 : 0.92 + fr() * 0.12 })
    }
  }
  const n = lite ? Math.min(spots.length, 700) : spots.length
  for (let i = 0; i < n; i++) farSpots.push({ x: spots[i].x, z: spots[i].z })
  const bodyProf = [[0, 0], [0.24, 0], [0.25, 0.05], [0.21, 0.26], [0.17, 0.4], [0.13, 0.49], [0, 0.53]].map(([r, y]) => new THREE.Vector2(r, y))
  const bodyGeo = new THREE.LatheGeometry(bodyProf, 12)
  const headGeo = new THREE.SphereGeometry(0.14, 12, 9).translate(0, 0.66, 0)
  const capGeo = new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.6).rotateX(-0.6).translate(0, 0.665, 0)
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide })
  const parts = [new THREE.InstancedMesh(bodyGeo, mat, n), new THREE.InstancedMesh(headGeo, mat, n), new THREE.InstancedMesh(capGeo, mat, n)]
  const ROBE = ['#b9856a', '#8f6f8f', '#6f8aa3', '#a9925a', '#7d9370', '#c4a27a', '#9c5f52', '#d8c7a4', '#5f7d7a', '#a7745a', '#7a6a8c']
  const WOOD = ['#ecd0a8', '#e3c398', '#d8b386', '#cfa577']
  const CAP = ['#2c1d13', '#3a2617', '#efe4cf', '#d9c7a6', '#c9b6d0', '#b8cbd6', '#e6e0d4', '#4a2f1c']
  const col = new THREE.Color()
  const d = new THREE.Object3D()
  for (let i = 0; i < n; i++) {
    const sp = spots[i]
    d.position.set(sp.x, groundH(sp.x, sp.z) - 0.02, sp.z)
    d.rotation.set(0, sp.ry, 0)
    d.scale.setScalar(sp.s)
    d.updateMatrix()
    const pal = [ROBE, WOOD, CAP]
    parts.forEach((m, k) => {
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, col.set(pal[k][Math.floor(fr() * pal[k].length)]))
    })
  }
  // 한 사람씩 띄우기 — 떡이 번져 갈 때 물결처럼 들썩인다(stage/feeding.ts)
  S.far = {
    spots: spots.slice(0, n),
    lift: (i, y) => {
      const sp = spots[i]
      d.position.set(sp.x, groundH(sp.x, sp.z) - 0.02 + y, sp.z)
      d.rotation.set(0, sp.ry, 0)
      d.scale.setScalar(sp.s)
      d.updateMatrix()
      for (const m of parts) m.setMatrixAt(i, d.matrix)
    },
    commit: () => {
      for (const m of parts) m.instanceMatrix.needsUpdate = true
    },
  }
  for (const m of parts) {
    m.castShadow = true
    m.receiveShadow = true
    m.frustumCulled = false
    g.add(m)
  }
  scene.add(g)
  return {
    ground,
    nature,
    only: [nature.group, g],
    withCrowd: [g],
    avoid: p => {
      if (!S.alone) for (const q of farSpots) pushOut(p, q.x, q.z, 0.4)
    },
  }
}

export const BOARDS: Record<Board, (S: StageCtx) => BoardStage> = {
  village: buildVillageBoard,
  wild: buildWildBoard,
}
