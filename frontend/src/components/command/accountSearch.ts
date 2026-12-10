// 내 정보(/account)·의견 보내기(/feedback) 검색 말 — ⌘K 팔레트(commandIndex)와 PC 전체 메뉴 검색(NavigationMenu)이
// 같이 읽는다. 두 화면은 메뉴 카탈로그에 없어서, 예전엔 "닉네임"·"비밀번호"·"카카오"로 찾으면 아무것도 안 나왔다.
// 성도들은 프로필 → 사진 → '이름 바꾸기'를 거쳐야 그 화면이 있는 줄 알았다. 무거운 import 없이 둔다(헤더 청크).

export const ACCOUNT_KEYWORDS = [
  '내정보', '내 계정', '계정', '계정설정', '설정',
  '닉네임', '별명', '이름변경', '이름 바꾸기', '이름수정',
  '비밀번호', '비번', '패스워드', '암호',
  '카카오', '카톡', '카카오톡', '카카오로그인', '카카오 연결',
  '아이디', '프로필사진', '프사', '로그아웃',
  'account', 'password', 'nickname', 'kakao', 'settings', 'logout',
]

export const FEEDBACK_KEYWORDS = [
  '의견', '의견보내기', '건의', '불편', '오류', '에러', '버그', '문의', '고쳐',
  'feedback', 'bug', 'report',
]

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 질의가 키워드에 걸리는지 — 한 글자는 오탐이 많아("비"→비전) 키워드와 똑같을 때만 */
export const matchesKeywords = (keywords: string[], query: string): boolean => {
  const q = norm(query)
  if (!q) return false
  return keywords.some((k) => {
    const nk = norm(k)
    return q.length < 2 ? nk === q : nk.includes(q) || q.includes(nk)
  })
}
