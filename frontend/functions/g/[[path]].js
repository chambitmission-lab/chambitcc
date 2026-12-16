// Cloudflare Pages Function — /g/* 기도방 초대 쪽지 공유 링크.
// 사람/크롤러 분기는 _lib/shareEntry.js 한 곳 — 크롤러·card.jpg 는 백엔드(group_invite_share.py)로,
// 사람은 앱 셸을 바로 받고 src/utils/shareEntry.ts 가 #/groups/note/{token}?pick=N 으로 바꿔 읽는다.
// /g/{token}/2·3 은 카톡 쪽지 카드의 [콜]·[무조건] 버튼 — 도착 화면이 그 칸에 체크를 긋는다.
import { handleShareEntry } from '../_lib/shareEntry.js'

/** 사람이 열 주소 — /g/{token} 과 /g/{token}/{1~3} 만. card.jpg 등 나머지는 전부 백엔드로 */
const SHARE_PATH = /^\/g\/([A-Za-z0-9_-]{8,24})(?:\/([1-3]))?\/?$/

export async function onRequest(context) {
  const url = new URL(context.request.url)
  const match = SHARE_PATH.exec(url.pathname)
  const deepLink = match ? `${url.origin}/#/groups/note/${match[1]}${match[2] ? `?pick=${match[2]}` : ''}` : null
  return handleShareEntry(context, deepLink, {
    title: '부천참빛교회 기도방',
    heading: '참빛교회 기도방',
    description: '친구가 보낸 기도방 초대 쪽지가 도착했어요.',
  })
}
