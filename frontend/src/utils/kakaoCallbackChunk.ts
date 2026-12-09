// 카카오 콜백 화면 청크 로더 — 라우트 lazy 와 main.tsx 의 선요청이 같은 import() 를 공유한다 (homeChunk 와 같은 방식).
// 카카오에서 돌아온 주소면 React 가 그려지기를 기다리지 않고 바로 받기 시작해 폭포수 한 단을 없앤다.
export const loadKakaoCallback = () => import('../pages/Auth/KakaoCallback')
