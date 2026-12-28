// 성경 라디오 장면 하나 보내기 — 짧은 주소 /r/<토막 열쇠>. 받은 사람은 라디오가 그 장면으로 열린다.
// 미리보기 카드는 Pages Function(functions/r/[[path]].js)이 radioScenes.js 를 보고 바로 만든다(백엔드를 거치지 않는다).
import { kakaoShareFeed } from '../../../utils/kakaoShare'
import { shareKakaoOrUrl, shareUrl } from '../../../utils/shareLink'
import { isLocalHost, SHARE_ORIGIN } from '../../../utils/shareOrigin'
import { RADIO_SERIES, type ChannelId, type RadioTrack } from './catalog'
import { cardOf, posterOf, shareArtOf } from './posters'
import type { RadioStart } from './useRadio'

export const sceneCard = (track: RadioTrack) => ({
  title: posterOf(track).hook.join(' '),
  description: track.title + ' · ' + track.ref,
  image: shareArtOf(track),
})

const sceneUrl = (track: RadioTrack) => `${SHARE_ORIGIN}/r/${track.key}`

/** 공유 시트(없으면 클립보드)로 주소만 보낸다. 로컬엔 /r/* 가 없어 해시 주소로 */
export const shareSceneLink = (track: RadioTrack) =>
  shareUrl(isLocalHost() ? `${window.location.origin}/#/bible/radio?scene=${track.key}` : sceneUrl(track), {
    copied: '장면 링크를 복사했어요. 카톡에 붙여넣어 보내 주세요',
    failed: '보내기에 실패했어요',
  })

/** 카톡 카드 그림(궁금한 한 줄이 그림 안에 있다). 무거운 장면은 양이 외치지 않고 단추 말도 점잖다 */
export const CARD_SIZE = { width: 720, height: 823 }
export const kakaoCard = (track: RadioTrack) => {
  const { name, quiet } = cardOf(track)
  return { image: `/images/radio-card/${name}.jpg`, button: quiet ? '이 장면 듣기' : '무슨 일인데?' }
}

/** 카카오톡으로 — 확성기 양이 궁금한 한 줄을 외치는 카드 */
export const shareSceneKakao = async (track: RadioTrack) => {
  const card = kakaoCard(track)
  const link = sceneUrl(track)
  const sent = await kakaoShareFeed({
    title: track.title,
    description: track.ref,
    imageUrl: SHARE_ORIGIN + card.image,
    imageWidth: CARD_SIZE.width,
    imageHeight: CARD_SIZE.height,
    link,
    buttons: [{ title: card.button, link }],
  })
  if (!sent) await shareKakaoOrUrl(link, () => shareSceneLink(track))
}

/** 라디오로 돌아올 주소 — 본문을 읽으러 갈 때 듣던 채널(in)까지 적어 둔다 */
export const radioReturnPath = (key: string, channel: string) => `/bible/radio?scene=${key}&in=${channel}`

/** 이 토막의 성경 본문 — 첫 절로 간다. 본문 화면에 '라디오로 돌아가기'가 보인다 */
export const readPath = (track: RadioTrack, channel: ChannelId) =>
  `/bible/${track.book}/${track.chapter}?${track.range ? `verse=${track.range[0]}&` : ''}from=radio&scene=${track.key}&in=${channel}`

/** 주소에 적힌 장면 — 받은 링크(scene)이거나 본문을 읽고 돌아온 것(scene + in). 모르는 열쇠면 null */
export const sceneStart = (search: string): RadioStart | null => {
  const q = new URLSearchParams(search)
  const key = q.get('scene')
  const series = key ? RADIO_SERIES.find((s) => s.tracks.some((t) => t.key === key)) : undefined
  if (!key || !series) return null
  if (!q.has('in')) return { key, why: '이 장면을 받으셨어요', channel: series.channel }
  return { key, why: '보시던 장면부터 이어 들려드려요', channel: q.get('in') === 'today' ? 'today' : series.channel, resumed: true }
}
