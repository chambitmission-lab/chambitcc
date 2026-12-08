// 기도멍 "함께" 층 — 글은 끝까지 나가지 않고, 행위(올려드렸다·불빛을 건넸다·불을 켜두고 갔다)만 오간다.
//
// 운영 화면은 useVigilTogether 가 서버 신호로 채우고, /#/dev/prayer-rest-together 는 흉내 낸 값을 넣는다.

export interface VigilTogether {
  /** 시연용 — 함께 머무는 사람 수를 덮어쓴다(있으면 실제 하트비트를 보내지 않는다) */
  othersOverride?: number
  /** 신호를 보낼 수 있는지 — 비로그인은 건너편 창이 밝아지는 것만 본다 */
  canAct: boolean
  /** 먼저 다녀간 사람이 켜두고 간 불 — 혼자 들어왔을 때만 보인다 */
  kept: number
  /** 다른 사람이 기도를 올려드릴 때마다 1씩 는다 */
  offerPulse: number
  /** 누군가 내 창을 보고 기도했을 때마다 1씩 는다 */
  blessPulse: number
  /** 내가 올려드렸다는 신호만 보낸다(글은 보내지 않는다) — 오늘 밤 몇 번째 기도인지(모르면 null) */
  onOffer: () => Promise<number | null>
  /** 건너편 창 하나에 불빛을 건넨다 — 누가 누구에게인지는 서로 모른다 */
  onBless: () => void
  /** 다음 사람을 위해 불을 켜두고 간다 */
  onLeaveLight: () => void
  /** 나가기를 가로챈다(시연) — 없으면 평소처럼 뒤로 간다 */
  onExit?: (leftLight: boolean) => void
}
