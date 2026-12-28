// 성경 읽기 화면에서 '그 자리'로 들어가는 문 — 이야기가 시작되는 절 앞에 카드 한 장을 끼운다.
// 읽기 화면 청크에 실리므로 이야기 본문·무대(stories/, three/)는 끌어오지 않는다. 이야기를 더하면 여기도 한 줄.
import feeding from '../../../assets/diorama/feeding.webp'
import sermon from '../../../assets/diorama/sermon.webp'
import walking from '../../../assets/diorama/walking.webp'

export interface DioramaEntry {
  id: string
  title: string
  /** 카드에 적는 한마디 */
  line: string
  img: string
}

const ENTRIES: Record<string, DioramaEntry> = {
  '40_5_1': { id: 'sermon', title: '산상수훈', line: '언덕에 앉아 듣기', img: sermon },
  '40_14_13': { id: 'feeding', title: '오병이어', line: '오천 명 사이에 앉아 보기', img: feeding },
  '40_14_22': { id: 'walking', title: '물 위를 걸으심', line: '그 밤 바닷가에 서 보기', img: walking },
}

export const dioramaEntryAt = (book: number, chapter: number, verse: number): DioramaEntry | null =>
  ENTRIES[`${book}_${chapter}_${verse}`] ?? null
