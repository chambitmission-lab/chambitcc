// 살아 있는 성경 마을 — 3D 무대(시험판). 갈릴리 바닷가 마을을 통째로 작은 모형(미니어처)처럼 짓는다.
// 땅·집·나무·바다는 물론 사람·양·나귀·배까지 모두 three.js 입체다(그림 판을 세우지 않는다 — 빛·그림자·크기가 한 세계로 맞는다).
//  → 사람은 얼굴 없는 나무 인형(pegdoll.ts). 예수님은 북쪽(무리·바다)을 보고 앉으시고,
//    카메라는 남쪽 반원 안에서만 돌아 늘 뒷모습으로만 모신다(얼굴을 그리지 않는 원칙 그대로).
//
// 이 파일은 무대 뼈대만 — 빛·땅·카메라·그리기 루프·정리. 나머지는 stage/ 에 나눠 둔다:
//   ambient(마을 사람·양·배·새) · feeding(오병이어) · sea(물 위를 걸으심) · dolls(내 인형·함께 듣는 성도)
//   wild(빈 들 판) · pageTurn(책장 넘기기) · overlay(말풍선·이름표)
// 새 이야기는 stage/ 에 { step } 을 돌려주는 모듈로 더하고 여기 tick 에 한 줄만 꽂는다.
import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { MapControls } from 'three/addons/controls/MapControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import type { Look } from '../scene'
import { lookOf } from './figures'
import { BLOCK_BOTTOM, HALF_X, JESUS_AT, SIZE_X, SIZE_Z, Z_N, Z_S, at, groundH, setBoard, type Board } from './layout'
import { buildNature } from './nature'
import { PEG_JESUS_H, PEG_JESUS_SHOULDER, PEG_SEATED_H, pegJesusArm, pegJesusGeo, pegMaterial, pegSeatedGeo, pegStandingGeo } from './pegdoll'
import { buildSea, buildTerrain, paintGround } from './terrain'
import { buildVillage } from './village'
import { createAmbient } from './stage/ambient'
import { createDolls } from './stage/dolls'
import { createFeeding } from './stage/feeding'
import { createOverlay } from './stage/overlay'
import { createPageTurn, type Fly } from './stage/pageTurn'
import { createSeaStory } from './stage/sea'
import { radialTex, reducedMotion, seatOf, type Actor, type Daylight, type Rig, type Seat, type Stage3DProps, type StageCtx } from './stage/types'
import { buildWild } from './stage/wild'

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
    const anchors = new Map<string, (out: THREE.Vector3) => THREE.Vector3>()
    const pickables: THREE.Object3D[] = []
    const register = (id: string, obj: THREE.Object3D, h: number) => {
      obj.userData.id = id
      actors.set(id, { id, obj, h })
      anchors.set(id, out => out.copy(obj.position).setY(obj.position.y + h))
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
    const jxs = JESUS_AT.x
    const jzs = JESUS_AT.z - 0.3
    const S: StageCtx = {
      scene, camera, renderer, still, lite, p,
      mats: { peg: pegMat, flat: flatMat, fig: figMat },
      lit, actors, anchors, pickables, register, seats, seatLooks, makeRig, anyLook, jg, jxs, jzs,
      farSpots: [],
      board: 'village', alone: false, faceX: jxs, faceZ: jzs, clock: 0, wildExtras: null,
      boats: [], birds: [],
      // 책장 넘기기·카메라는 아래에서 지은 뒤 꽂는다
      turning: () => false,
      flyTo: () => {},
    }
    const ambient = createAmbient(S)
    S.boats = ambient.boats
    S.birds = ambient.birds
    villageOnly.push(...ambient.villageOnly)
    const feeding = createFeeding(S)

    // ── 판 바꾸기 — 빈 들 판은 처음 쓸 때 짓는다
    const applyBoard = (b: Board) => {
      if (b === 'wild' && !S.wildExtras) {
        const w = buildWild(S)
        S.wildExtras = w.extras
        groundTex.wild = w.ground
        natures.wild = w.nature
      }
      S.board = b
      const wild = b === 'wild'
      terrainTop.material.map = groundTex[b]!
      terrainTop.material.needsUpdate = true
      natures.village!.group.visible = !wild
      if (natures.wild) natures.wild.group.visible = wild
      if (S.wildExtras) S.wildExtras.visible = wild
      for (const o of villageOnly) o.visible = !wild
    }
    if ((p.current.board ?? 'village') !== 'village') applyBoard(p.current.board!)

    const seaStory = createSeaStory(S)
    const dolls = createDolls(S, seaStory)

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
      turnPage: (swap, done) => pageTurn.start(swap, done),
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
        if (g) dolls.walkTo(g.x, g.z)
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
      controls.update()
      const wantBoard = p.current.board ?? 'village'
      if (wantBoard !== S.board) applyBoard(wantBoard)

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

      feeding.step(dt, t)
      S.clock = t
      seaStory.step(dt, t)
      dolls.step(dt, t)

      if (!still) {
        sea.update(t, seaStory.storm())
        natures[S.board]?.update(t)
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
      Object.values(groundTex).forEach(t => t?.dispose())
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
