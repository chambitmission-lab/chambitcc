import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync, existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BETA, IS_BETA, SITE_MODE, ICON_VERSION } from './src/config/site.mjs'
import { betaSource } from './src/config/betaWording.mjs'

// SEO 단일 출처(src/seo/publicPages.json)의 JSON-LD 를 index.html 의 자리표시자에 심는다.
// 프리렌더 정적 페이지(scripts/prerender-seo.mjs)와 같은 객체를 써서 두 곳이 어긋나지 않는다.
const seoFile = IS_BETA ? './src/seo/publicPages.beta.json' : './src/seo/publicPages.json'
const seo = JSON.parse(readFileSync(new URL(seoFile, import.meta.url), 'utf8'))

// ── 베타 모드(src/config/site.mjs) ──────────────────────────────────────
// 소스·index.html·public/ 원본은 교회 홈페이지 그대로 두고, 베타일 때만 빌드가 겉을 갈아입힌다.
const BETA_PUBLIC = fileURLToPath(new URL('./public-beta', import.meta.url))

/** index.html 의 교회 메타를 베타 것으로 — 자리를 못 찾으면 조용히 넘어가지 않고 빌드를 멈춘다 */
const betaIndexHtml = (html: string): string => {
  const swap = (out: string, from: RegExp, to: string) => {
    if (!from.test(out)) throw new Error(`[beta] index.html 에서 찾지 못했어요: ${from}`)
    return out.replace(from, () => to)
  }
  const meta = (out: string, attr: 'name' | 'property', key: string, value: string) =>
    swap(out, new RegExp(`<meta ${attr}="${key}" content="[^"]*" />`), `<meta ${attr}="${key}" content="${value}" />`)
  const image = seo.site.origin + seo.site.ogImage

  let out = swap(html, /<title>[^<]*<\/title>/, `<title>${BETA.title}</title>`)
  out = meta(out, 'name', 'description', BETA.description)
  out = meta(out, 'name', 'keywords', seo.site.keywords)
  out = meta(out, 'name', 'author', BETA.name)
  out = meta(out, 'name', 'apple-mobile-web-app-title', BETA.name)
  out = meta(out, 'property', 'og:site_name', BETA.name)
  out = meta(out, 'property', 'og:title', BETA.title)
  out = meta(out, 'property', 'og:description', BETA.description)
  out = meta(out, 'property', 'og:image', image)
  out = meta(out, 'property', 'og:image:alt', `${BETA.name} — ${BETA.tagline}`)
  out = meta(out, 'name', 'twitter:title', BETA.title)
  out = meta(out, 'name', 'twitter:description', BETA.description)
  out = meta(out, 'name', 'twitter:image', image)
  // 예전 방문자의 서비스 워커가 옛 설치 정보(교회 이름·로고)를 주지 않게 새 주소로 부른다
  for (const path of ['/favicon.ico', '/favicon-16.png', '/favicon-32.png', '/favicon-48.png', '/pwa-192x192.png', '/manifest.webmanifest'])
    out = swap(out, new RegExp(`href="${path.replace(/\./g, '\\.')}"`), `href="${path}${ICON_VERSION}"`)
  const links = seo.pages.map((p: { path: string; title: string }) => `<li><a href="${p.path}">${p.title}</a></li>`).join('')
  out = swap(
    out,
    /<main style="([^"]*)">[\s\S]*?<\/main>/,
    `<main style="max-width:720px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.7"><h1>${BETA.name}</h1><p>${BETA.description}</p><ul>${links}</ul><p>자바스크립트를 켜면 모든 기능을 쓸 수 있어요.</p></main>`,
  )
  // 남은 주석의 교회 이름·주소까지 내보내지 않는다
  return out.replace(/<!--(?!SEO_JSONLD)[\s\S]*?-->/g, '')
}

const betaPlugin = (): Plugin => ({
  name: 'beta-wording',
  enforce: 'pre',
  transform(code, id) {
    const next = betaSource(id, code)
    return next === null ? null : { code: next, map: null }
  },
  transformIndexHtml: { order: 'pre', handler: betaIndexHtml },
  // dev 서버 — public/ 보다 public-beta/ 를 먼저 본다
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const path = decodeURIComponent((req.url ?? '').split('?')[0])
      const target = join(BETA_PUBLIC, path)
      if (path !== '/' && !path.includes('..') && existsSync(target) && statSync(target).isFile()) {
        req.url = `/@fs${target}`
      }
      next()
    })
  },
  // 빌드 — 같은 이름으로 덮는다(아이콘·공유 그림·매니페스트). 이름이 같아 sw.js·알림 아이콘도 따라온다
  closeBundle() {
    const dist = fileURLToPath(new URL('./dist', import.meta.url))
    if (existsSync(dist)) cpSync(BETA_PUBLIC, dist, { recursive: true })
  },
})

// 빌드마다 고유한 버전 문자열.
// 설치형 PWA는 강력 새로고침이 없어 옛 번들이 며칠씩 살아남을 수 있다.
// 번들에는 __APP_VERSION__ 으로 심고, dist 에는 version.json 으로 내보내서
// 앱이 스스로 "서버의 최신 빌드 == 지금 실행 중인 빌드" 를 비교할 수 있게 한다.
const appVersion = Date.now().toString()

// https://vite.dev/config/
// Cloudflare Pages 배포: 루트 도메인에서 서빙하므로 base는 기본값 '/'.
export default defineConfig(({ command }) => ({
  plugins: [
    ...(IS_BETA ? [betaPlugin()] : []),
    react(),
    {
      name: 'inject-seo-jsonld',
      transformIndexHtml(html) {
        return html.replace('<!--SEO_JSONLD-->', JSON.stringify(seo.jsonLd))
      },
    },
    // VitePWA 제거 - 푸시 알림 충돌 방지
    // 수동 Service Worker (public/sw.js) 사용
    {
      name: 'emit-version-json',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version: appVersion }),
        })
      },
    },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __SITE_MODE__: JSON.stringify(SITE_MODE),
  },
  // 프로덕션 빌드에서만 console.log/debug 제거 (warn/error 는 유지).
  // 핫패스(기도 작성 키 입력, 성경 장 로드 등)의 로그가 사용자 콘솔에
  // 개인 기도문까지 노출하던 것을 소스 수정 없이 일괄 차단한다.
  esbuild: command === 'build' ? { pure: ['console.log', 'console.debug'] } : undefined,
  build: {
    rollupOptions: {
      output: {
        // 주의: experimentalMinChunkSize 로 조각 청크(아이콘 하나짜리 3KB 미만 120여 개)를
        // 합치는 실험은 되돌렸다 — Rollup 이 lazy 라우트 전용 조각까지 "항상 로드되는" 엔트리에
        // 합쳐 엔트리가 390→488KB(gz 126→159KB) 로 불었다. 요청 수보다 첫 로드 바이트가 우선.
        // npm 업데이트 때만 바뀌는 프레임워크 코드를 vendor 청크로 고정.
        // 앱 코드만 바뀌는 평소 배포에서는 vendor 해시가 그대로 유지되어
        // 재방문 사용자가 메인 청크의 앱 코드 부분만 다시 받는다.
        // 주의: 여기 나열된 패키지는 전부 eager 진입 코드가 이미 정적 import하는
        // 것들이어야 한다 — lazy 전용 패키지(framer-motion, d3, recharts 등)를
        // 넣으면 첫 로드에 강제 포함되므로 금지.
        manualChunks(id) {
          if (
            /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@tanstack)[\\/]/.test(
              id,
            )
          ) {
            return 'vendor'
          }
        },
      },
    },
  },
}))
