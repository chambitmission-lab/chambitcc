// 사역과 섬김 — 화면 조각이 함께 쓰는 것(데이터 모양·찾는 말·위원회로 가기)
import { createContext, useContext, type ReactNode } from 'react'
import type { ServeModel } from './serveModel'

export interface ServeCtx {
  model: ServeModel
  /** 찾는 말 — 맞는 글자를 브랜드 색으로 켠다 */
  q: string
  /** 위원회 카드(`sv-${id}`)로 스크롤 */
  jump: (id: string) => void
}

const Ctx = createContext<ServeCtx | null>(null)
export const ServeProvider = ({ value, children }: { value: ServeCtx; children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>
export const useServeCtx = (): ServeCtx => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useServeCtx 는 ServeProvider 안에서만')
  return v
}
