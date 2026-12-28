// 3D 무대의 공용 타입과 작은 도구 — 무대 뼈대(Stage3D)와 이야기·인형 모듈이 함께 쓴다.
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { JESUS, SEAT_K, type Expr, type Look, type Person, type Said, type Walker } from '../../scene'
import type { Board, Chapter, Daylight, MeAct, MeGesture, StageProp } from '../../types'
import { JESUS_AT } from '../layout'

export type { Board, Daylight, MeAct, MeGesture } from '../../types'
export { SEAT_K } from '../../scene'

export const GESTURE_SEC: Record<MeAct, number> = { amen: 1.7, pray: 6, praise: 5.2, joy: 3.4, bow: 4.2 }

export interface Stage3DCmd {
  /** 내 인형이 몸짓을 한다(걷던 중이면 멈춘다) */
  gesture: (g: MeAct) => void
  /** 다른 성도의 인형이 몸짓을 한다 */
  peerGesture: (id: string, g: MeGesture) => void
  /** 끌지 않고 단추로 떡을 건넨다 — 가장 가까운 옆 사람에게 */
  passBread: () => void
  /** 책장 넘기기 — 정면으로 날아가 한 장을 떠서 넘긴다. swap 은 종이가 덮고 있을 때(다음 이야기로 바꿔 끼울 때), done 은 다 넘긴 뒤 */
  turnPage: (swap: () => void, done: () => void) => void
}

export interface Stage3DProps {
  crowd: Person[]
  walkers: Walker[]
  exprs: Record<string, Expr>
  bubbles: Record<string, Said>
  selected: string | null
  jesusSpeaking: boolean
  /** 지금 이야기의 id — 바뀌면 그 이야기의 무대 모듈(stage/stories.ts)을 세우고 내 인형이 자리를 다시 잡는다 */
  story: string
  /** 지금 절에서 보일 소품·연출(오병이어의 떡·바구니) */
  stageProps: readonly StageProp[]
  /** 머리 위 이름표 — 다가가면 보인다 */
  nameTags: { id: string; name: string }[]
  /** 책장을 넘기는 중 — 말풍선·이름표를 숨긴다 */
  turning: boolean
  daylight: Daylight
  /** 이야기 무대 — village 바닷가 마을 / wild 빈 들(집·길·밭 없음). 장을 넘길 때 종이가 덮은 사이에 바꿔 낀다 */
  board?: Board
  /** 내 인형(오늘 이 말씀을 듣는 나). null 이면 숨긴다 */
  me?: { robe: string } | null
  /** 들어설 때 잠깐 내 인형 머리 위에 띄울 내 이름 — 비면 늘 '나'. 내 화면에만 보인다(다른 성도에겐 안 간다) */
  meGreet?: string
  /** 같은 장면을 보는 다른 성도의 인형 — x·z 는 가려는 자리(바뀌면 이 화면에서 걸어간다) */
  peers?: { id: string; robe: string; x: number; z: number }[]
  /** 내 인형이 설(가려는) 자리 — 판에 처음 설 때(walked=false)와 땅을 눌러 걷기 시작할 때(true) */
  onMeAt?: (x: number, z: number, walked: boolean) => void
  /** 내 인형이 앉아 있다(땅을 눌러 걷기 시작하면 화면 쪽에서 false 로 돌린다) */
  meSeated?: boolean
  /** 카메라 연출 중 — 이 이야기의 장면표를 튼다. null 이면 손으로 둘러본다 */
  film: Pick<Chapter, 'opening' | 'shots' | 'act'> | null
  /** 낭독이 지금 어디인지(절과 그 안의 0~1). 시작 전이면 null — 매 프레임 읽는다 */
  clock?: () => { v: number; f: number } | null
  /** 이야기의 결정적 순간에 손을 내밀었다(떡 받기) */
  acted?: boolean
  /** 받은 떡을 옆 사람에게 — offer 떼어 건넬 수 있다(떡을 끌 수 있다) / done 건넸다 */
  passing?: 'offer' | 'done'
  /** 떡이 내 손을 떠나 옆 사람에게 갔다 */
  onGave?: () => void
  /** 제자가 떡을 들고 내 앞에 와 섰다 */
  onActReady?: () => void
  /** 오른쪽에 카드가 떠 있다 — 넓은 화면에서 그림을 왼쪽으로 비킨다 */
  aside?: boolean
  /** 첫 장면이 그려졌다 */
  onReady?: () => void
  /** 내 인형이 듣는 자리 — near 예수님께 가까운 정도 0~1, shore 바닷가에 가까운 정도 0~1(1초에 네 번쯤) */
  onListen?: (near: number, shore: number) => void
  /** 곁에서 누가 풀을 밟았다 — near 내게 가까운 정도 0~1 */
  onStep?: (near: number) => void
  /** 앉아 있는 내 인형이 제자에게 떡을 받았다(오병이어) */
  onMeBread?: () => void
  onPick: (id: string | null) => void
  onFail: () => void
  cmdRef: MutableRefObject<Stage3DCmd | null>
}

