// 살아 있는 성경 마을 — 3D 무대(시험판). 갈릴리 바닷가 마을을 통째로 작은 모형(미니어처)처럼 짓는다.
// 땅·집·나무·바다는 물론 사람·양·나귀·배까지 모두 three.js 입체다(그림 판을 세우지 않는다 — 빛·그림자·크기가 한 세계로 맞는다).
//  → 사람은 얼굴 없는 나무 인형(pegdoll.ts). 예수님은 북쪽(무리·바다)을 보고 앉으시고,
//    카메라는 남쪽 반원 안에서만 돌아 늘 뒷모습으로만 모신다(얼굴을 그리지 않는 원칙 그대로).
import { useEffect, useLayoutEffect, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { MapControls } from 'three/addons/controls/MapControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { JESUS, type Expr, type Look, type Person, type Said, type Walker } from '../scene'
import { rng } from './build'
import { basketGeo, birdGeo, donkeyGeo, donkeyLegGeo, loavesGeo, lookOf, sheepGeo } from './figures'
import type { StageProp } from '../chapters'
import { BLOCK_BOTTOM, FLOCK, HALF_X, HOUSES, JESUS_AT, WILD_CROWD_R, inland, setBoard, type Board, PEN, PLAZA, ROADS, SIZE_X, SIZE_Z, WATER_Y, Z_N, Z_S, at, groundH, shoreZ, type RoadName } from './layout'
import { buildNature } from './nature'
import { PEG_JESUS_H, PEG_JESUS_SHOULDER, PEG_ME_SHOULDER, PEG_SEATED_H, PEG_JESUS_LOOK, PEG_STAND_H, meLook, pegBreadGeo, pegJesusArm, pegJesusGeo, pegJesusStandGeo, pegMaterial, pegMeArmGeo, pegMeBodyGeo, pegRockGeo, pegSeatedGeo, pegStandingGeo } from './pegdoll'
import { buildSea, buildTerrain, paintGround, seaWave } from './terrain'
import { buildBoatHull, buildSailBoat, buildVillage } from './village'

export type Daylight = 'morning' | 'noon' | 'evening' | 'night'

/** 내 인형의 몸짓 — 아멘(끄덕임) · 기도(손 모으고 숙임) · 찬양(두 팔 들고 흔듦) · 기뻐하기(통통 뛰며 한 바퀴) */
export type MeGesture = 'amen' | 'pray' | 'praise' | 'joy'
const GESTURE_SEC: Record<MeGesture, number> = { amen: 1.7, pray: 6, praise: 5.2, joy: 3.4 }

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

interface Props {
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
  /** 같은 장면을 보는 다른 성도의 인형 — x·z 는 가려는 자리(바뀌면 이 화면에서 걸어간다) */
  peers?: { id: string; robe: string; x: number; z: number }[]
  /** 내 인형이 설(가려는) 자리 — 판에 처음 설 때(walked=false)와 땅을 눌러 걷기 시작할 때(true) */
  onMeAt?: (x: number, z: number, walked: boolean) => void
  onPick: (id: string | null) => void
  onFail: () => void
  cmdRef: MutableRefObject<Stage3DCmd | null>
}

const LIGHTS: Record<Daylight, { sun: [number, number, number]; sunColor: string; sunI: number; sky: string; ground: string; hemiI: number; top: string; bottom: string }> = {
  morning: { sun: [9, 4.6, 1], sunColor: '#ffd9a8', sunI: 2.5, sky: '#f6e9d8', ground: '#8a7a5a', hemiI: 1.05, top: '#e9e4dc', bottom: '#f3e8da' },
  noon: { sun: [-8, 9, 2.5], sunColor: '#fff6e6', sunI: 2.9, sky: '#e6f0f8', ground: '#8d7a58', hemiI: 1.25, top: '#d9dfe2', bottom: '#eeece6' },
  // 밤 사경 — 달빛. 인형 옷 색은 읽히되 바다와 하늘은 깊게
  night: { sun: [5, 8, -3], sunColor: '#b7caff', sunI: 1.7, sky: '#6f82bd', ground: '#2c3654', hemiI: 1.05, top: '#0f1630', bottom: '#27345e' },
  evening: { sun: [-10, 3.8, 3], sunColor: '#ffbe8c', sunI: 2.5, sky: '#f4e0d0', ground: '#7a6656', hemiI: 1.2, top: '#dccfc8', bottom: '#f0d9c6' },
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** 무리 부채꼴 자리(scene.ts) → 3D 비탈 자리. 예수님을 가운데 둔 부채꼴을 그대로 옮기되 사람 크기에 맞춰 모은다 */
const SEAT_K = 0.0152
const seatOf = (c: Person) => {
  // 제자 넷은 옆으로 더 벌려 앉힌다 — 뒤에서 볼 때 예수님 몸에 가려 이름표가 예수님 이름처럼 보이지 않게
  const wide = c.name ? 1.9 : 1
  return {
    x: JESUS_AT.x + (c.x - JESUS.x) * SEAT_K * wide,
    z: JESUS_AT.z - ((JESUS.y - c.y) / 0.6) * SEAT_K - 0.5,
  }
}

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

interface Actor {
  id: string
  obj: THREE.Object3D
  /** 발에서 머리끝까지 */
  h: number
}

interface Seat {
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
interface Rig {
  g: THREE.Group
  body: THREE.Mesh
  scale: number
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

const lerpAngle = (a: number, b: number, k: number) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return a + d * k
}

export default function Stage3D(props: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const p = useRef(props)
  useLayoutEffect(() => {
    p.current = props
  })
  const api = useRef<{ setLight: (d: Daylight) => void; focus: (id: string) => void } | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      p.current.onFail()
      return
    }
    const still = reducedMotion()
    // 손가락으로 쓰는 기기·좁은 화면은 가볍게(풀 수·그림자 판·음영 효과를 줄인다)
    const lite = window.matchMedia?.('(pointer: coarse)').matches || host.clientWidth < 820
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1.5 : 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1
    renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(renderer.domElement)
    renderer.domElement.className = 'dio3-canvas'

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 1600)

    // ── 빛
    const hemi = new THREE.HemisphereLight('#e4eef6', '#7d6a48', 1)
    const sun = new THREE.DirectionalLight('#fff4e2', 2.5)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(lite ? 2048 : 4096)
    const sc = sun.shadow.camera
    sc.left = -108
    sc.right = 108
    sc.top = 96
    sc.bottom = -96
    sc.near = 20
    sc.far = 420
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.09
    sun.shadow.radius = 2.5
    sun.target.position.set(0, 0, -3)
    scene.add(hemi, sun, sun.target)
    // 배경 — 위는 조금 차갑고 아래는 따뜻한 종이빛(모형을 올려 둔 탁자 느낌)
    const bgCv = document.createElement('canvas')
    bgCv.width = 4
    bgCv.height = 256
    const bgTex = new THREE.CanvasTexture(bgCv)
    bgTex.colorSpace = THREE.SRGBColorSpace
    scene.background = bgTex
    const setLight = (d: Daylight) => {
      const L = LIGHTS[d]
      sun.position.set(...L.sun).normalize().multiplyScalar(200).add(sun.target.position)
      sun.color.set(L.sunColor)
      sun.intensity = L.sunI
      hemi.color.set(L.sky)
      hemi.groundColor.set(L.ground)
      hemi.intensity = L.hemiI
      const g = bgCv.getContext('2d')!
      const gr = g.createLinearGradient(0, 0, 0, 256)
      gr.addColorStop(0, L.top)
      gr.addColorStop(1, L.bottom)
      g.fillStyle = gr
      g.fillRect(0, 0, 4, 256)
      bgTex.needsUpdate = true
    }
    setLight(p.current.daylight)

    // ── 땅 조각 + 바다 + 마을 + 자연
    setBoard('village')
    const groundTex: Partial<Record<Board, THREE.Texture>> = { village: paintGround() }
    const terrain = buildTerrain(groundTex.village!)
    const terrainTop = terrain.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>
    scene.add(terrain)
    /** 마을 판에만 있는 것(집·마을 사람·걷는 사람·나귀·우리 안 양) */
    const villageOnly: THREE.Object3D[] = []
    const sea = buildSea()
    scene.add(sea.group)
    const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
    const figMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    const pegMat = pegMaterial()
    const lit = <T extends THREE.Object3D>(o: T) => {
      o.castShadow = true
      o.receiveShadow = true
      return o
    }
    const villageMesh = lit(new THREE.Mesh(buildVillage(), flatMat))
    scene.add(villageMesh)
    villageOnly.push(villageMesh)
    const natures: Partial<Record<Board, ReturnType<typeof buildNature>>> = { village: buildNature(lite) }
    scene.add(natures.village!.group)
    // 조각 밑 그림자(탁자 위에 떠 있는 모형 느낌)
    const under = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE_X * 1.7, SIZE_Z * 1.9),
      new THREE.MeshBasicMaterial({ map: radialTex('rgba(60,50,40,.5)'), transparent: true, depthWrite: false }),
    )
    under.rotation.x = -Math.PI / 2
    under.position.set(0, BLOCK_BOTTOM - 0.4, (Z_N + Z_S) / 2)
    scene.add(under)

    const actors = new Map<string, Actor>()
    const anchors = new Map<string, () => THREE.Vector3>()
    const pickables: THREE.Object3D[] = []
    const register = (id: string, obj: THREE.Object3D, h: number) => {
      obj.userData.id = id
      actors.set(id, { id, obj, h })
      anchors.set(id, () => obj.position.clone().setY(obj.position.y + h))
      pickables.push(obj)
    }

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

    // ── 오병이어 소품 — 떡 다섯 개와 물고기 두 마리(예수님 곁), 남은 조각을 거둔 열두 바구니(예수님 양옆에 줄지어)
    //  이야기 흐름(절)에 맞춰 톡 솟아오른다. 처음엔 숨겨 둔다
    interface PropItem { m: THREE.Mesh; kind: StageProp; delay: number; k: number; on: number }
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

    // ── 걷는 사람
    const makeRig = (id: string, k: Look): Rig => {
      const g = new THREE.Group()
      const body = lit(new THREE.Mesh(pegStandingGeo(k, id), pegMat))
      g.add(body)
      const scale = k.scale ?? 1
      g.scale.setScalar(scale)
      scene.add(g)
      return { g, body, scale }
    }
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
    const anyLook = (i: number, woman: boolean) => lookOf({ id: `v${i}`, x: 0, y: 0, expr: 'calm', kind: woman ? 'woman1' : 'man1' }, 500 + i)
    stand('v-well', PLAZA.x + 1.7, PLAZA.z - 0.6, -1.9, anyLook(1, true))
    stand('v-well2', PLAZA.x - 1.9, PLAZA.z + 0.4, 1.4, anyLook(2, true))
    stand('v-stall1', PLAZA.x - 4.6, PLAZA.z + 1.6, 2.2, anyLook(3, false))
    stand('v-stall2', PLAZA.x + 4.4, PLAZA.z - 2.4, -0.9, anyLook(4, false))
    stand('v-buy', PLAZA.x - 2.6, PLAZA.z + 3.6, -2.4, anyLook(5, true))
    stand('shepherd', FLOCK.x - 5, FLOCK.z + 3, 1.2, anyLook(6, false))
    stand('shepherd', PEN.x + 7.4, PEN.z - 1, -1.7, anyLook(7, false))
    stand('v-net', -19, shoreZ(-19) + 4.2, 0.4, anyLook(8, false))
    stand('v-jetty', -8.4, shoreZ(-8) - 9, 3.0, anyLook(9, false)).position.y = 0.7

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
      const dx = st.mesh.position.x - CC.x
      const dz = st.mesh.position.z - CC.z
      return { id, st, R: Math.hypot(dx, dz), a: Math.atan2(dx, -dz) }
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
      // 통로 — 첫 줄 앞, 그리고 줄과 줄 사이
      const rowR = (k: number) => SEAT_K * (178 + 72 * k)
      const maxR = Math.max(...crowdSeats.map(c => c.R))
      const aisles: { R: number; E: number }[] = []
      for (let k = -1; rowR(k + 1) - 0.55 < maxR + 0.6; k++) {
        const R = k < 0 ? rowR(0) - 0.55 : rowR(k) + 0.55
        const near = crowdSeats.filter(c => Math.abs(c.R - R) < 1.2)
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
        anchors.set(id, () => {
          const o = rig.g.visible ? rig.g.position : seat.mesh.position
          return o.clone().setY(o.y + (rig.g.visible ? PEG_STAND_H * rig.scale : PEG_SEATED_H))
        })
      })
    }
    const _bm = new THREE.Matrix4()
    const _bq = new THREE.Quaternion()
    const _bs = new THREE.Vector3()
    const _bp = new THREE.Vector3()
    const _up = new THREE.Vector3(0, 1, 0)
    let breadDirty = true
    const giveBread = (i: number, t: number) => {
      if (breadOn[i] >= 0) return
      breadOn[i] = t
      crowdSeats[i].st.fed = t
    }
    const stepServe = (dt: number, t: number) => {
      if (!breadMesh) return
      const want = p.current.stageProps
      const serve = want.includes('serve')
      const gather = want.includes('gather')
      if (!serve && !want.includes('bread')) {
        for (let i = 0; i < breadOn.length; i++) if (breadOn[i] >= 0 || breadK[i] > 0) {
          breadOn[i] = -1
          breadK[i] = 0
          crowdSeats[i].st.fed = undefined
          breadDirty = true
        }
      }
      if (want.includes('bread')) {
        // 20절 — 아직 못 받은 사람도 앞줄부터 차례로 다 받는다
        crowdSeats.forEach((c, i) => {
          if (breadOn[i] < 0) breadOn[i] = t + (still ? 0 : Math.min(2.5, (c.R - 2) * 0.25) + Math.random() * 0.4)
        })
      }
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
        const target = serve && sv.ri < sv.route.length ? sv.route[sv.ri] : sv.spot
        const dx = target[0] - sv.x
        const dz = target[1] - sv.z
        const d = Math.hypot(dx, dz)
        const speed = serve ? 2.4 : 1.5
        let moving = false
        if (still) {
          sv.x = target[0]
          sv.z = target[1]
          if (serve) sv.ri = sv.route.length
        } else if (d > 0.05) {
          const stepLen = Math.min(d, speed * dt)
          sv.x += (dx / d) * stepLen
          sv.z += (dz / d) * stepLen
          sv.heading = lerpAngle(sv.heading, Math.atan2(dx, dz), Math.min(1, dt * 8))
          moving = true
        }
        if (serve && sv.ri < sv.route.length && d < 0.12) sv.ri++
        if (!moving) sv.heading = lerpAngle(sv.heading, Math.atan2(jxs - sv.x, jzs - sv.z), Math.min(1, dt * 4))
        sv.phase += moving ? speed * dt * 4.2 : 0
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
            if (breadOn[i] < 0 && Math.hypot(c.st.mesh.position.x - sv.x, c.st.mesh.position.z - sv.z) < 0.85) giveBread(i, t)
          })
        }
      }
      // 무릎 위 떡 — 받은 순간 톡 커졌다 제자리
      crowdSeats.forEach((c, i) => {
        const to = breadOn[i] >= 0 && t >= breadOn[i] ? 1 : 0
        if (to && c.st.fed === undefined) c.st.fed = breadOn[i]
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
    }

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

    // ── 빈 들 판 — 처음 쓸 때 짓는다(마을 판만 보는 사람은 짓지 않는다)
    //  땅 그림·나무를 다시 칠하고, 기슭에 댄 배 한 척(마 14:13 "배를 타고 떠나사"),
    //  언덕을 넓게 덮은 먼 무리("여자와 어린이 외에 오천 명") — 앞쪽 무리는 그대로 두고 그 바깥에 작은 나무 인형을 한꺼번에(인스턴스)
    let wildExtras: THREE.Group | null = null
    /** 먼 무리가 앉은 자리 — 내 인형이 비켜 걷는다 */
    const farSpots: { x: number; z: number }[] = []
    const buildWild = () => {
      setBoard('wild')
      groundTex.wild = paintGround()
      natures.wild = buildNature(lite)
      setBoard('village')
      scene.add(natures.wild.group)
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
      for (const m of parts) {
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false
        g.add(m)
      }
      scene.add(g)
      return g
    }
    let board: Board = 'village'
    const applyBoard = (b: Board) => {
      if (b === 'wild' && !wildExtras) wildExtras = buildWild()
      board = b
      const wild = b === 'wild'
      terrainTop.material.map = groundTex[b]!
      terrainTop.material.needsUpdate = true
      natures.village!.group.visible = !wild
      if (natures.wild) natures.wild.group.visible = wild
      if (wildExtras) wildExtras.visible = wild
      for (const o of villageOnly) o.visible = !wild
    }
    if ((p.current.board ?? 'village') !== 'village') applyBoard(p.current.board!)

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
      if (!alone) for (const st of seats.values()) push(st.mesh.position.x, st.mesh.position.z, 0.42)
      if (board === 'wild') {
        if (!alone) for (const q of farSpots) push(q.x, q.z, 0.4)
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
    let clock = 0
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
      markAt = clock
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
      if (!moving && !still) d.heading = lerpAngle(d.heading, Math.atan2(faceX - d.x, faceZ - d.z), Math.min(1, dt * 3))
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
    const NO_PEERS: NonNullable<Props['peers']> = []
    let peersSeen: Props['peers'] = NO_PEERS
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
      const stageKey = alone ? `${board}+sea` : board
      if (show !== meG.visible || (show && meBoard !== stageKey)) {
        meG.visible = show
        meBoard = show ? stageKey : null
        if (show) {
          // 판에 들어설 때마다 무리 가장자리에서 다시 시작 — 함께 온 성도와 겹치지 않게 조금씩 흩어 선다
          //  바다 이야기에선 기슭에 서서 지켜본다(본문엔 제자들만 배에 있다)
          const s0: [number, number] = alone ? [SEA_X + 7, SEA_SHORE + 5] : ME_START
          ;[me.x, me.z] = dollOut(s0[0] + (Math.random() - 0.5) * 5, s0[1] + (Math.random() - 0.5) * 4)
          me.go = false
          me.gest = null
          me.heading = Math.atan2(faceX - me.x, faceZ - me.z)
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
    anchors.set('jesus', () => {
      const o = jw.visible ? jw : jg
      return o.position.clone().setY(o.position.y + (jw.visible ? JW_H : PEG_JESUS_H))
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
    /** 무리를 보내신 뒤 — 앉은 무리·먼 무리가 없다 */
    let alone = false
    /** 인형들이 바라보는 곳 — 보통은 산 위 예수님, 바다 이야기에선 배·물 위의 예수님 */
    let faceX = jxs
    let faceZ = jzs
    const stepSea = (dt: number, t: number) => {
      const want = p.current.stageProps
      const on = want.includes('alone')
      if (on !== seaSt.on) {
        seaSt.on = on
        alone = on
        for (const st of seats.values()) st.mesh.visible = !on
        seaBoat.visible = on
        Object.assign(seaSt, { boatZ: BOAT_NEAR, walking: false, inBoat: false, viewed: false, pOut: false, sink: 0 })
        jw.visible = jwGlow.visible = rockOnly.visible = pw.g.visible = false
        jg.visible = true
        actors.set('jesus', { id: 'jesus', obj: jg, h: PEG_JESUS_H })
        faceX = jxs
        faceZ = jzs
      }
      if (wildExtras) wildExtras.visible = board === 'wild' && !on
      // 밤바다엔 제자들의 배 한 척뿐 — 낮에 떠다니던 돛배와 갈매기는 거둔다
      for (const b of boats) b.m.visible = !on
      for (const b of birds) b.m.visible = !on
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
      if (storm && !seaSt.viewed && !turn) {
        seaSt.viewed = true
        flyTo(new THREE.Vector3(SEA_X, 0, BOAT_FAR + 9), 60, 2600)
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
      faceX = walk ? seaSt.jx : SEA_X
      faceZ = walk ? seaSt.jz : seaSt.boatZ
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

    // 고른 사람 발밑 빛 고리
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.64, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.95, depthWrite: false }),
    )
    ring.visible = false
    scene.add(ring)

    // ── 카메라 조작 — 끌어서 옮기기, 두 손가락/오른쪽 끌기로 돌리기, 휠/집기로 확대
    const controls = new MapControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.09
    controls.screenSpacePanning = false
    controls.minDistance = 7
    controls.maxDistance = 420
    controls.minPolarAngle = 0.25
    controls.maxPolarAngle = 1.36
    // 예수님 앞쪽(북쪽)으로는 돌아가지 않는다 — 늘 뒷모습
    controls.minAzimuthAngle = -1.25
    controls.maxAzimuthAngle = 1.25
    controls.zoomToCursor = true
    const narrow = host.clientWidth < 700
    const home = new THREE.Vector3(4, 3, -4)
    const wide = narrow ? 400 : 235
    const mid = narrow ? 170 : 112
    controls.target.copy(home)
    camera.position.copy(home).add(new THREE.Vector3().setFromSphericalCoords(still ? mid : wide, 1.0, 0.32))
    controls.update()
    const clampTarget = () => {
      const t = controls.target
      const cx = Math.min(HALF_X, Math.max(-HALF_X, t.x))
      const cz = Math.min(Z_S, Math.max(Z_N, t.z))
      if (cx !== t.x || cz !== t.z) {
        const d = new THREE.Vector3(cx - t.x, 0, cz - t.z)
        t.add(d)
        camera.position.add(d)
      }
    }
    controls.addEventListener('change', clampTarget)

    // 날아가기
    let fly: { t0: number; dur: number; fromT: THREE.Vector3; toT: THREE.Vector3; fromC: THREE.Vector3; toC: THREE.Vector3 } | null = null
    const flyTo = (target: THREE.Vector3, dist?: number, dur = 800) => {
      const off = camera.position.clone().sub(controls.target)
      if (dist) off.setLength(Math.min(off.length(), dist))
      const toT = target.clone()
      fly = { t0: performance.now(), dur, fromT: controls.target.clone(), toT, fromC: camera.position.clone(), toC: toT.clone().add(off) }
      if (still) {
        controls.target.copy(fly.toT)
        camera.position.copy(fly.toC)
        fly = null
      }
    }
    // 처음엔 모형 전체를 보여 주고 마을 쪽으로 천천히 다가간다
    if (!still) flyTo(home, mid, 2600)
    const focus = (id: string) => {
      const a = anchors.get(id)
      if (!a) return
      const v = a()
      v.y -= 0.8
      // 아래쪽 카드·자막에 가리지 않게 — 고른 사람이 화면 가운데보다 조금 위에 오도록 카메라 쪽으로 당겨 본다
      const dist = id === 'jesus' ? 17 : 13
      const back = camera.position.clone().sub(controls.target).setY(0).normalize()
      v.addScaledVector(back, dist * 0.09)
      flyTo(v, dist)
    }
    const flyOff = (off: THREE.Vector3) => {
      fly = { t0: performance.now(), dur: 600, fromT: controls.target.clone(), toT: controls.target.clone(), fromC: camera.position.clone(), toC: controls.target.clone().add(off) }
    }
    p.current.cmdRef.current = {
      gesture: g => {
        if (!meG.visible) return
        me.go = false
        me.gest = g
        me.g0 = clock
      },
      peerGesture: (id, g) => {
        const d = peers.get(id)
        if (!d) return
        d.go = false
        d.gest = g
        d.g0 = clock
      },
      zoom: f => {
        const off = camera.position.clone().sub(controls.target)
        off.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, off.length() / f)))
        flyOff(off)
      },
      rotate: rad => {
        const off = camera.position.clone().sub(controls.target)
        const sph = new THREE.Spherical().setFromVector3(off)
        sph.theta = Math.min(controls.maxAzimuthAngle, Math.max(controls.minAzimuthAngle, sph.theta + rad))
        flyOff(off.setFromSpherical(sph))
      },
      turnPage: (swap, done) => startTurn(swap, done),
    }
    api.current = { setLight, focus }

    // ── 누르기(끌기와 구분)
    const ray = new THREE.Raycaster()
    let down: { x: number; y: number } | null = null
    const el = renderer.domElement
    const onDown = (e: PointerEvent) => {
      if (turn) return
      down = { x: e.clientX, y: e.clientY }
      fly = null
    }
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return
      down = null
      const r = el.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      const hit = ray.intersectObjects(pickables, true)[0]
      let o: THREE.Object3D | null = hit?.object ?? null
      while (o && !o.userData.id) o = o.parent
      let id: string | null = (o?.userData.id as string) ?? null
      if (id === 'me' && !meG.visible) id = null
      p.current.onPick(id)
      // 사람이 아닌 땅을 눌렀으면 내 인형이 그리로 걸어간다
      if (!id && meG.visible) {
        const g = groundHit(ray.ray)
        if (g) meWalkTo(g.x, g.z)
      }
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)

    // ── 그리기 — 넓은 화면에서는 틈새 음영(AO)을 얹어 집·나무가 땅에 붙어 보이게 한다
    let composer: EffectComposer | null = null
    if (!lite) {
      try {
        const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType })
        composer = new EffectComposer(renderer, rt)
        composer.addPass(new RenderPass(scene, camera))
        const ao = new GTAOPass(scene, camera, 1, 1)
        ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.2, thickness: 1.2, scale: 1.15, samples: 12 })
        ao.blendIntensity = 0.85
        composer.addPass(ao)
        composer.addPass(new OutputPass())
      } catch {
        composer = null
      }
    }

    // ── 책장 넘기기 — 정면에서 본 모형 판 한 장을 종이로 떠서, 오른쪽 아래 귀퉁이부터 둥글게 말아 왼쪽으로 넘긴다
    //  접히는 선이 화면을 비스듬히 가로질러 가고, 넘어간 종이는 뒷면(누런 종이)을 보이며 앞장 위에 포개진다.
    //  종이 밑에서는 벌써 다음 이야기가 그려지고 있다. 종이 한 장은 화면을 꼭 채우는 판(거리 PAGE_D)으로 그린다
    const PAGE_D = 20
    const PX = 72
    const PY = 44
    const pageScene = new THREE.Scene()
    const pageCam = new THREE.PerspectiveCamera(30, 1, 0.5, 80)
    pageCam.position.set(0, 0, PAGE_D)
    const pageGeo = new THREE.PlaneGeometry(1, 1, PX, PY)
    pageGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pageGeo.attributes.position.count * 3).fill(1), 3))
    const pageFrontMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.FrontSide, toneMapped: false })
    // 뒷면은 누런 종이
    const pageBackMat = new THREE.MeshBasicMaterial({ color: '#f1e8d4', vertexColors: true, side: THREE.BackSide, toneMapped: false })
    // 말린 종이가 드러난 다음 장에 드리우는 그늘 — 접힌 선을 따라 붙는 띠
    const shadeCv = document.createElement('canvas')
    shadeCv.width = 128
    shadeCv.height = 2
    {
      const g = shadeCv.getContext('2d')!
      const gr = g.createLinearGradient(0, 0, 128, 0)
      gr.addColorStop(0, 'rgba(25,16,6,0.5)')
      gr.addColorStop(0.35, 'rgba(25,16,6,0.22)')
      gr.addColorStop(1, 'rgba(25,16,6,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, 128, 2)
    }
    const shadeTex = new THREE.CanvasTexture(shadeCv)
    const shadeMat = new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, toneMapped: false })
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadeMat)
    shade.position.z = -0.02
    pageScene.add(shade, new THREE.Mesh(pageGeo, pageFrontMat), new THREE.Mesh(pageGeo, pageBackMat))
    const snapCv = document.createElement('canvas')
    let snapTex: THREE.CanvasTexture | null = null
    /** 방금 그린 화면을 종이에 옮긴다 — 같은 프레임 안이라 그림판을 따로 보존하지 않아도 읽힌다 */
    const snapshot = () => {
      const c = renderer.domElement
      const k = Math.min(1, 2048 / c.width)
      snapCv.width = Math.max(1, Math.round(c.width * k))
      snapCv.height = Math.max(1, Math.round(c.height * k))
      snapCv.getContext('2d')?.drawImage(c, 0, 0, snapCv.width, snapCv.height)
      snapTex?.dispose()
      snapTex = new THREE.CanvasTexture(snapCv)
      snapTex.colorSpace = THREE.SRGBColorSpace
      pageFrontMat.map = snapTex
      pageFrontMat.needsUpdate = true
    }
    /** t 0 = 화면을 덮은 평평한 종이, 1 = 왼쪽 위로 다 넘어감 */
    const layPage = (t: number) => {
      const H = 2 * PAGE_D * Math.tan((15 * Math.PI) / 180)
      const W = H * pageCam.aspect
      const pos = pageGeo.attributes.position as THREE.BufferAttribute
      const col = pageGeo.attributes.color as THREE.BufferAttribute
      // 접히는 선에 수직인 방향 — 오른쪽 아래 귀퉁이를 향한다(그쪽이 먼저 들린다)
      const dx = 1
      const dy = -0.42 * (H / W) * 1.6
      const dl = Math.hypot(dx, dy)
      const ux = dx / dl
      const uy = dy / dl
      // 종이가 감기는 둥근 심의 반지름
      const R = Math.min(W, H) * 0.09
      const sOf = (x: number, y: number) => x * ux + y * uy
      const sMax = Math.max(sOf(W / 2, -H / 2), sOf(W / 2, H / 2))
      const sMin = Math.min(sOf(-W / 2, H / 2), sOf(-W / 2, -H / 2))
      // 접히는 선 자리 — 귀퉁이 바깥에서 출발해 왼쪽 위 귀퉁이 너머까지
      const c = sMax + R * 0.2 - t * (sMax - sMin + R * 2.4)
      for (let j = 0; j <= PY; j++) {
        const y = H / 2 - (j / PY) * H
        for (let i = 0; i <= PX; i++) {
          const x = -W / 2 + (i / PX) * W
          const s = sOf(x, y) - c
          let s2 = s
          let z = 0
          let light = 1
          if (s > 0) {
            if (s < Math.PI * R) {
              // 둥근 심을 따라 감긴다
              const th = s / R
              s2 = R * Math.sin(th)
              z = R * (1 - Math.cos(th))
              light = th < Math.PI / 2 ? 1 - 0.38 * Math.sin(th) : 0.78 + 0.2 * Math.sin(th - Math.PI / 2)
            } else {
              // 다 넘어간 쪽 — 뒤집혀 앞장 위에 포개진다
              s2 = -(s - Math.PI * R)
              z = 2 * R
              light = 0.97
            }
          }
          const idx = j * (PX + 1) + i
          pos.setXYZ(idx, x + ux * (s2 - s), y + uy * (s2 - s), z)
          col.setXYZ(idx, light, light, light)
        }
      }
      pos.needsUpdate = true
      col.needsUpdate = true
      pageGeo.computeBoundingSphere()
      // 그늘 띠 — 접힌 선에서 드러난 쪽으로 옅어진다
      const band = R * 3.2
      const len = Math.hypot(W, H) * 1.2
      shade.scale.set(band, len, 1)
      shade.rotation.z = Math.atan2(uy, ux)
      shade.position.x = ux * (c + band / 2)
      shade.position.y = uy * (c + band / 2)
      shadeMat.opacity = t > 0 && t < 1 ? 1 : 0
    }
    const TURN_FLY = 1500
    const TURN_CURL = 2300
    let turn: { phase: 'fly' | 'snap' | 'curl'; t0: number; swap: () => void; done: () => void } | null = null
    const startTurn = (swap: () => void, done: () => void) => {
      if (turn) return
      if (still) {
        swap()
        done()
        return
      }
      controls.enabled = false
      // 정면 — 판 가운데를 남쪽에서 비스듬히 내려다보며 판 전체가 화면에 들어오게
      const tan = Math.tan((15 * Math.PI) / 180)
      const polar = 0.66
      const dist = Math.max((SIZE_X * 0.56) / (tan * camera.aspect), (SIZE_Z * Math.cos(polar) * 0.62) / tan)
      const toT = new THREE.Vector3(0, -2, (Z_N + Z_S) / 2 + 4)
      fly = {
        t0: performance.now(), dur: TURN_FLY,
        fromT: controls.target.clone(), toT,
        fromC: camera.position.clone(), toC: toT.clone().add(new THREE.Vector3().setFromSphericalCoords(dist, polar, 0)),
      }
      turn = { phase: 'fly', t0: 0, swap, done }
    }
    const stepTurn = (now: number) => {
      if (!turn) return
      if (turn.phase === 'fly') {
        // 날아가기가 끝난 다음 프레임에 뜬다(마지막 자리에서 한 번 그려진 뒤)
        if (!fly) turn.phase = 'snap'
        return
      }
      if (turn.phase === 'snap') {
        snapshot()
        turn.phase = 'curl'
        turn.t0 = now
        turn.swap()
      }
      const k = Math.min(1, (now - turn.t0) / TURN_CURL)
      layPage(k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(pageScene, pageCam)
      renderer.autoClear = true
      if (k >= 1) {
        const { done } = turn
        turn = null
        controls.enabled = true
        done()
        // 다시 마을로 내려간다
        fly = {
          t0: now, dur: 2400,
          fromT: controls.target.clone(), toT: home.clone(),
          fromC: camera.position.clone(), toC: home.clone().add(new THREE.Vector3().setFromSphericalCoords(mid, 1.0, 0.32)),
        }
      }
    }

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      composer?.setPixelRatio(renderer.getPixelRatio())
      composer?.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      pageCam.aspect = w / h
      pageCam.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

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

    // ── 말풍선·이름표 자리 잡기(HTML 을 3D 위치에 붙인다)
    const v = new THREE.Vector3()
    const camRight = new THREE.Vector3()
    const placeOverlay = () => {
      const ov = overlayRef.current
      if (!ov) return
      const w = host.clientWidth
      const h = host.clientHeight
      ov.dataset.near = camera.position.distanceTo(controls.target) < 34 ? '1' : '0'
      ov.querySelectorAll<HTMLElement>('[data-anchor]').forEach(node => {
        const get = anchors.get(node.dataset.anchor ?? '')
        if (!get) return
        v.copy(get())
        v.project(camera)
        // 지금 판에 없는 사람(빈 들의 마을 사람)의 말풍선은 숨긴다
        const act = actors.get(node.dataset.anchor ?? '')
        const gone = !!act && !act.obj.visible
        const hidden = gone || v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2
        node.style.visibility = hidden ? 'hidden' : ''
        node.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`
      })
    }

    let raf = 0
    let last = performance.now()
    const t0 = last
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const t = (now - t0) / 1000
      if (fly) {
        const k = Math.min(1, (now - fly.t0) / fly.dur)
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
        controls.target.lerpVectors(fly.fromT, fly.toT, e)
        camera.position.lerpVectors(fly.fromC, fly.toC, e)
        if (k >= 1) fly = null
      }
      controls.update()
      const wantBoard = p.current.board ?? 'village'
      if (wantBoard !== board) applyBoard(wantBoard)

      // 예수님 — 말씀하실 때 오른손을 드신다
      const speaking = p.current.jesusSpeaking
      {
        // 말씀하실 때 오른팔을 앞·위로 천천히 드신다
        // 축사하실 때(14:19 "하늘을 우러러 축사하시고")는 손을 하늘 높이
        const bless = p.current.stageProps.includes('bless')
        const to = bless ? -2.85 : speaking ? -2.05 + (still ? 0 : Math.sin(t * 1.6) * 0.08) : 0
        jesusArm.rotation.x += (to - jesusArm.rotation.x) * Math.min(1, dt * 3)
      }

      // 무리 — 표정 대신 몸짓으로: 기쁨은 들썩, 놀람은 몸을 젖히고, 눈물은 고개를 숙인다
      camRight.setFromMatrixColumn(camera.matrixWorld, 0)
      for (const [id, s] of seats) {
        const ex = p.current.exprs[id] ?? s.base
        if (ex !== s.expr) {
          s.expr = ex
          s.since = t
        }
        const since = t - s.since
        const hop = !still && ex === 'joy' && since < 2.6 ? Math.abs(Math.sin(since * 7)) * 0.07 * (1 - since / 2.6) : 0
        const idle = still ? 0 : 1
        const fedAgo = s.fed !== undefined && !still ? t - s.fed : 99
        const fedHop = fedAgo >= 0 && fedAgo < 0.9 ? Math.abs(Math.sin(fedAgo * 7)) * 0.07 * (1 - fedAgo / 0.9) : 0
        const to = ex === 'tear' ? 0.32 : ex === 'wonder' ? -0.16 : ex === 'joy' ? -0.05 : 0
        s.tilt += (to - s.tilt) * Math.min(1, dt * 3)
        s.mesh.rotation.set(s.tilt + Math.sin(t * 0.7 + s.ph) * 0.02 * idle, s.ry + Math.sin(t * 0.31 + s.ph * 2) * 0.07 * idle, Math.sin(t * 0.5 + s.ph) * 0.025 * idle)
        s.mesh.position.y = s.y + hop + fedHop
      }

      // 소품 — 차례로 톡 솟아오른다(조금 넘쳤다 제자리로)
      const want = p.current.stageProps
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

      stepServe(dt, t)
      clock = t
      stepSea(dt, t)
      stepMe(dt, t)

      if (!still) {
        sea.update(t, seaSt.storm)
        natures[board]?.update(t)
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

      const sel = p.current.selected
      const selA = sel ? actors.get(sel) : null
      if (selA) {
        const o = selA.obj.position
        ring.position.set(o.x, groundH(o.x, o.z) + 0.06, o.z)
        ring.scale.setScalar(1 + Math.sin(t * 3) * 0.06)
        ring.visible = true
      } else ring.visible = false
      if (composer) composer.render()
      else renderer.render(scene, camera)
      stepTurn(now)
      placeOverlay()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const onVis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    document.addEventListener('visibilitychange', onVis)

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
      ro.disconnect()
      controls.dispose()
      scene.traverse(o => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        mats.forEach(mt => {
          ;(mt as THREE.MeshLambertMaterial).map?.dispose()
          mt.dispose()
        })
      })
      bgTex.dispose()
      Object.values(groundTex).forEach(t => t?.dispose())
      pageGeo.dispose()
      pageFrontMat.dispose()
      pageBackMat.dispose()
      shadeMat.dispose()
      shadeTex.dispose()
      snapTex?.dispose()
      composer?.dispose()
      renderer.dispose()
      el.remove()
      api.current = null
      p.current.cmdRef.current = null
    }
  }, [])

  useEffect(() => {
    api.current?.setLight(props.daylight)
  }, [props.daylight])

  useEffect(() => {
    if (props.selected) api.current?.focus(props.selected)
  }, [props.selected])

  const names = props.crowd.filter(c => c.name)
  return (
    <div ref={hostRef} className="dio3-host">
      <div ref={overlayRef} className="dio3-overlay" aria-hidden style={props.turning ? { visibility: 'hidden' } : undefined}>
        {names.map(c => (
          <span key={`n-${c.id}`} className="dio3-name" data-anchor={c.id} data-kind="name">
            {c.name}
          </span>
        ))}
        {props.stageProps.includes('come') && (
          <span className="dio3-name" data-anchor="sea-peter" data-kind="name">
            베드로
          </span>
        )}
        {props.me && (
          <span className="dio3-name dio3-name--me" data-anchor="me">
            나
          </span>
        )}
        {props.jesusSpeaking && (
          <span className="dio3-bubble dio3-bubble--dots" data-anchor="jesus">
            <i />
            <i />
            <i />
          </span>
        )}
        {Object.entries(props.bubbles).map(([id, s]) => (
          <span key={`${id}-${s.n}`} className={`dio3-bubble${s.out ? ' is-out' : ''}`} data-anchor={id}>
            {s.text}
          </span>
        ))}
      </div>
    </div>
  )
}

/** 가운데가 진하고 바깥이 투명한 둥근 그림자 */
function radialTex(color: string, hold = 0) {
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

