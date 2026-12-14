// 설치 제안(PWA) — "언제, 왜 지금 설치하면 좋은지"를 화면이 한 줄로 알려 주는 창구.
// 화면은 방금 일어난 일(reason)만 말하고, 띄울지·언제 띄울지·얼마나 쉬어 갈지는
// InstallNudgeHost 가 정한다. 그래서 호출부는 설치 가능 여부를 몰라도 된다.
import { canGuideIOSInstall, isPWAInstallable, isStandalonePWA } from './pwa'
import { safeSessionStorage } from './safeStorage'

/** 설치를 권하는 맥락 — 문구는 components/common/installNudge/copy.ts */
export type InstallReason = 'alarm' | 'prayer' | 'reading' | 'bulletin' | 'general'

export interface InstallNudgeDetail {
  reason: InstallReason
  /** 말풍선을 건너뛰고 안내 시트를 바로 연다 — 사용자가 방금 알림을 켜려다 막힌 경우처럼 답이 급할 때만 */
  sheet?: boolean
}

export const INSTALL_NUDGE_EVENT = 'chambit:install-nudge'

/** 지금 이 브라우저에서 설치를 권할 수 있는가 (설치 프롬프트가 준비됐거나, iOS 손 안내가 가능) */
export const canOfferInstall = (): boolean =>
  !isStandalonePWA() && (isPWAInstallable() || canGuideIOSInstall())

/* 브라우저의 설치 신호(beforeinstallprompt)는 페이지를 얼마간 쓴 뒤에야 온다. 그 전에 들어온 제안을
   버리면 "같은 일을 해도 어떤 날은 뜨고 어떤 날은 안 뜨는" 일이 생겨서, 하나 기억해 뒀다가
   신호가 오면(pwa-installable) InstallNudgeHost 가 꺼내 쓴다. */
let pending: { reason: InstallReason; at: number } | null = null
/** 이보다 오래 묵은 계기는 맥락이 지나갔으니 일반 문구로 권한다 */
const PENDING_FRESH_MS = 60_000

/** 신호를 기다리던 제안을 꺼낸다 (한 번 꺼내면 비워진다) */
export const takePendingInstallNudge = (): InstallReason | null => {
  const p = pending
  pending = null
  if (!p) return null
  return Date.now() - p.at <= PENDING_FRESH_MS ? p.reason : 'general'
}

/** 설치 제안 요청. 권할 수 없는 환경이면 아무 일도 없다 — 바로 시트를 열었는지는 반환값으로 안다 */
export const requestInstallNudge = (reason: InstallReason, opts?: { sheet?: boolean }): boolean => {
  if (!canOfferInstall()) {
    // 아직 신호가 없을 뿐일 수 있다 — 말풍선 제안만 기억한다(맥락 있는 계기가 일반 제안에 덮이지 않게)
    if (!opts?.sheet && !isStandalonePWA() && !(pending && reason === 'general')) {
      pending = { reason, at: Date.now() }
    }
    return false
  }
  window.dispatchEvent(
    new CustomEvent<InstallNudgeDetail>(INSTALL_NUDGE_EVENT, { detail: { reason, sheet: opts?.sheet } }),
  )
  return true
}

/** 사용자가 직접 고른 "홈 화면에 두기" — 설치 신호가 없는 브라우저여도 시트를 열어 방법을 안내한다 */
export const openInstallSheet = (reason: InstallReason = 'general'): boolean => {
  if (isStandalonePWA()) return false
  window.dispatchEvent(
    new CustomEvent<InstallNudgeDetail>(INSTALL_NUDGE_EVENT, { detail: { reason, sheet: true } }),
  )
  return true
}

/* 말씀 읽기 — 절 하나마다 권하면 방해라, 한 방문에서 몇 절 읽어 "읽는 중"이 분명해졌을 때 한 번만 */
const READ_COUNT_KEY = 'chambit:install-read-count'
const READ_THRESHOLD = 5

export const noteVerseReadForInstall = (): void => {
  const n = (Number(safeSessionStorage.get(READ_COUNT_KEY)) || 0) + 1
  safeSessionStorage.set(READ_COUNT_KEY, String(n))
  if (n === READ_THRESHOLD) requestInstallNudge('reading')
}
