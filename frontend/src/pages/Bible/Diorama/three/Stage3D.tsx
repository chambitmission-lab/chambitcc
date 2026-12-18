// 살아 있는 성경 마을 — 3D 무대(시험판). 갈릴리 바닷가 마을을 통째로 작은 모형(미니어처)처럼 짓는다.
// 땅·집·나무·바다는 물론 사람·양·나귀·배까지 모두 three.js 입체다(그림 판을 세우지 않는다 — 빛·그림자·크기가 한 세계로 맞는다).
//  → 사람은 얼굴 없는 나무 인형(pegdoll.ts). 예수님은 북쪽(무리·바다)을 보고 앉으시고,
//    카메라는 남쪽 반원 안에서만 돌아 늘 뒷모습으로만 모신다(얼굴을 그리지 않는 원칙 그대로).
//
// 이 파일은 무대 뼈대만 — 빛·땅·카메라·그리기 루프·정리. 나머지는 stage/ 에 나눠 둔다:
//   crowd(예수님·앉은 무리) · ambient(마을 사람·양·배·새) · dolls(내 인형·함께 듣는 성도)
//   boards(무대 판 — 마을·빈 들) · stories(이야기별 연출 — 오병이어·물 위를 걸으심)
//   pageTurn(책장 넘기기) · overlay(말풍선·이름표)
// 새 이야기·새 판은 stage/stories.ts · stage/boards.ts 에 꽂는다 — 이 파일은 고치지 않는다(처음 쓸 때 짓는다).
import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { MapControls } from 'three/addons/controls/MapControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { BLOCK_BOTTOM, HALF_X, SIZE_X, SIZE_Z, Z_N, Z_S, groundH, inland, JESUS_AT, type Board } from './layout'
import { pegMaterial } from './pegdoll'
import { buildSea, buildTerrain } from './terrain'
import { createAmbient } from './stage/ambient'
import { BOARDS } from './stage/boards'
import { createCrowd } from './stage/crowd'
import { createDolls } from './stage/dolls'
import { createOverlay } from './stage/overlay'
import { createPageTurn, type Fly } from './stage/pageTurn'
import { STORY_STAGES } from './stage/stories'
import { radialTex, reducedMotion, type Actor, type BoardStage, type Daylight, type Stage3DProps, type StageCtx, type StoryStage } from './stage/types'

export type { Daylight, MeGesture, Stage3DCmd } from './stage/types'

const LIGHTS: Record<Daylight, { sun: [number, number, number]; sunColor: string; sunI: number; sky: string; ground: string; hemiI: number; top: string; bottom: string }> = {
  morning: { sun: [9, 4.6, 1], sunColor: '#ffd9a8', sunI: 2.5, sky: '#f6e9d8', ground: '#8a7a5a', hemiI: 1.05, top: '#e9e4dc', bottom: '#f3e8da' },
  noon: { sun: [-8, 9, 2.5], sunColor: '#fff6e6', sunI: 2.9, sky: '#e6f0f8', ground: '#8d7a58', hemiI: 1.25, top: '#d9dfe2', bottom: '#eeece6' },
  // 밤 사경 — 달빛. 인형 옷 색은 읽히되 바다와 하늘은 깊게
  night: { sun: [5, 8, -3], sunColor: '#b7caff', sunI: 1.7, sky: '#6f82bd', ground: '#2c3654', hemiI: 1.05, top: '#0f1630', bottom: '#27345e' },
  evening: { sun: [-10, 3.8, 3], sunColor: '#ffbe8c', sunI: 2.5, sky: '#f4e0d0', ground: '#7a6656', hemiI: 1.2, top: '#dccfc8', bottom: '#f0d9c6' },
}

