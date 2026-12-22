// 사진 파일에서 찍은 날짜 읽기 (Single Responsibility: JPEG EXIF DateTimeOriginal → 'YYYY-MM-DD')
// 날짜 하나만 필요해 EXIF 라이브러리를 들이지 않는다. 못 읽으면 null — 호출부가 오늘 날짜를 쓴다.

const EXIF_IFD = 0x8769
const DATE_TIME_ORIGINAL = 0x9003
/** EXIF 는 파일 맨 앞에 있어 앞부분만 읽으면 된다 */
const HEAD_BYTES = 256 * 1024

const readTiffDate = (view: DataView, tiff: number): string | null => {
  const le = view.getUint16(tiff) === 0x4949
  const findEntry = (ifd: number, tag: number): number | null => {
    const count = view.getUint16(ifd, le)
    for (let i = 0; i < count; i++) {
      const entry = ifd + 2 + i * 12
      if (view.getUint16(entry, le) === tag) return entry
    }
    return null
  }
  const pointer = findEntry(tiff + view.getUint32(tiff + 4, le), EXIF_IFD)
  if (pointer === null) return null
  const entry = findEntry(tiff + view.getUint32(pointer + 8, le), DATE_TIME_ORIGINAL)
  if (entry === null) return null
  const start = tiff + view.getUint32(entry + 8, le)
  let text = ''
  for (let i = 0; i < 10; i++) text += String.fromCharCode(view.getUint8(start + i))
  const [, y, m, d] = /^(\d{4}):(\d{2}):(\d{2})$/.exec(text) ?? []
  const valid = Number(y) >= 1950 && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31
  return valid ? `${y}-${m}-${d}` : null
}

export const parseCaptureDate = (buffer: ArrayBuffer): string | null => {
  const view = new DataView(buffer)
  try {
    if (view.getUint16(0) !== 0xffd8) return null
    let offset = 2
    while (offset + 10 < view.byteLength) {
      const marker = view.getUint16(offset)
      if (marker >> 8 !== 0xff || marker === 0xffda) return null
      // APP1 이고 'Exif' 로 시작하면 그 뒤 6바이트부터가 TIFF 머리
      if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966) return readTiffDate(view, offset + 10)
      offset += 2 + view.getUint16(offset + 2)
    }
  } catch {
    /* 잘리거나 깨진 EXIF */
  }
  return null
}

/** 고른 사진 중 날짜가 남아 있는 첫 사진의 찍은 날. 카메라 시계가 틀려 미래면 버린다 */
export const findCaptureDate = async (files: File[], today: string): Promise<string | null> => {
  for (const file of files) {
    const date = await file
      .slice(0, HEAD_BYTES)
      .arrayBuffer()
      .then(parseCaptureDate)
      .catch(() => null)
    if (date && date <= today) return date
  }
  return null
}
