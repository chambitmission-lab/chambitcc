// 기도멍 장면 계약 — 장면은 그림과 "함께 머무는 사람" 표현을 맡고,
// 글상자·말씀·떠오르는 한 줄·소리는 PrayerRest 본체가 맡는다.

/** 올려드린 글 — 자리·크기는 장면이 유리 안에서 스스로 정한다 */
export interface OfferLayout {
  text: string
}

export interface SceneHandle {
  /** 기도를 올려드린다 — 글은 장면 안에서 사라지고 어디로도 보내지 않는다 */
  offer: (layout: OfferLayout) => void
  /** 건너편 창 하나가 잠깐 더 밝아진다(누군가 기도를 올려드렸다) — 켜진 창이 없으면 false */
  flare: () => boolean
  /** 화면 좌표 근처의 불 켜진 창(아직 불빛을 건네지 않은) — 없으면 null */
  hitTest: (clientX: number, clientY: number) => number | null
  /** 그 창에 불빛을 건넨다 — 금빛 고리가 번지고 은은한 금빛이 남는다 */
  bless: (index: number) => void
  /** 화면 좌표가 유리(창턱 위) 안인가 — 손글씨는 유리에서만 시작한다 */
  onGlass: (clientX: number, clientY: number) => boolean
  /** 유리에 손가락을 댄다 — 김을 닦는 획 하나를 시작한다. pressure 는 펜일 때만(0~1), 손가락·마우스는 null */
  inkBegin: (clientX: number, clientY: number, pressure: number | null) => void
  inkMove: (clientX: number, clientY: number, pressure: number | null) => void
  /** 손을 뗀다 */
  inkEnd: () => void
  /** 다 썼다 — 이제부터 김이 다시 서린다. 기도로 볼 만큼 썼으면 true(스친 자국은 false) */
  inkSeal: () => boolean
}

export interface SceneProps {
  /** 나를 뺀, 지금 함께 머무는 사람 수 */
  others: number
  /** 앞서 다녀간 사람이 켜두고 간 불 — 따뜻한 금빛으로 켜진다 */
  kept?: number
}
