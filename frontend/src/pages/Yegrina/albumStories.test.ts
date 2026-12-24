import { describe, expect, it } from 'vitest'
import type { YegrinaPost } from '../../types/yegrina'
import { albumCovers, coverGroups, groupStories, storyTitle } from './albumStories'

const post = (id: number, title: string, body: string | null, photos: number, taken_on = '2014-08-16'): YegrinaPost => ({
  id, title, body, taken_on, place: null, room: null, album: '그리스', is_published: true,
  photos: Array.from({ length: photos }, (_, i) => ({ id: id * 100 + i, url: `${id}-${i}`, thumb_url: null, sort_order: i + 1 })),
})

describe('사진첩 묶기', () => {
  it('지도의 차례대로 놓고, 모르는 이름은 그 밖으로, 사진 없는 사진첩은 뺀다', () => {
    const covers = albumCovers([
      { name: '우리 동네', count: 1, cover_url: 'a' },
      { name: '선교트립', count: 1, cover_url: 'b' },
      { name: '스위스', count: 1, cover_url: null },
      { name: '이탈리아', count: 1 },
    ])
    expect(covers.map((c) => [c.name, c.group])).toEqual([['이탈리아', 'europe'], ['선교트립', 'mission'], ['우리 동네', 'etc']])
    expect(coverGroups(covers).map((g) => g.key)).toEqual(['europe', 'mission', 'etc'])
  })

  it('앞머리를 떼되 제목이 비면 그대로 둔다', () => {
    expect(storyTitle('[☆에게해] 크레타 항구')).toBe('크레타 항구')
    expect(storyTitle('[로마] 베스트 갤러리 / 로마')).toBe('로마')
    expect(storyTitle('[공지]')).toBe('[공지]')
  })

  it('나눠 올린 사진은 글이 있는 쪽으로 이어 붙인다', () => {
    const [story] = groupStories([post(1, '[가] 항구', '항구', 2), post(2, '[가] 항구', '항구\n\n2011년에 갔습니다.', 3)], false)
    expect(story.shots.map((s) => s.index)).toEqual([0, 1, 2, 3, 4])
    expect(new Set(story.shots.map((s) => s.post.id))).toEqual(new Set([2]))
    expect(story.shots[0].post.photos).toHaveLength(5)
  })

  it('사진마다 설명이 다르면 제 글을 지킨다', () => {
    const [story] = groupStories([post(1, '성지', '성지\n동굴교회', 1), post(2, '성지', '성지\n바울 기념 교회당', 1)], false)
    expect(story.shots.map((s) => s.post.id)).toEqual([1, 2])
  })

  it('덜 온 마지막 이야기는 미룬다', () => {
    const posts = [post(1, '가', null, 1), post(2, '나', null, 1)]
    expect(groupStories(posts, true)).toHaveLength(1)
    expect(groupStories(posts, false)).toHaveLength(2)
  })
})
