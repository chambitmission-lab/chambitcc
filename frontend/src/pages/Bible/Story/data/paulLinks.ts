// 생성 파일 — 손으로 고치지 않는다. paul.ts 를 고친 뒤 `npm run gen:story-toc`.
// 바울 서신(책 번호)·지도 여정(id) → 그 시기를 다룬 특별편 '바울의 길' 화.

export interface PaulEpisodeLink {
  episodeId: string
  /** 특별편 안에서 몇 번째 편인지 (1부터) */
  no: number
  title: string
  period: string
}

export const PAUL_BY_LETTER: Record<number, PaulEpisodeLink & { note: string }> = {
  48: { episodeId: "paul-first", no: 4, title: "돌에 맞고 다시 일어난 길", period: "주후 46~49년 무렵", note: "이 여행에서 세운 갈라디아 지방 교회들에게 보낸 편지로 보는 견해가 많아요" },
  52: { episodeId: "paul-europe", no: 5, title: "마게도냐로 건너오라", period: "주후 49~52년 무렵", note: "고린도에서, 쫓겨나듯 떠나온 데살로니가 교회를 걱정하며" },
  53: { episodeId: "paul-europe", no: 5, title: "마게도냐로 건너오라", period: "주후 49~52년 무렵", note: "고린도에서, 주님이 다시 오실 날을 오해한 성도들에게" },
  46: { episodeId: "paul-ephesus", no: 6, title: "에베소의 삼 년, 눈물로 쓴 편지", period: "주후 53~57년 무렵", note: "에베소에서, 분쟁하던 고린도 교회에게" },
  47: { episodeId: "paul-ephesus", no: 6, title: "에베소의 삼 년, 눈물로 쓴 편지", period: "주후 53~57년 무렵", note: "마게도냐에서, 상처 난 관계를 다시 이으며" },
  45: { episodeId: "paul-ephesus", no: 6, title: "에베소의 삼 년, 눈물로 쓴 편지", period: "주후 53~57년 무렵", note: "고린도에서, 아직 가 보지 못한 로마 교회에게" },
  49: { episodeId: "paul-chains", no: 7, title: "사슬에 묶인 증인", period: "주후 57~62년 무렵", note: "그리스도 안에서 하나 된 교회의 큰 그림" },
  50: { episodeId: "paul-chains", no: 7, title: "사슬에 묶인 증인", period: "주후 57~62년 무렵", note: "감옥에서 가장 많이 \"기뻐하라\"고 쓴 편지" },
  51: { episodeId: "paul-chains", no: 7, title: "사슬에 묶인 증인", period: "주후 57~62년 무렵", note: "만물보다 먼저 계시고 만물의 으뜸이신 그리스도" },
  57: { episodeId: "paul-chains", no: 7, title: "사슬에 묶인 증인", period: "주후 57~62년 무렵", note: "도망친 종 오네시모를 형제로 받아 달라는 부탁" },
  54: { episodeId: "paul-finish", no: 8, title: "달려갈 길을 마치고", period: "주후 62~67년 무렵", note: "에베소에 남은 디모데에게, 교회를 돌보는 법" },
  56: { episodeId: "paul-finish", no: 8, title: "달려갈 길을 마치고", period: "주후 62~67년 무렵", note: "그레데 섬의 디도에게, 바른 교훈과 선한 일" },
  55: { episodeId: "paul-finish", no: 8, title: "달려갈 길을 마치고", period: "주후 62~67년 무렵", note: "마지막 편지, \"너는 어서 속히 내게로 오라\"" },
}

export const PAUL_BY_JOURNEY: Record<string, PaulEpisodeLink> = {
  "damascus-road": { episodeId: "paul-damascus", no: 2, title: "다메섹 길의 빛", period: "주후 33~35년 무렵" },
  "paul-1": { episodeId: "paul-first", no: 4, title: "돌에 맞고 다시 일어난 길", period: "주후 46~49년 무렵" },
  "paul-2": { episodeId: "paul-europe", no: 5, title: "마게도냐로 건너오라", period: "주후 49~52년 무렵" },
  "paul-3": { episodeId: "paul-ephesus", no: 6, title: "에베소의 삼 년, 눈물로 쓴 편지", period: "주후 53~57년 무렵" },
  "rome": { episodeId: "paul-chains", no: 7, title: "사슬에 묶인 증인", period: "주후 57~62년 무렵" },
}
