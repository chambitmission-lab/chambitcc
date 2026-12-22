import { describe, expect, it } from 'vitest'
import { findCaptureDate, parseCaptureDate } from './captureDate'

/** 찍은 날짜만 든 가장 작은 JPEG 머리 */
const jpeg = (date: string, le: boolean): ArrayBuffer => {
  const buffer = new ArrayBuffer(100)
  const v = new DataView(buffer)
  const tiff = 12
  v.setUint16(0, 0xffd8)
  v.setUint16(2, 0xffe1)
  v.setUint16(4, 90)
  v.setUint32(6, 0x45786966)
  v.setUint16(tiff, le ? 0x4949 : 0x4d4d)
  v.setUint16(tiff + 2, 42, le)
  v.setUint32(tiff + 4, 8, le)
  const entry = (ifd: number, tag: number, value: number) => {
    v.setUint16(ifd, 1, le)
    v.setUint16(ifd + 2, tag, le)
    v.setUint32(ifd + 10, value, le)
  }
  entry(tiff + 8, 0x8769, 30)
  entry(tiff + 30, 0x9003, 50)
  Array.from(date).forEach((c, i) => v.setUint8(tiff + 50 + i, c.charCodeAt(0)))
  return buffer
}

describe('사진 찍은 날짜', () => {
  it('두 가지 바이트 순서를 모두 읽는다', () => {
    expect(parseCaptureDate(jpeg('2017:09:05 22:33:00', true))).toBe('2017-09-05')
    expect(parseCaptureDate(jpeg('2017:09:05 22:33:00', false))).toBe('2017-09-05')
  })

  it('날짜가 비었거나 JPEG 가 아니거나 잘렸으면 null', () => {
    expect(parseCaptureDate(jpeg('0000:00:00 00:00:00', true))).toBeNull()
    expect(parseCaptureDate(new ArrayBuffer(40))).toBeNull()
    expect(parseCaptureDate(jpeg('2017:09:05 22:33:00', true).slice(0, 50))).toBeNull()
  })

  it('미래 날짜와 날짜 없는 사진은 건너뛴다', async () => {
    const files = [new ArrayBuffer(4), jpeg('2030:01:01 00:00:00', true), jpeg('2020:03:04 00:00:00', true)].map(
      (b) => new Blob([b]) as File,
    )
    expect(await findCaptureDate(files, '2026-12-22')).toBe('2020-03-04')
  })
})
