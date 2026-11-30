// /dev/bible-engagement — 말씀 반응 미리보기 (DEV 전용, 표본 데이터)
// ?v=empty 기록 없음 / ?v=loading
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BibleEngagementView, type EngagementPeriod } from '../Admin/BibleEngagementManagement'
import type { BibleEngagementData, EngagementVerse } from '../../api/admin'
import { showToast } from '../../utils/toast'

const VERSES: Array<[string, number, number, number, string]> = [
  ['시편', 19, 23, 1, '여호와는 나의 목자시니 내게 부족함이 없으리로다'],
  ['요한복음', 43, 3, 16, '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 그를 믿는 자마다 멸망하지 않고 영생을 얻게 하려 하심이라'],
  ['빌립보서', 50, 4, 13, '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라'],
  ['이사야', 23, 41, 10, '두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라'],
  ['로마서', 45, 8, 28, '우리가 알거니와 하나님을 사랑하는 자 곧 그의 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라'],
  ['잠언', 20, 3, 5, '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라'],
  ['마태복음', 40, 11, 28, '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라'],
]

const top = (offset: number, words?: boolean): EngagementVerse[] =>
  VERSES.map(([book_name, book_number, chapter, verse, text], i) => ({
    verse_id: book_number * 1000 + chapter * 10 + verse + offset,
    book_name,
    book_number,
    chapter,
    verse,
    text,
    users: 24 - i * 3 - offset,
    count: 24 - i * 3 - offset + (i % 2 ? 3 : 0),
    words: words ? [text.split(' ')[1]] : undefined,
  }))

const SAMPLE: BibleEngagementData = {
  summary: {
    favorites: { total: 482, users: 131 },
    notes: { total: 217, users: 64 },
    highlights: { total: 1093, users: 158 },
    word_notes: { total: 96, users: 41 },
  },
  top_favorites: top(0),
  top_notes: top(1),
  top_underlines: top(2, true),
  top_words: ['은혜', '평강', '목자', '긍휼', '언약', '의', '소망', '진리', '성령', '믿음'].map((word, i) => ({ word, count: 31 - i * 3 })),
  book_distribution: [
    ['시편', 19, 186], ['요한복음', 43, 142], ['로마서', 45, 98], ['이사야', 23, 77], ['잠언', 20, 61], ['창세기', 1, 44], ['빌립보서', 50, 37],
  ].map(([book_name, book_number, count]) => ({ book_name: book_name as string, book_number: book_number as number, count: count as number })),
}

const EMPTY: BibleEngagementData = {
  summary: { favorites: { total: 0, users: 0 }, notes: { total: 0, users: 0 }, highlights: { total: 0, users: 0 }, word_notes: { total: 0, users: 0 } },
  top_favorites: [], top_notes: [], top_underlines: [], top_words: [], book_distribution: [],
}

const BibleEngagementPreview = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const v = params.get('v')
  const [period, setPeriod] = useState<EngagementPeriod>('7')
  return (
    <BibleEngagementView
      data={v === 'loading' ? undefined : v === 'empty' ? EMPTY : SAMPLE}
      loading={v === 'loading'}
      period={period}
      onPeriod={setPeriod}
      onBack={() => navigate(-1)}
      onOpenVerse={item => showToast(`${item.book_name} ${item.chapter}장으로 이동(미리보기)`, 'info')}
    />
  )
}

export default BibleEngagementPreview
