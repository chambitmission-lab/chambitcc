// 방의 얼굴 고르기 공용 값 (GroupFacePicker · 만들기 모달 · 설정 시트)

export const GROUP_ICON_OPTIONS = ['🙏', '⛪', '✝️', '🎵', '📖', '💒', '👥', '🕊️', '🌟', '❤️']

/** 지금 보이는 사진 — url 은 화면용(기존 R2 주소 또는 새 사진의 blob 주소), blob 은 새로 고른 사진일 때만 */
export interface FacePhoto {
  url: string | null
  blob: Blob | null
}

export const NO_PHOTO: FacePhoto = { url: null, blob: null }
