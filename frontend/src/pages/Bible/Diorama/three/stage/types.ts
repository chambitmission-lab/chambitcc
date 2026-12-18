// 3D 무대의 공용 타입과 작은 도구 — 무대 뼈대(Stage3D)와 이야기·인형 모듈이 함께 쓴다.
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { JESUS, type Expr, type Look, type Person, type Said, type Walker } from '../../scene'
import type { StageProp } from '../../chapters'
import { JESUS_AT, type Board } from '../layout'

export type Daylight = 'morning' | 'noon' | 'evening' | 'night'

/** 내 인형의 몸짓 — 아멘(끄덕임) · 기도(손 모으고 숙임) · 찬양(두 팔 들고 흔듦) · 기뻐하기(통통 뛰며 한 바퀴) */
export type MeGesture = 'amen' | 'pray' | 'praise' | 'joy'
export const GESTURE_SEC: Record<MeGesture, number> = { amen: 1.7, pray: 6, praise: 5.2, joy: 3.4 }

export interface Stage3DCmd {
  /** 내 인형이 몸짓을 한다(걷던 중이면 멈춘다) */
  gesture: (g: MeGesture) => void
  /** 다른 성도의 인형이 몸짓을 한다 */
  peerGesture: (id: string, g: MeGesture) => void
  zoom: (f: number) => void
  rotate: (rad: number) => void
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
  /** 지금 절에서 보일 소품(오병이어의 떡·바구니) */
  stageProps: StageProp[]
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

export interface Seat {
  mesh: THREE.Mesh
  y: number
  ry: number
  ph: number
  base: Expr
  expr: Expr
  since: number
  tilt: number
  /** 떡을 받은 시각(오병이어) — 받자마자 한 번 통 뛴다 */
  fed?: number
}

/** 선 나무 인형 — 관절 없이 통째로 통통 뛰며 걷는다(body 를 기울여 뒤뚱인다) */
export interface Rig {
  g: THREE.Group
  body: THREE.Mesh
  scale: number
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
  /** 빈 들의 먼 무리가 앉은 자리 — 내 인형이 비켜 걷는다 */
  farSpots: { x: number; z: number }[]

  // ── 바뀌는 상태
  board: Board
  /** 무리를 보내신 뒤 — 앉은 무리·먼 무리가 없다 */
  alone: boolean
  /** 인형들이 바라보는 곳 — 보통은 산 위 예수님, 바다 이야기에선 배·물 위의 예수님 */
  faceX: number
  faceZ: number
  /** 지금 프레임의 시각(s) */
  clock: number
  wildExtras: THREE.Group | null
  boats: { m: THREE.Object3D }[]
  birds: { m: THREE.Object3D }[]
  /** 책장을 넘기는 중인가 */
  turning: () => boolean
  flyTo: (target: THREE.Vector3, dist?: number, dur?: number) => void
}

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** 무리 부채꼴 자리(scene.ts) → 3D 비탈 자리. 예수님을 가운데 둔 부채꼴을 그대로 옮기되 사람 크기에 맞춰 모은다 */
export const SEAT_K = 0.0152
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
