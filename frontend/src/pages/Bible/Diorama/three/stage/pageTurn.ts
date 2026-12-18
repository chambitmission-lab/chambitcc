import * as THREE from 'three'
import type { MapControls } from 'three/addons/controls/MapControls.js'
import { SIZE_X, SIZE_Z, Z_N, Z_S } from '../layout'

/** 카메라 날아가기 한 번 */
export interface Fly {
  t0: number
  dur: number
  fromT: THREE.Vector3
  toT: THREE.Vector3
  fromC: THREE.Vector3
  toC: THREE.Vector3
}

interface Opts {
  renderer: THREE.WebGLRenderer
  camera: THREE.PerspectiveCamera
  controls: MapControls
  still: boolean
  /** 다 넘긴 뒤 돌아갈 자리와 거리 */
  home: THREE.Vector3
  mid: number
  getFly: () => Fly | null
  setFly: (f: Fly | null) => void
}

export function createPageTurn({ renderer, camera, controls, still, home, mid, getFly, setFly }: Opts) {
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
    setFly({
      t0: performance.now(), dur: TURN_FLY,
      fromT: controls.target.clone(), toT,
      fromC: camera.position.clone(), toC: toT.clone().add(new THREE.Vector3().setFromSphericalCoords(dist, polar, 0)),
    })
    turn = { phase: 'fly', t0: 0, swap, done }
  }
  const stepTurn = (now: number) => {
    if (!turn) return
    if (turn.phase === 'fly') {
      // 날아가기가 끝난 다음 프레임에 뜬다(마지막 자리에서 한 번 그려진 뒤)
      if (!getFly()) turn.phase = 'snap'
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
      setFly({
        t0: now, dur: 2400,
        fromT: controls.target.clone(), toT: home.clone(),
        fromC: camera.position.clone(), toC: home.clone().add(new THREE.Vector3().setFromSphericalCoords(mid, 1.0, 0.32)),
      })
    }
  }

  const dispose = () => {
    pageGeo.dispose()
    pageFrontMat.dispose()
    pageBackMat.dispose()
    shadeMat.dispose()
    shadeTex.dispose()
    snapTex?.dispose()
  }

  return { start: startTurn, step: stepTurn, active: () => !!turn, pageCam, dispose }
}
