// 홈(PC) 기도 작성 카드 성탄 장식(대림절 첫 주일 ~ 12/25, utils/composerChristmas.ts) — 그 기간에만 받는 지연 청크.
// 2026-12-18 시안 A2+M3 확정(dev/composer-xmas — 적용 후 정리, git 기록):
//  - 프로필 자리 = 산타 모자 + 초록 줄무늬 목도리를 두른 눈사람 얼굴(/groups 눈사람과 같은 얼굴·모자·목도리)
//  - 카드에 마우스를 올리면 눈사람 속에 불이 들어오고(얼굴은 그대로, 따스한 빛만 얹는다 — 얼굴을 비추면 라이트에서 거무튀튀),
//    모자가 까딱, 모자 옆으로 말풍선 "Merry Christmas!"가 뿅
//  - 카드 윗변 눈 쌓임 + 판 안 옅은 눈(/news·/groups 와 같은 재료)
// 반려: 마우스를 올리면 내 사진으로 바뀌기(A2 1차) · 사진에 모자만(A) · 꼬마 눈사람 친구(A3) · 이름 옆/눈 위 영문 글씨(M1·M2·M4)
import { SnowLedge } from '../../News/christmas/NewsChristmas'
import { CardSnow, HeadHat, XmasDefs } from '../../Groups/christmas/GroupsChristmas'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import './composerChristmas.css'

void ensureFontFamily('dancingMerry')

/** 성탄 기간 말 걸기 문구 */
export const XMAS_PROMPTS = ['성탄을 기다리며, 누구를 위해 기도할까요?', '올해 가장 감사했던 일 하나만요', '함께 기도할 제목을 나눠주세요']

/** 프로필 자리 눈사람 얼굴(40×40) — 석탄 눈·당근 코·발그레 볼·석탄 미소 */
export const SnowFace = () => (
  <span className="hx-face" aria-hidden>
    <svg viewBox="0 0 40 40" width="40" height="40">
      <circle cx="20" cy="20" r="19.5" fill="url(#gxSnowBody)" />
      <path d="M7 27 C11 35 29 36 34 26" stroke="#b9cbe3" strokeWidth="1.6" fill="none" opacity="0.6" strokeLinecap="round" />
      <ellipse cx="14.2" cy="17.4" rx="1.9" ry="2.3" fill="#2b2f3a" />
      <ellipse cx="25.8" cy="17.4" rx="1.9" ry="2.3" fill="#2b2f3a" />
      <circle cx="14.8" cy="16.6" r="0.7" fill="#fff" />
      <circle cx="26.4" cy="16.6" r="0.7" fill="#fff" />
      <ellipse cx="10.6" cy="23.6" rx="3" ry="1.8" fill="#ff98a4" opacity="0.6" />
      <ellipse cx="29.4" cy="23.6" rx="3" ry="1.8" fill="#ff98a4" opacity="0.6" />
      <path d="M20 20.6 C24.6 20.6 30.4 21.8 34.4 23.2 C30.4 24.2 24.6 25 20 25 Z" fill="url(#gxCarrot)" />
      <path d="M24.4 21.2 L24.9 24.6 M28.4 21.9 L28.7 24.1" stroke="#c4521d" strokeWidth="0.6" />
      {[[14.4, 27.6], [16.9, 29.1], [19.8, 29.7], [22.7, 29.2], [25.3, 27.8]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="0.95" fill="#2b2f3a" />
      ))}
    </svg>
  </span>
)

/** 목도리 — 얼굴 밑을 두르고 매듭 꼬리가 오른쪽으로 늘어진다(석탄 미소가 보이게 턱 밑으로) */
const Scarf = () => (
  <svg className="hx-scarf" viewBox="0 0 40 40" width="40" height="40" aria-hidden>
    <path d="M27.6 36.4 L33.6 48.6 L29.4 49.8 L25 38.2 Z" fill="#2f8f5b" />
    <path d="M28.2 41.2 L31.6 40.2 M29.8 44.6 L33 43.6" stroke="#fff" strokeWidth="1.1" opacity="0.85" />
    <path d="M29.6 49.6 l-0.2 2.2 M31.2 49.2 l0 2.3 M32.8 48.8 l0.2 2.2" stroke="#2f8f5b" strokeWidth="0.9" strokeLinecap="round" />
    <path d="M2.6 30.4 Q20 41.4 37.4 30.4 L36.6 36.2 Q20 46.6 3.6 36.2 Z" fill="#2f8f5b" />
    {[8, 14, 20, 26, 32].map((x) => {
      const y = 33.6 + 4.4 * (1 - ((x - 20) / 17) ** 2)
      return <path key={x} d={`M${x} ${y - 2.6} l0.3 4.6`} stroke="#fff" strokeWidth="1.3" opacity="0.85" />
    })}
    <path d="M5 32.4 Q20 41.6 35 32.4" stroke="#56b07d" strokeWidth="0.9" fill="none" opacity="0.8" strokeLinecap="round" />
    <circle cx="27.4" cy="37.2" r="2.4" fill="#267a4c" />
  </svg>
)

/** 카드 바깥(감싼 틀 맨 앞) — 윗변 눈 + 눈사람 모자·목도리 + 말풍선. 카드(isolation) 위에 서야 눈 앞에 모자가 보인다 */
export const ComposerXmasOuter = () => (
  <>
    <XmasDefs />
    <SnowLedge rich radius={16} height={8} seed={13} glints={2} />
    <span className="hx-head">
      <Scarf />
      <HeadHat size={40} />
    </span>
    <span className="hx-bubble" aria-hidden>
      <span>Merry Christmas!</span>
    </span>
  </>
)

/** 카드 판 안 맨 뒤 — 아주 옅게 내리는 눈 */
export const ComposerXmasCardBack = () => (
  <span className="hx-snow" aria-hidden>
    <CardSnow amount={0.22} />
  </span>
)