export default function Stage3D(props: Stage3DProps) {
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

    // ── 바다 + 재질(땅·집·나무는 판마다 — 아래 applyBoard)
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
    // 조각 밑 그림자(탁자 위에 떠 있는 모형 느낌)
    const under = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE_X * 1.7, SIZE_Z * 1.9),
      new THREE.MeshBasicMaterial({ map: radialTex('rgba(60,50,40,.5)'), transparent: true, depthWrite: false }),
    )
    under.rotation.x = -Math.PI / 2
    under.position.set(0, BLOCK_BOTTOM - 0.4, (Z_N + Z_S) / 2)
    scene.add(under)

    const actors = new Map<string, Actor>()
    const anchors = new Map<string, (out: THREE.Vector3) => THREE.Vector3>()
    const pickables: THREE.Object3D[] = []
    const register = (id: string, obj: THREE.Object3D, h: number) => {
      obj.userData.id = id
      actors.set(id, { id, obj, h })
      anchors.set(id, out => out.copy(obj.position).setY(obj.position.y + h))
      pickables.push(obj)
    }

    // ── 예수님과 앉은 무리
    const crowd = createCrowd({ scene, pegMat, lit, register, p, still })
    const jxs = JESUS_AT.x
    const jzs = JESUS_AT.z - 0.3
    const firstBoard: Board = p.current.board ?? 'village'
    const S: StageCtx = {
      scene, camera, renderer, still, lite, p,
      mats: { peg: pegMat, flat: flatMat, fig: figMat },
      lit, actors, anchors, pickables, register,
      seats: crowd.seats, seatLooks: crowd.seatLooks, makeRig: crowd.makeRig, anyLook: crowd.anyLook, jg: crowd.jg, jxs, jzs,
      me: { shown: false, seated: false, x: 0, z: 0, heading: 0 },
      board: firstBoard, avoid: () => {}, story: null, alone: false, faceX: jxs, faceZ: jzs, clock: 0,
      boats: [], birds: [],
      // 책장 넘기기·카메라는 아래에서 지은 뒤 꽂는다
      turning: () => false,
      flyTo: () => {},
    }
    const ambient = createAmbient(S)
    S.boats = ambient.boats
    S.birds = ambient.birds

    // ── 판 — 처음 쓸 때 짓고, 바꿀 때는 그 판 것만 보이게 한다(책장 종이가 덮은 사이에 바꿔 낀다)
    const boards = new Map<Board, BoardStage>()
    const boardOf = (b: Board) => {
      let made = boards.get(b)
      if (!made) boards.set(b, (made = BOARDS[b](S)))
      return made
    }
    let board = boardOf(firstBoard)
    const terrain = buildTerrain(board.ground)
    const terrainTop = terrain.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>
    scene.add(terrain)
    const applyBoard = (b: Board) => {
      board = boardOf(b)
      S.board = b
      S.avoid = board.avoid
      terrainTop.material.map = board.ground
      terrainTop.material.needsUpdate = true
      for (const made of boards.values()) for (const o of made.only) o.visible = made === board
      ambient.onBoard(b)
    }
    applyBoard(firstBoard)

    // ── 이야기별 연출 — 그 이야기에 처음 들어설 때 짓는다. 지은 것은 계속 돌린다(자기 차례가 아니면 스스로 거둔다)
    const stories = new Map<string, StoryStage>()
    let storyId: string | null = null
    const enterStory = (id: string) => {
      storyId = id
      const make = STORY_STAGES[id]
      let made = stories.get(id) ?? null
      if (!made && make) stories.set(id, (made = make(S)))
      S.story = made
    }
    const dolls = createDolls(S)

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
    let fly: Fly | null = null
    // 내 자리에서 보는 중(아래 stepEye)
    let eyeOn = false
    const flyTo = (target: THREE.Vector3, dist?: number, dur = 800) => {
      // 내 자리에서 보는 동안에는 카메라가 내 인형에 붙어 있다
      if (eyeOn) return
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
    S.flyTo = flyTo
    // 처음엔 모형 전체를 보여 주고 마을 쪽으로 천천히 다가간다
    if (!still) flyTo(home, mid, 2600)
    const focus = (id: string) => {
      const a = anchors.get(id)
      if (!a) return
      const v = a(new THREE.Vector3())
      v.y -= 0.8
      // 아래쪽 카드·자막에 가리지 않게 — 고른 사람이 화면 가운데보다 조금 위에 오도록 카메라 쪽으로 당겨 본다
      const dist = id === 'jesus' ? 17 : 13
      const back = camera.position.clone().sub(controls.target).setY(0).normalize()
      v.addScaledVector(back, dist * 0.09)
      flyTo(v, dist)
    }
    const flyOff = (off: THREE.Vector3) => {
      if (eyeOn) return
      fly = { t0: performance.now(), dur: 600, fromT: controls.target.clone(), toT: controls.target.clone(), fromC: camera.position.clone(), toC: controls.target.clone().add(off) }
    }
    p.current.cmdRef.current = {
      gesture: dolls.gesture,
      peerGesture: dolls.peerGesture,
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
      turnPage: (swap, done) => {
        // 내 자리에서 보던 중이면 먼저 위로 돌아온 뒤 넘긴다
        if (eyeOn) leaveEye(true)
        pageTurn.start(swap, done)
      },
    }

    // ── 내 자리에서 보기 — 카메라가 내 인형 어깨 뒤 눈높이로 내려와, 인형들이 바라보는 곳(예수님)을 함께 본다.
    //    예수님은 늘 뒷모습으로만 모신다 — 그래서 위에서 볼 때와 같은 남쪽 부채꼴(±EYE_ARC) 안에 설 때만 열리고,
    //    그 밖(무리 쪽)에 서 있으면 인형이 먼저 부채꼴 안으로 걸어온다. 이 보기에서 땅을 눌러 갈 자리도 부채꼴 안으로 당긴다.
    const EYE_ARC = 1.2
    const EYE_FOV = 52
    const MAP_FOV = camera.fov
    const eyeSaved = { t: new THREE.Vector3(), c: new THREE.Vector3() }
    const eyeTo = new THREE.Vector3()
    const eyeLook = new THREE.Vector3()
    const eyeLookNow = new THREE.Vector3()
    /** 바라보는 곳에서 본 방위 — 0 이면 정남 */
    const bearing = (x: number, z: number) => Math.atan2(x - S.faceX, z - S.faceZ)
    const eyeSpot = (x: number, z: number): [number, number] => {
      const th = bearing(x, z)
      if (Math.abs(th) <= EYE_ARC) return [x, z]
      const r = Math.hypot(x - S.faceX, z - S.faceZ)
      const c = Math.sign(th) * (EYE_ARC - 0.08)
      return [S.faceX + r * Math.sin(c), S.faceZ + r * Math.cos(c)]
    }
    const leaveEye = (snap = false) => {
      eyeOn = false
      controls.enabled = true
      camera.near = 1
      camera.fov = snap || still ? MAP_FOV : camera.fov
      camera.updateProjectionMatrix()
      if (snap || still) {
        controls.target.copy(eyeSaved.t)
        camera.position.copy(eyeSaved.c)
        controls.update()
      } else fly = { t0: performance.now(), dur: 900, fromT: controls.target.clone(), toT: eyeSaved.t.clone(), fromC: camera.position.clone(), toC: eyeSaved.c.clone() }
    }
    const stepEye = (dt: number) => {
      const me = dolls.me
      const want = !!p.current.eye && me.g.visible && !pageTurn.active()
      if (want && !eyeOn) {
        // 부채꼴 밖이면 먼저 걸어 들어온다 — 들어설 때까지는 위에서 지켜본다
        if (Math.abs(bearing(me.x, me.z)) > EYE_ARC + 0.05) {
          if (!me.go) dolls.walkTo(...eyeSpot(me.x, me.z))
        } else {
          eyeOn = true
          fly = null
          eyeSaved.t.copy(controls.target)
          eyeSaved.c.copy(camera.position)
          eyeLookNow.copy(controls.target)
          controls.enabled = false
          camera.near = 0.3
        }
      } else if (!want && eyeOn) leaveEye()
      const fovTo = eyeOn ? EYE_FOV : MAP_FOV
      if (Math.abs(camera.fov - fovTo) > 0.05) {
        camera.fov = still ? fovTo : camera.fov + (fovTo - camera.fov) * Math.min(1, dt * 4)
        camera.updateProjectionMatrix()
      }
      if (!eyeOn) return
      lastBusy = performance.now()
      const dx = S.faceX - me.x
      const dz = S.faceZ - me.z
      const d = Math.hypot(dx, dz) || 1
      const ux = dx / d
      const uz = dz / d
      const seated = me.seat.visible
      // 어깨 뒤 조금 오른쪽 — 내 인형이 예수님을 가리지 않게
      //  (좁은 화면에서는 옆으로 덜 비켜야 내 인형이 화면 안에 남는다)
      const back = seated ? 1.9 : 2.4
      const side = Math.min(0.95, 0.85 * camera.aspect + 0.1)
      const cx = me.x - ux * back - uz * side
      const cz = me.z - uz * back + ux * side
      eyeTo.set(cx, Math.max(groundH(me.x, me.z) + (seated ? 1.25 : 1.85), groundH(cx, cz) + 0.5), cz)
      eyeLook.set(S.faceX, Math.max(0, groundH(S.faceX, S.faceZ)) + 0.9, S.faceZ)
      const k = still ? 1 : Math.min(1, dt * 3.5)
      camera.position.lerp(eyeTo, k)
      eyeLookNow.lerp(eyeLook, k)
      camera.lookAt(eyeLookNow)
      // 이름표가 '가까이 왔다'로 알도록(카메라 조작은 꺼져 있다)
      controls.target.copy(eyeLookNow)
    }
    let listenAt = 0
    const listen = (t: number) => {
      if (t - listenAt < 0.25) return
      listenAt = t
      const lx = S.me.shown ? S.me.x : controls.target.x
      const lz = S.me.shown ? S.me.z : controls.target.z
      const near = 1 - Math.min(1, Math.max(0, (Math.hypot(lx - S.faceX, lz - S.faceZ) - 3.5) / 14))
      const shore = 1 - Math.min(1, Math.max(0, inland(lx, lz) / 26))
      p.current.onListen?.(near, shore)
    }
    api.current = { setLight, focus }

    // ── 누르기(끌기와 구분)
    const ray = new THREE.Raycaster()
    let down: { x: number; y: number } | null = null
    const el = renderer.domElement
    const onDown = (e: PointerEvent) => {
      lastBusy = performance.now()
      if (pageTurn.active()) return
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
      if (id === 'me' && !dolls.me.g.visible) id = null
      p.current.onPick(id)
      // 사람이 아닌 땅을 눌렀으면 내 인형이 그리로 걸어간다
      if (!id && dolls.me.g.visible) {
        const g = dolls.groundHit(ray.ray)
        if (g) dolls.walkTo(...(p.current.eye ? eyeSpot(g.x, g.z) : [g.x, g.z] as const))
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

    const pageTurn = createPageTurn({
      renderer, camera, controls, still, home, mid,
      getFly: () => fly,
      setFly: f => {
        fly = f
      },
    })
    S.turning = pageTurn.active

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      composer?.setPixelRatio(renderer.getPixelRatio())
      composer?.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      pageTurn.pageCam.aspect = w / h
      pageTurn.pageCam.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    const overlay = createOverlay(S, host, () => overlayRef.current, controls)

    // ── 그리기 루프 — 가만히 있을 때는 덜 그린다.
    //  손가락 기기는 30fps, 움직임 줄이기는 8fps 쯤(값이 스르르 맞춰지는 것들이 마저 닿을 만큼만).
    //  카메라를 만지거나 날아가는 중·책장을 넘기는 중에는 늘 매 프레임.
    let lastBusy = performance.now()
    const idleGap = still ? 120 : lite ? 33 : 0
    const BUSY_MS = 600
    const busy = () => {
      lastBusy = performance.now()
    }
    controls.addEventListener('start', busy)
    controls.addEventListener('change', busy)
    let raf = 0
    let last = performance.now()
    const t0 = last
    const tick = (now: number) => {
      if (idleGap && !fly && !pageTurn.active() && now - lastBusy > BUSY_MS && now - last < idleGap - 4) {
        raf = requestAnimationFrame(tick)
        return
      }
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
      if (!eyeOn) controls.update()
      const wantBoard = p.current.board ?? 'village'
      if (wantBoard !== S.board) applyBoard(wantBoard)
      if (p.current.story !== storyId) enterStory(p.current.story)
      S.clock = t

      crowd.step(dt, t, S.story?.jesusArm?.() ?? null)
      let storm = 0
      for (const st of stories.values()) {
        st.step(dt, t)
        storm = Math.max(storm, st.storm?.() ?? 0)
      }
      for (const o of board.withCrowd) o.visible = !S.alone
      dolls.step(dt, t)
      stepEye(dt)
      listen(t)

      if (!still) {
        sea.update(t, storm)
        board.nature.update(t)
        ambient.step(dt, t)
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
      pageTurn.step(now)
      overlay.place()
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
        // 인스턴스(먼 무리·떡)는 자리·색 버퍼를 따로 쥐고 있다
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose()
      })
      bgTex.dispose()
      for (const made of boards.values()) made.ground.dispose()
      pageTurn.dispose()
      overlay.dispose()
      // 음영 패스가 쥔 렌더 타깃·재질까지 — composer.dispose() 는 자기 타깃 둘만 푼다
      composer?.passes.forEach(ps => ps.dispose())
      composer?.dispose()
      renderer.dispose()
      // 브라우저가 쥘 수 있는 WebGL 컨텍스트 수는 한정돼 있다 — 드나들 때마다 쌓이지 않게 바로 돌려준다
      renderer.forceContextLoss()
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

  return (
    <div ref={hostRef} className="dio3-host">
      <div ref={overlayRef} className="dio3-overlay" aria-hidden style={props.turning ? { visibility: 'hidden' } : undefined}>
        {props.nameTags.map(n => (
          <span key={`n-${n.id}`} className="dio3-name" data-anchor={n.id} data-kind="name">
            {n.name}
          </span>
        ))}
        {props.me && (
          <span
            key={props.meGreet ? 'me-greet' : 'me'}
            className={`dio3-name dio3-name--me${props.meGreet ? ' is-greet' : ''}`}
            data-anchor="me"
          >
            {props.meGreet || '나'}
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
