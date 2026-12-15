// 방의 얼굴 고르기 — 선 아이콘 10개 + 맨 끝 '사진' 칸 (2026-12-15)
// 사진은 선택이다. 고르면 동그랗게 자르는 화면이 뜨고, 아이콘을 다시 누르면 사진은 빠진다.
// 업로드는 여기서 하지 않는다 — 방 만들기/설정 저장 때 부모가 blob 을 올린다.
import { useEffect, useRef, useState } from 'react'
import type { GroupVisibility } from '../../../types/prayer'
import { GroupGlyph } from '../GroupIcons'
import GroupPhotoCropper from './GroupPhotoCropper'
import { GROUP_ICON_OPTIONS, NO_PHOTO, type FacePhoto } from './groupFace'

interface Props {
  icon: string
  onIconChange: (icon: string) => void
  photo: FacePhoto
  onPhotoChange: (photo: FacePhoto) => void
  visibility: GroupVisibility
}

const GroupFacePicker = ({ icon, onIconChange, photo, onPhotoChange, visibility }: Props) => {
  const fileRef = useRef<HTMLInputElement>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)

  // 새로 고른 사진의 blob 주소는 바뀌거나 사라질 때 돌려준다
  useEffect(() => {
    const url = photo.blob ? photo.url : null
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [photo])

  const hasPhoto = !!photo.url

  const pickIcon = (opt: string) => {
    onIconChange(opt)
    if (hasPhoto) onPhotoChange(NO_PHOTO)
  }

  return (
    <>
      <div className="gs-icons is-with-photo">
        {GROUP_ICON_OPTIONS.map((opt) => {
          const on = !hasPhoto && icon === opt
          return (
            <button key={opt} type="button" onClick={() => pickIcon(opt)} className={on ? 'is-on' : ''} aria-pressed={on}>
              <GroupGlyph emoji={opt} size={24} />
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={`gs-photo-pick${hasPhoto ? ' is-on' : ''}`}
          aria-pressed={hasPhoto}
          aria-label={hasPhoto ? '사진 바꾸기' : '사진으로 방의 얼굴 만들기'}
        >
          {hasPhoto ? (
            <img src={photo.url!} alt="" />
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="15" rx="3" />
                <circle cx="12" cy="12.5" r="3.5" />
                <path d="M8 5l1.5-2h5L16 5" />
              </svg>
              <span>사진</span>
            </>
          )}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) setCropFile(f)
        }}
      />
      {hasPhoto ? (
        <p className="gs-hint">
          사진을 다시 누르면 바꿀 수 있고, 아이콘을 누르면 사진은 빠져요
          {visibility !== 'private' && (
            <>
              <br />
              <b>얼굴이 나온 사진은 둘러보기에서 누구나 볼 수 있어요</b>
            </>
          )}
        </p>
      ) : (
        <p className="gs-hint">우리 모임 사진으로 방의 얼굴을 만들 수도 있어요</p>
      )}

      {cropFile && (
        <GroupPhotoCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(blob) => {
            setCropFile(null)
            onPhotoChange({ url: URL.createObjectURL(blob), blob })
          }}
        />
      )}
    </>
  )
}

export default GroupFacePicker
