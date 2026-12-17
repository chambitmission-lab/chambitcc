// 성경 마을 "함께" — 같은 장면에 선 다른 성도의 인형을 서버 신호로 채운다.
//
// 로그인 사용자만: 25초 하트비트로 내 자리·옷 색을 알리고, 전역 SSE 스트림의 `bible_diorama` 로
// 남의 입장·이동·몸짓을 바로 받는다(연결이 늘지 않는다). 비로그인은 혼자 보는 화면 그대로.
// 누구인지는 오가지 않는다 — 임시 번호·옷 색·자리·몸짓뿐.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getDioramaEcho,
  leaveDiorama,
  sendDioramaGesture,
  sendDioramaMove,
  sendDioramaPresence,
  type DioramaDoll,
  type DioramaEcho,
  type DioramaGesture,
  type DioramaSignal,
} from '../../../api/bibleDiorama'
import { notificationStream } from '../../../utils/notificationStream'
import { tokenStore } from '../../../utils/tokenStore'

const HEARTBEAT_MS = 25_000
const NO_PEERS: DioramaDoll[] = []
/** 이 시간 안에 여럿이 아멘하면 "함께 아멘" */
const AMEN_WAVE_MS = 5_000

interface Options {
  /** 지금 서 있는 장면 id — null 이면 아직 서지 않았거나 내 인형이 없는 장면 */
  scene: string | null
  robe: string
  /** 내 인형이 가려는 자리(항상 최신) */
  at: { current: [number, number] }
  /** 다른 성도가 몸짓을 했다 */
  onGesture: (id: string, gesture: DioramaGesture) => void
}

export const useDioramaTogether = ({ scene, robe, at, onGesture }: Options) => {
  const loggedIn = !!tokenStore.getAccess()
  const active = loggedIn ? scene : null
  const [peers, setPeers] = useState<DioramaDoll[]>(NO_PEERS)
  /** 화면에 서지 않는 사람 수(서버는 같은 모둠 최대 15명만 내려준다 — 신호도 모둠 안에서만 오간다) */
  const [hidden, setHidden] = useState(0)
  /** 오늘 이 장면의 여운 — 함께 들은 수·아멘 수 */
  const [echo, setEcho] = useState<DioramaEcho | null>(null)
  /** 함께 아멘 — 몇 초 사이에 여럿이 아멘했을 때(n 명, key 는 물결마다 새로) */
  const [amenWave, setAmenWave] = useState<{ n: number; key: number } | null>(null)
  const amenLog = useRef<{ id: string; at: number }[]>([])
  const noteAmen = useCallback((id: string) => {
    const now = Date.now()
    amenLog.current = [...amenLog.current.filter((a) => a.id !== id && now - a.at < AMEN_WAVE_MS), { id, at: now }]
    const n = amenLog.current.length
    if (n >= 2) setAmenWave({ n, key: now })
  }, [])
  const robeRef = useRef(robe)
  const gestureRef = useRef(onGesture)
  useEffect(() => {
    robeRef.current = robe
    gestureRef.current = onGesture
  })

  useEffect(() => {
    if (!active) return
    let gone = false
    const beat = () =>
      sendDioramaPresence({ scene: active, robe: robeRef.current, x: at.current[0], z: at.current[1] })
        .then((r) => {
          if (gone) return
          setPeers(r.others)
          setHidden(Math.max(0, r.total - r.others.length))
          if (r.echo) setEcho(r.echo)
        })
        .catch(() => {
          /* 다음 하트비트에서 다시 */
        })
    void beat()
    const timer = window.setInterval(beat, HEARTBEAT_MS)
    const offSignal = notificationStream.on('bible_diorama', (raw) => {
      try {
        const sig = JSON.parse(raw) as DioramaSignal
        if (sig.scene !== active) return
        if (sig.kind === 'put') {
          const doll = { id: sig.id, robe: sig.robe, x: sig.x, z: sig.z }
          const heard = sig.heard
          if (heard != null) setEcho((e) => ({ heard, amens: e?.amens ?? 0 }))
          setPeers((ps) => {
            const i = ps.findIndex((q) => q.id === doll.id)
            if (i < 0) return [...ps, doll]
            // 옷 색만 바뀐 것 — 자리는 이미 아는 대로 둔다
            return ps.map((q) => (q.id === doll.id ? { ...q, robe: doll.robe } : q))
          })
        } else if (sig.kind === 'leave') {
          setPeers((ps) => (ps.some((q) => q.id === sig.id) ? ps.filter((q) => q.id !== sig.id) : ps))
        } else if (sig.kind === 'move') {
          setPeers((ps) => ps.map((q) => (q.id === sig.id ? { ...q, x: sig.x, z: sig.z } : q)))
        } else if (sig.kind === 'gesture') {
          gestureRef.current(sig.id, sig.gesture)
          if (sig.gesture === 'amen') {
            noteAmen(sig.id)
            const amens = sig.amens
            if (amens != null) setEcho((e) => ({ heard: e?.heard ?? 1, amens }))
          }
        }
      } catch {
        /* 깨진 신호는 무시 */
      }
    })
    // 스트림이 다시 붙으면 그 사이 놓친 입장·이동을 통째로 다시 받는다
    const offRe = notificationStream.on('reconnected', () => void beat())
    return () => {
      gone = true
      window.clearInterval(timer)
      offSignal()
      offRe()
      setPeers(NO_PEERS)
      setHidden(0)
      amenLog.current = []
      void leaveDiorama(active).catch(() => {})
    }
  }, [active, at, noteAmen])

  // 비로그인 — 함께 서지는 못해도 오늘의 여운(숫자)은 본다
  useEffect(() => {
    if (loggedIn || !scene) return
    let gone = false
    void getDioramaEcho(scene)
      .then((e) => {
        if (!gone) setEcho(e)
      })
      .catch(() => {})
    return () => {
      gone = true
    }
  }, [loggedIn, scene])

  // 옷 색을 바꾸면 바로 알린다(첫 입장은 위 effect 가 한다)
  const sentRobe = useRef(robe)
  useEffect(() => {
    if (!active || sentRobe.current === robe) return
    sentRobe.current = robe
    void sendDioramaPresence({ scene: active, robe, x: at.current[0], z: at.current[1] }).catch(() => {})
  }, [active, robe, at])

  const sendMove = useCallback(
    (x: number, z: number) => {
      if (active) void sendDioramaMove({ scene: active, x, z }).catch(() => {})
    },
    [active],
  )
  const sendGesture = useCallback(
    (gesture: DioramaGesture) => {
      if (!active) return
      void sendDioramaGesture({ scene: active, gesture }).catch(() => {})
      if (gesture === 'amen') {
        noteAmen('me')
        setEcho((e) => (e ? { ...e, amens: e.amens + 1 } : e))
      }
    },
    [active, noteAmen],
  )

  // 나를 뺀, 지금 이 장면에 함께 선 사람 수
  return { loggedIn, peers, total: peers.length + hidden, echo: scene ? echo : null, amenWave, sendMove, sendGesture }
}