export interface Actor {
  id: string
  obj: THREE.Object3D
  /** 발에서 머리끝까지 */
  h: number
}

/** 언덕을 덮은 먼 무리(빈 들) — 한꺼번에 그리는 인형이라 한 사람씩 띄우려면 이걸 거친다 */
export interface FarCrowd {
  spots: { x: number; z: number; ry: number; s: number }[]
  /** i 번째 사람을 y 만큼 띄운다. 다 적은 뒤 commit */
  lift: (i: number, y: number) => void
  commit: () => void
}

export interface Seat {
  mesh: THREE.Mesh
  y: number
  ry: number
  ph: number
  base: Expr
  expr: Expr
  since: number
  tilt: number
  /** 이 시각에 한 번 통 뛴다(오병이어 — 떡을 받자마자) */
  hopAt?: number
}

/** 선 나무 인형 — 관절 없이 통째로 통통 뛰며 걷는다(body 를 기울여 뒤뚱인다) */
export interface Rig {
  g: THREE.Group
  body: THREE.Mesh
  scale: number
}

export interface Pt {
  x: number
  z: number
}
/** (ox,oz) 둘레 r 안에 들어온 점을 밖으로 밀어낸다 — 살짝 옆으로도 밀어 돌아가게 한다 */
export const pushOut = (p: Pt, ox: number, oz: number, r: number) => {
  const dx = p.x - ox
  const dz = p.z - oz
  const d = Math.hypot(dx, dz)
  if (d >= r) return
  const nx = d > 1e-4 ? dx / d : 0
  const nz = d > 1e-4 ? dz / d : 1
  const pen = r - d
  p.x += nx * pen - nz * pen * 0.6
  p.z += nz * pen + nx * pen * 0.6
}

/**
 * 이야기 하나의 3D 연출 — stage/stories.ts 에 이야기 id 로 꽂는다. 그 이야기에 처음 들어설 때 짓는다.
 * step 은 다른 이야기로 넘어간 뒤에도 계속 불린다 — 자기 소품 이름이 stageProps 에 없으면 스스로 거두고 조용히 있어야 한다.
 */
export interface StoryStage {
  step: (dt: number, t: number) => void
  /** 바람 세기 0~1 — 바다 물결에 쓴다 */
  storm?: () => number
  /** 이 이야기에서 내 인형이 처음 서는 자리(없으면 무리 가장자리 내 자리 — scene.ts MY_SEAT) */
  meStart?: [number, number]
  /** 연출 중에 손으로 집는 것(떡) — grab 이 true 면 손을 뗄 때까지 drag·drop 이 이어진다 */
  grab?: (r: THREE.Ray) => boolean
  drag?: (r: THREE.Ray) => void
  drop?: () => void
  /** 끌지 않고 건넨다 */
  pass?: () => void
  /** 예수님 오른팔을 이 각으로 드신다(null 이면 말씀하실 때만 드신다) */
  jesusArm?: () => number | null
}

/** 무대 판 하나 — stage/boards.ts 에 판 이름으로 꽂는다. 그 판을 처음 쓸 때 짓는다 */
export interface BoardStage {
  /** 땅에 씌우는 그림 */
  ground: THREE.Texture
  nature: { group: THREE.Group; update: (t: number) => void }
  /** 이 판에만 있는 것 — 다른 판에서는 숨긴다 */
  only: THREE.Object3D[]
  /** 무리 곁에 있는 것(먼 무리·타고 온 배) — 무리를 보내신 뒤(S.alone)에는 숨긴다 */
  withCrowd: THREE.Object3D[]
  /** 내 인형이 돌아가야 하는 것(집·우리·먼 무리)에서 밀어낸다 */
  avoid: (p: Pt) => void
}

