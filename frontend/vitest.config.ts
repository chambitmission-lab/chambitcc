import { defineConfig } from 'vitest/config'

// vite.config.ts 와 분리 — SEO 주입·version.json 같은 빌드 플러그인을 테스트가 끌지 않도록.
// TZ 를 일부러 서울이 아닌 곳으로 두어, 서울 고정 포매터가 기기 타임존과 무관함을 테스트가 보장한다.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // 기존 테스트는 원래(교회) 모드를 검증한다 — 베타 규칙은 config/site.test.ts 가 따로 본다
    env: { TZ: 'America/Los_Angeles', SITE_MODE: 'church' },
  },
})
