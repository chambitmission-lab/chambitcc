// Cloudflare Pages Function — /r/* 성경 라디오 장면 하나 보내기 링크.
//
// /b/ 말씀 링크와 같은 갈래지만 백엔드에 묻지 않는다 — 장면은 앱에 적힌 편성표라, 크롤러에게도 여기서 바로
// 그림·한 줄 카드를 준다(표는 radioShare.test.ts 가 만들고, 그림은 public/images/radio-share).
// 사람은 앱 셸을 바로 받고 src/utils/shareEntry.ts 가 #/bible/radio?scene=… 로 바꿔 읽는다.
import { handleShareEntry } from '../_lib/shareEntry.js'
import SCENES from '../_lib/radioScenes.js'

const SHARE_PATH = /^\/r\/([a-z0-9_]{3,32})\/?$/

export async function onRequest(context) {
  const url = new URL(context.request.url)
  const key = SHARE_PATH.exec(url.pathname)?.[1]
  const scene = key && Object.hasOwn(SCENES, key) ? SCENES[key] : null
  const [title, description, art] = scene ?? ['참빛교회 성경 라디오', '켜면 성경 이야기를 한 장면씩 들려드려요', 's-lost']
  return handleShareEntry(context, `${url.origin}/#/bible/radio${scene ? `?scene=${key}` : ''}`, {
    title,
    heading: '참빛교회 성경 라디오',
    description,
    image: `/images/radio-share/${art}.jpg`,
  })
}
