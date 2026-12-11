# 참빛교회 웹사이트 (프론트엔드)

참빛교회 웹사이트의 프론트엔드 저장소입니다. 백엔드(FastAPI)는 별도 저장소에서 관리합니다.

## 저장소 구조

```
chambitcc-main/
├── frontend/                    # React + Vite + TypeScript + Tailwind CSS
│   ├── src/                     # 앱 코드
│   ├── public/                  # 정적 파일 (sw.js, 이미지, 서체)
│   ├── functions/               # Cloudflare Pages Functions (공유 링크·R2 프록시)
│   ├── scripts/                 # 빌드·생성 스크립트 (SEO 프리렌더, 아이콘·서체 서브셋 등)
│   └── docs/                    # 삽화 생성 프롬프트와 후처리 스크립트
├── workers/cloudtype-keepalive/ # 백엔드 깨우기 Cloudflare Worker (5분 간격)
├── .github/workflows/           # 백엔드 깨우기 보조 워크플로
└── samples/                     # 업로드 양식 견본
```

## 기술 스택

- React 19, TypeScript, Vite 7
- Tailwind CSS 3
- React Router 7 (HashRouter)
- TanStack Query (서버 상태 + persist)
- Vitest, ESLint

## 실행

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

라우터가 HashRouter라 로컬에서 화면을 열 때는 `http://localhost:5173/#/경로` 형태로 엽니다.

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 (`.env.development` 사용) |
| `npm run build` | 타입체크 + 빌드 + SEO 프리렌더 (`.env.production` 사용) |
| `npm run test` | Vitest 단위 테스트 |
| `npm run lint` | ESLint |

타입체크만 할 때는 `npx tsc -p tsconfig.app.json --noEmit` 을 씁니다.

## 배포

- 프론트엔드: Cloudflare Pages (main 푸시 시 자동 배포, chambitcc.kro.kr)
- 백엔드: 클라우드타입 (별도 저장소)
- 데이터베이스: 클라우드타입 MariaDB

## 라이선스

MIT License
