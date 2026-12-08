/**
 * 기도멍(/prayer-rest) "함께" 시연 (DEV 전용 · /#/dev/prayer-rest-together)
 *
 * 실제 창가 화면 그대로에, 서버 없이 다른 사람의 행위를 흉내 낸다.
 *  ① 누군가 올려드리면 건너편 창 하나가 잠깐 밝아진다 + 내 기도는 "오늘 밤 N번째"
 *  ② 불 켜진 창을 누르면 그 사람에게 불빛이 전해진다 / 내가 받으면 창턱에 불빛이 내려앉는다
 *  ④ 나갈 때 불을 켜두고 가면, 다음에 혼자 들어온 사람이 그 창을 본다
 * 글은 여기서도 어디로도 나가지 않는다.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import PrayerRest from '../PrayerRest'
import type { VigilTogether } from '../PrayerRest/together'

const btn =
  'w-full rounded-lg px-2.5 py-2 text-left text-[12.5px] leading-snug text-white/85 bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 transition-colors'
const chip = (on: boolean) =>
  `flex-1 rounded-lg py-1.5 text-[12.5px] border transition-colors ${
    on ? 'bg-[#ffd9a0] text-[#2b1b0c] border-transparent font-semibold' : 'bg-white/[0.07] text-white/75 border-white/10'
  }`

const PrayerRestTogetherPreview = () => {
  const [others, setOthers] = useState(5)
  const [kept, setKept] = useState(0)
  const [offerPulse, setOfferPulse] = useState(0)
  const [blessPulse, setBlessPulse] = useState(0)
  const [auto, setAuto] = useState(true)
  const [open, setOpen] = useState(() => window.innerWidth >= 1024)
  const [visit, setVisit] = useState(0)
  const [caption, setCaption] = useState('5명이 함께 있는 밤')
  // 오늘 밤 이 창가에서 올라간 기도 수(표본)
  const offered = useRef(6)

  // 다른 사람이 이따금 기도를 올려드린다
  useEffect(() => {
    if (!auto || others === 0) return
    let timer: number
    const loop = (ms: number) => {
      timer = window.setTimeout(() => {
        offered.current += 1
        setOfferPulse((p) => p + 1)
        loop(14000 + Math.random() * 9000)
      }, ms)
    }
    loop(6000)
    return () => window.clearTimeout(timer)
  }, [auto, others, visit])

  const together = useMemo<VigilTogether>(
    () => ({
      othersOverride: others,
      canAct: true,
      kept,
      offerPulse,
      blessPulse,
      onOffer: () => {
        offered.current += 1
        return Promise.resolve(offered.current)
      },
      onBless: () => {},
      onLeaveLight: () => {},
      onExit: (leftLight) => {
        // 나간 뒤 — 다음에 혼자 들어온 사람의 화면으로 넘어간다
        setOthers(0)
        setKept(leftLight ? 1 : 0)
        offered.current = 0
        setCaption(leftLight ? '다음에 혼자 들어온 사람의 화면 — 켜두고 간 불이 보여요' : '다음에 혼자 들어온 사람의 화면 — 켜둔 불 없음')
        setVisit((v) => v + 1)
      },
    }),
    [others, kept, offerPulse, blessPulse],
  )

  const scene = (n: number, k: number, label: string) => {
    setOthers(n)
    setKept(k)
    offered.current = n === 0 ? 0 : 6
    setCaption(label)
    setVisit((v) => v + 1)
  }

  return (
    <>
      <PrayerRest key={visit} together={together} />

      {/* 시연 조작판 — 화면 밖 사람들의 행위를 대신 눌러 본다 */}
      <div className="fixed left-3 top-[72px] z-[130] w-[232px] text-white" style={{ fontFamily: 'system-ui, sans-serif' }}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-full px-3 py-1.5 text-[12px] font-semibold bg-black/55 border border-white/15 backdrop-blur-md"
        >
          시연 {open ? '접기' : '열기'}
        </button>
        {open && (
          <div className="mt-2 rounded-2xl p-3 space-y-3 bg-black/60 border border-white/12 backdrop-blur-md">
            <p className="text-[12px] leading-snug text-[#ffdcae]">{caption}</p>

            <div>
              <p className="mb-1.5 text-[11px] text-white/50">들어온 상황</p>
              <div className="flex gap-1.5">
                <button type="button" className={chip(others === 5)} onClick={() => scene(5, 0, '5명이 함께 있는 밤')}>
                  5명
                </button>
                <button type="button" className={chip(others === 14)} onClick={() => scene(14, 0, '14명이 함께 있는 밤')}>
                  14명
                </button>
                <button type="button" className={chip(others === 0 && kept === 0)} onClick={() => scene(0, 0, '아무도 없는 밤 — 켜둔 불 없음')}>
                  혼자
                </button>
              </div>
              <button
                type="button"
                className={`${chip(others === 0 && kept > 0)} mt-1.5 w-full`}
                onClick={() => scene(0, 1, '혼자 들어왔는데, 누군가 불을 켜두고 갔어요')}
              >
                혼자 · 누가 불을 켜두고 감
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] text-white/50">다른 사람의 행위</p>
              <button
                type="button"
                className={`${btn} disabled:opacity-35`}
                disabled={others === 0}
                onClick={() => {
                  offered.current += 1
                  setOfferPulse((p) => p + 1)
                }}
              >
                ① 누군가 기도를 올려드림
              </button>
              <button type="button" className={btn} onClick={() => setBlessPulse((p) => p + 1)}>
                ② 누군가 내 창을 보고 기도함
              </button>
              <label className="flex items-center gap-2 pt-0.5 text-[12px] text-white/70">
                <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
                ①을 이따금 저절로
              </label>
            </div>

            <p className="text-[11px] leading-relaxed text-white/50">
              직접 해 보기 — 기도를 써서 올려드리기(N번째) · 건너편 불 켜진 창 누르기 · 왼쪽 위 ✕ 로 나가기(불 켜두기)
            </p>
          </div>
        )}
      </div>
    </>
  )
}

export default PrayerRestTogetherPreview
