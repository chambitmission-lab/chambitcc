// 말풍선·이름표 자리 잡기 — HTML 을 3D 위치에 붙인다.
// 매 프레임 불리므로 노드 목록은 자식이 바뀔 때만 다시 모으고, 값이 그대로면 스타일을 다시 쓰지 않는다.
import * as THREE from 'three'
import type { MapControls } from 'three/addons/controls/MapControls.js'
import type { StageCtx } from './types'

export function createOverlay(S: StageCtx, host: HTMLElement, getOverlay: () => HTMLElement | null, controls: MapControls) {
  const { camera, anchors, actors } = S
  const v = new THREE.Vector3()
  let watched: HTMLElement | null = null
  let mo: MutationObserver | null = null
  let nodes: HTMLElement[] = []
  let stale = true
  let near = ''
  const drawn = new WeakMap<HTMLElement, { tf: string; hidden: boolean }>()

  const place = () => {
    const ov = getOverlay()
    if (!ov) return
    if (ov !== watched) {
      mo?.disconnect()
      mo = new MutationObserver(() => {
        stale = true
      })
      mo.observe(ov, { childList: true })
      watched = ov
      stale = true
      near = ''
    }
    if (stale) {
      nodes = [...ov.querySelectorAll<HTMLElement>('[data-anchor]')]
      stale = false
    }
    const w = host.clientWidth
    const h = host.clientHeight
    const nearNow = camera.position.distanceTo(controls.target) < 34 ? '1' : '0'
    if (nearNow !== near) {
      near = nearNow
      ov.dataset.near = nearNow
    }
    for (const node of nodes) {
      const id = node.dataset.anchor ?? ''
      const get = anchors.get(id)
      if (!get) continue
      get(v).project(camera)
      // 지금 판에 없는 사람(빈 들의 마을 사람)의 말풍선은 숨긴다
      const act = actors.get(id)
      const gone = !!act && !act.obj.visible
      const hidden = gone || v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2
      const tf = `translate(${(((v.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - v.y) / 2) * h).toFixed(1)}px)`
      let was = drawn.get(node)
      if (!was) drawn.set(node, (was = { tf: '', hidden: false }))
      if (was.hidden !== hidden) {
        was.hidden = hidden
        node.style.visibility = hidden ? 'hidden' : ''
      }
      if (was.tf !== tf) {
        was.tf = tf
        node.style.transform = tf
      }
    }
  }

  return { place, dispose: () => mo?.disconnect() }
}