/**
 * 무대 한 판이 사는 동안 모듈들이 함께 보는 것.
 * 위쪽은 처음 지을 때 정해지는 것, 아래쪽(바뀌는 상태)은 매 프레임 읽어야 하므로 꺼내 담아 두지 말고 S.xxx 로 읽는다.
 */
export interface StageCtx {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  /** 움직임 줄이기 */
  still: boolean
  /** 손가락 기기·좁은 화면 — 가볍게 */
  lite: boolean
  /** 항상 최신 props */
  p: MutableRefObject<Stage3DProps>
  mats: { peg: THREE.Material; flat: THREE.Material; fig: THREE.Material }
  /** 그림자를 드리우고 받게 한다 */
  lit: <T extends THREE.Object3D>(o: T) => T
  actors: Map<string, Actor>
  /** 말풍선·이름표가 붙는 머리 위 자리 */
  /** 받은 벡터에 적어 돌려준다(매 프레임 불리므로 새로 만들지 않는다) */
  anchors: Map<string, (out: THREE.Vector3) => THREE.Vector3>
  pickables: THREE.Object3D[]
  register: (id: string, obj: THREE.Object3D, h: number) => void
  seats: Map<string, Seat>
  seatLooks: Map<string, Look>
  makeRig: (id: string, k: Look) => Rig
  anyLook: (i: number, woman: boolean) => Look
  /** 바위에 앉으신 예수님 */
  jg: THREE.Group
  /** 예수님 자리 */
  jxs: number
  jzs: number

  // ── 바뀌는 상태
  /** 내 인형 — 인형 모듈(dolls)이 매 프레임 적고, 이야기 연출이 읽는다. hopAt 은 연출이 적는다(그 시각에 한 번 통 뛴다) */
  me: { shown: boolean; seated: boolean; x: number; z: number; heading: number; hopAt?: number }
  board: Board
  /** 지금 판에서 내 인형이 돌아가야 하는 것에서 밀어낸다 */
  avoid: (p: Pt) => void
  /** 먼 무리(빈 들 판을 지은 뒤에만 있다) */
  far: FarCrowd | null
  /** 지금 이야기의 연출(없는 이야기는 null) */
  story: StoryStage | null
  /** 무리를 보내신 뒤 — 앉은 무리·먼 무리가 없다(이야기 모듈이 켠다) */
  alone: boolean
  /** 인형들이 바라보는 곳 — 보통은 산 위 예수님, 바다 이야기에선 배·물 위의 예수님 */
  faceX: number
  faceZ: number
  /** 지금 프레임의 시각(s) */
  clock: number
  boats: { m: THREE.Object3D }[]
  birds: { m: THREE.Object3D }[]
  /** 책장을 넘기는 중인가 */
  turning: () => boolean
  flyTo: (target: THREE.Vector3, dist?: number, dur?: number) => void
}

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** 무리 부채꼴 자리(scene.ts) → 3D 비탈 자리. 예수님을 가운데 둔 부채꼴을 그대로 옮기되 사람 크기에 맞춰 모은다 */
export const seatOf = (c: Person) => {
  // 제자 넷은 옆으로 더 벌려 앉힌다 — 뒤에서 볼 때 예수님 몸에 가려 이름표가 예수님 이름처럼 보이지 않게
  const wide = c.name ? 1.9 : 1
  return {
    x: JESUS_AT.x + (c.x - JESUS.x) * SEAT_K * wide,
    z: JESUS_AT.z - ((JESUS.y - c.y) / 0.6) * SEAT_K - 0.5,
  }
}

export const lerpAngle = (a: number, b: number, k: number) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return a + d * k
}

/** 가운데가 진하고 바깥이 투명한 둥근 그림자 */
export function radialTex(color: string, hold = 0) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')!
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64)
  gr.addColorStop(0, color)
  // hold — 이만큼(반지름 비율)은 진한 채로 두었다가 바깥에서만 옅어진다(돌 밑 접지 그늘)
  if (hold > 0) gr.addColorStop(hold, color)
  gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(cv)
}
