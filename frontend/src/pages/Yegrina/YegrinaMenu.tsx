// 예그리나 메뉴 — 큰 이름 넷 + 전체 보기
// 방·사진첩이 늘어도 윗줄은 그대로고, 새 이름은 펼친 판의 제 묶음 아래에 저절로 들어간다.
import { useEffect, useRef, useState } from 'react'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useYegrinaFamily, useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaFilter, YegrinaMeta } from '../../types/yegrina'
import { visitedPlaces } from './placeData'
import { dateLabel } from './yegrinaModel'
import { findRoom, HOMETOWN, roomName, shownRooms } from './yegrinaRooms'

const TABS = [
  { key: 'days', ko: '날마다', en: 'Day by day' },
  { key: 'photos', ko: '사진첩', en: 'Photos' },
  { key: 'writings', ko: '글모음', en: 'Writings' },
  { key: 'family', ko: '가족소개', en: 'Family' },
] as const
export type YegrinaTab = (typeof TABS)[number]['key']

export const tabOf = (value: string | null): YegrinaTab => TABS.find((t) => t.key === value)?.key ?? 'days'

/** 메뉴가 가리키는 자리 — 주소에 남기는 값 그대로 */
export type YegrinaPlace = { tab: YegrinaTab; room?: string; album?: string; map?: string; all?: boolean }

interface Item {
  name: string
  place: YegrinaPlace
  /** 곁에 보여 줄 최근 글. 없으면 가족소개 첫 꼭지 */
  filter?: YegrinaFilter
}

/** 스쳐 지나가는 이름마다 서버에 묻지 않게 */
const PEEK_DELAY_MS = 180

const PeekPost = ({ filter, ko }: { filter: YegrinaFilter; ko: boolean }) => {
  const { posts, isPending } = useYegrinaPosts(filter, true)
  const post = posts[0]
  if (!post) return isPending ? null : <span>{ko ? '아직 글이 없어요' : 'No posts yet'}</span>
  const photo = post.photos[0]
  return (
    <>
      <h3>{post.title}</h3>
      <span>{dateLabel(post.taken_on, ko)}</span>
      {photo ? <img src={photo.thumb_url || photo.url} alt="" decoding="async" /> : post.body && <blockquote>{post.body}</blockquote>}
    </>
  )
}

const PeekFamily = () => {
  const section = useYegrinaFamily().data?.[0]
  return section ? (
    <>
      <h3>{section.title}</h3>
      <blockquote>{section.body}</blockquote>
    </>
  ) : null
}

const Peek = ({ item, ko }: { item: Item; ko: boolean }) => {
  const shown = useDebouncedValue(item, PEEK_DELAY_MS)
  return (
    <aside className="ygr-peek" aria-hidden="true">
      <p>{shown.name}</p>
      {shown.filter ? <PeekPost filter={shown.filter} ko={ko} /> : <PeekFamily />}
    </aside>
  )
}

interface YegrinaMenuProps {
  ko: boolean
  meta: YegrinaMeta | undefined
  /** 지금 보는 자리. 글을 찾는 중이면 null */
  at: YegrinaPlace | null
  onPick: (place: YegrinaPlace) => void
}

const YegrinaMenu = ({ ko, meta, at, onPick }: YegrinaMenuProps) => {
  const lang = ko ? 'ko' : 'en'
  const wide = useMediaQuery('(min-width: 1024px)')
  const [open, setOpen] = useState(false)
  const [pointed, setPointed] = useState<Item | null>(null)
  const allRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      allRef.current?.focus()
    }
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (!panelRef.current?.contains(target) && !allRef.current?.contains(target)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  const pick = (place: YegrinaPlace) => {
    setOpen(false)
    setPointed(null)
    onPick(place)
  }

  // 글이 있는 방만 보여 준다
  const rooms = shownRooms(meta?.shelf ?? [])
  const hometown = findRoom(meta?.shelf ?? [], HOMETOWN)
  // 지도에 놓을 사진이 아직 없으면 글을 올리는 분께만 보인다
  const onMap = new Set(visitedPlaces(meta?.albums ?? []).map((p) => p.name))
  const hasMap = meta !== undefined && (meta.can_manage || onMap.size > 0)
  const groups: { name: string; items: Item[] }[] = [
    { name: ko ? '글' : 'Writings', items: rooms.map((room) => ({ name: roomName(room, ko), place: { tab: 'writings', room: room.slug }, filter: { room: room.slug } })) },
    {
      name: ko ? '사진' : 'Photos',
      items: [
        ...(hasMap ? [{ name: ko ? '다녀온 길' : 'Places I have been', place: { tab: 'photos', map: 'world' }, filter: { hasPhotos: true } } satisfies Item] : []),
        { name: ko ? '모든 사진' : 'All photos', place: { tab: 'photos', all: true }, filter: { hasPhotos: true } },
        // 다녀오신 곳은 지도 안에서 고른다
        ...(meta?.albums ?? []).filter((a) => !onMap.has(a.name)).map(({ name }): Item => ({ name, place: { tab: 'photos', album: name }, filter: { hasPhotos: true, album: name } })),
      ],
    },
    {
      name: ko ? '가족' : 'Family',
      items: [
        { name: ko ? '나와 아내' : 'My wife and I', place: { tab: 'family' } },
        ...(hometown?.count ? [{ name: roomName(hometown, ko), place: { tab: 'family', room: HOMETOWN }, filter: { room: HOMETOWN } } satisfies Item] : []),
      ],
    },
  ]
  const shelves = groups.filter((g) => g.items.length > 0)
  // 방을 고르지 않은 글모음은 첫 방을 편다
  const room = at?.tab === 'writings' ? (findRoom(rooms, at.room) ?? rooms[0])?.slug : at?.room
  const isHere = ({ place }: Item) => place.tab === at?.tab && place.room === room && place.album === at.album && place.map === at.map && place.all === at.all
  const first = shelves.flatMap((g) => g.items).find(isHere) ?? shelves[0].items[0]

  return (
    <>
      <div className={`ygr-tabs ${ko ? '' : 'is-en'}`} role="group" aria-label={ko ? '보는 방법' : 'View'}>
        {TABS.map((t) => (
          <button key={t.key} type="button" aria-pressed={t.key === at?.tab} onClick={() => pick({ tab: t.key })}>{t[lang]}</button>
        ))}
        <button ref={allRef} type="button" className="ygr-all" aria-expanded={open} aria-controls="ygr-panel" onClick={() => setOpen(!open)}>
          {ko ? '전체' : 'All'}{ko && <span>보기</span>}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {open && (
        <div ref={panelRef} id="ygr-panel" className="ygr-panel">
          {shelves.map((g) => (
            <section key={g.name}>
              <h2>{g.name}</h2>
              {g.items.map((item) => (
                <button key={item.place.room ?? item.name} type="button" aria-pressed={isHere(item)} onPointerEnter={() => setPointed(item)} onFocus={() => setPointed(item)} onClick={() => pick(item.place)}>
                  {item.name}
                </button>
              ))}
            </section>
          ))}
          {wide && <Peek item={pointed ?? first} ko={ko} />}
        </div>
      )}
    </>
  )
}

export default YegrinaMenu
