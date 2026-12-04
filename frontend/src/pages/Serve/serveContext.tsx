// 사역과 섬김 — 화면 조각이 함께 쓰는 것(데이터 모양·찾는 말·고른 사람·자리로 가기)
import { createContext, useContext, type ReactNode } from 'react'
import type { ServeModel } from './serveModel'

export interface ServeCtx {
  model: ServeModel
  /** 찾는 말 — 맞는 글자를 브랜드 색으로 켠다 */
  q: string
  /** 이름을 눌러 고른 분 — 그분의 모든 자리가 켜진다 */
  who: string | null
  /** 같은 이름을 다시 누르면 꺼진다 */
  pick: (name: string | null) => void
  /** 블록(`sv-${id}`)으로 스크롤 */
  jump: (id: string) => void
}

const Ctx = createContext<ServeCtx | null>(null)
export const ServeProvider = ({ value, children }: { value: ServeCtx; children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>
export const useServeCtx = (): ServeCtx => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useServeCtx 는 ServeProvider 안에서만')
  return v
}
