/**
 * 참비 화면에선 이모지를 쓰지 않는다(2026-12-10 "이모티콘 다 없애자").
 * 백엔드 문구·메뉴 라벨에 섞여 오는 이모지는 그리는 자리에서 떼어 낸다 — 데이터(질문 value·제목 판별)는 그대로 둔다.
 * ©·®·™ 같은 글자 기호는 남긴다.
 */
const EMOJI =
  /(?![©®™])[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]\u{FE0F}?(?:\u{200D}[\p{Extended_Pictographic}]\u{FE0F}?)*|[\u{FE0F}\u{20E3}]/gu

export const stripEmoji = (text: string) =>
  text
    .replace(EMOJI, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([.,!?])/g, '$1')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .trim()
