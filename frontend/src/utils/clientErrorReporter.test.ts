import { describe as group, expect, it } from 'vitest'
import { classify, currentPagePath, describe, isNoise, scrubText } from './clientErrorReporter'

group('clientErrorReporter', () => {
  it('해시 라우터 주소에서 화면 경로만, 쿼리는 tab 만 남긴다', () => {
    expect(currentPagePath('#/bible?book=gen&q=비밀', '/')).toBe('/bible')
    expect(currentPagePath('#/news?tab=bulletin&id=3', '/')).toBe('/news?tab=bulletin')
    expect(currentPagePath('', '/')).toBe('/')
  })

  it('이메일·전화번호 같은 긴 숫자를 가린다', () => {
    expect(scrubText('user kim@chambit.kr not found')).toBe('user [email] not found')
    expect(scrubText('phone 010-1234-5678 invalid')).toBe('phone [number] invalid')
    expect(scrubText('index 12 out of range')).toBe('index 12 out of range')
  })

  it('앱이 고칠 수 없는 잡음은 거른다', () => {
    expect(isNoise('ResizeObserver loop completed with undelivered notifications.', null)).toBe(true)
    expect(isNoise('Script error.', null)).toBe(true)
    expect(isNoise('TypeError: Failed to fetch', null)).toBe(true)
    expect(isNoise('Load failed', null)).toBe(true)
    expect(isNoise('x is not a function', 'at foo (chrome-extension://abc/content.js:1:1)')).toBe(true)
    expect(isNoise("Cannot read properties of undefined (reading 'verses')", null)).toBe(false)
  })

  it('청크 로드 실패를 알아본다', () => {
    expect(classify('promise', 'TypeError: Failed to fetch dynamically imported module: https://x/assets/Bible-abc.js')).toBe('chunk')
    expect(classify('promise', 'Importing a module script failed.')).toBe('chunk')
    expect(classify('runtime', 'x is undefined')).toBe('runtime')
  })

  it('무엇이 던져져도 메시지를 꺼낸다', () => {
    expect(describe(new TypeError('bad')).message).toBe('TypeError: bad')
    expect(describe(new Error('plain')).message).toBe('plain')
    expect(describe('just text').message).toBe('just text')
    expect(describe({ code: 1 }).message).toBe('{"code":1}')
  })
})
