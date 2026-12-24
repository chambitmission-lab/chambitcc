// 사진첩 — 표지를 보고 곳을 고르면, 그곳의 사진이 이야기별로 모인다
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaMeta, YegrinaPost } from '../../types/yegrina'
import { MorePosts, PostsState } from './YegrinaParts'
import YegrinaPhotoButton from './YegrinaPhotoButton'
import { albumCovers, coverGroups, groupStories, storyTitle, type Cover, type Story } from './albumStories'
import { dateLabel } from './yegrinaModel'

/** 이야기마다 먼저 보이는 사진 수 — PC 한 줄 */
const FIRST_SHOTS = 5

type OnPhoto = (post: YegrinaPost, index: number) => void
export type AlbumPlace = { album?: string | null; region?: string | null; all?: string | null }

interface YegrinaAlbumsProps {
  /** 아직 모르면 undefined */
  albums: YegrinaMeta['albums'] | undefined
  /** 고른 곳. null 이면 표지 */
  album: string | null
  /** 표지를 좁혀 보는 지역 */
  region: string | null
  /** 모든 사진을 한 벽으로 */
  all: boolean
  ko: boolean
  onGo: (next: AlbumPlace) => void
  /** 다녀온 길(지도) 열기. 없으면 단추를 두지 않는다 */
  onMap?: () => void
  onPhoto: OnPhoto
}

const nameOf = (cover: Cover, ko: boolean) => (ko ? cover.name : cover.en)
const photosLabel = (n: number, ko: boolean) => (ko ? `${n}장` : `${n} photos`)

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
)

/** 한 이야기 — 앞의 몇 장만 놓고, 나머지는 마지막 칸을 눌러 편다 */
const StoryRow = ({ story, ko, onPhoto }: { story: Story; ko: boolean; onPhoto: OnPhoto }) => {
  const [open, setOpen] = useState(false)
  const { shots } = story
  const folded = !open && shots.length > FIRST_SHOTS
  const shown = folded ? shots.slice(0, FIRST_SHOTS) : shots
  return (
    <article className="ygr-story">
      <header>
        <h3>{story.title}</h3>
        <p>{dateLabel(story.date, ko, false)}, {photosLabel(shots.length, ko)}</p>
        {open && <button type="button" className="ygr-more" onClick={() => setOpen(false)}>{ko ? '접기' : 'Show less'}</button>}
      </header>
      <div className={folded ? 'ygr-shots is-folded' : 'ygr-shots'}>
        {shown.map(({ post, index }, i) => {
          const more = folded && i === FIRST_SHOTS - 1
          return (
            <YegrinaPhotoButton
              key={post.photos[index].id}
              post={post}
              index={index}
              ko={ko}
              onPhoto={more ? () => setOpen(true) : onPhoto}
              label={more ? (ko ? `${story.title} 사진 모두 펴기` : `Show all photos of ${story.title}`) : undefined}
            >
              {more && <span>+{photosLabel(shots.length - FIRST_SHOTS + 1, ko)}</span>}
            </YegrinaPhotoButton>
          )
        })}
      </div>
    </article>
  )
}

const Spot = ({ album, title, total, ko, onPhoto, children }: { album: string; title: string; total?: number; ko: boolean; onPhoto: OnPhoto; children: ReactNode }) => {
  const query = useYegrinaPosts({ hasPhotos: true, album }, true)
  return (
    <>
      <div className="ygr-spot-head">
        <h2>{title}</h2>
        {!!total && <p>{ko && '사진 '}{photosLabel(total, ko)}</p>}
      </div>
      <PostsState query={query} ko={ko} empty={ko ? '아직 사진이 없어요' : 'No photos yet'}>
        {groupStories(query.posts, query.hasNextPage).map((story) => <StoryRow key={story.key} story={story} ko={ko} onPhoto={onPhoto} />)}
        <MorePosts query={query} ko={ko} />
        {children}
      </PostsState>
    </>
  )
}

const Wall = ({ ko, onPhoto }: { ko: boolean; onPhoto: OnPhoto }) => {
  const query = useYegrinaPosts({ hasPhotos: true, album: undefined }, true)
  return (
    <>
      <div className="ygr-spot-head"><h2>{ko ? '모든 사진' : 'All photos'}</h2></div>
      <PostsState query={query} ko={ko} empty={ko ? '아직 사진이 없어요' : 'No photos yet'}>
        <div className="ygr-wall">
          {query.posts.flatMap((post) =>
            post.photos.map((photo, i) => <YegrinaPhotoButton key={photo.id} post={post} index={i} ko={ko} onPhoto={onPhoto} />),
          )}
        </div>
        <MorePosts query={query} ko={ko} />
      </PostsState>
    </>
  )
}

const YegrinaAlbums = ({ albums, album, region, all, ko, onGo, onMap, onPhoto }: YegrinaAlbumsProps) => {
  // 표지에서 보던 높이 — 한 곳을 보고 돌아오면 그 자리로
  const coversTop = useRef(0)
  const view = album ?? (all ? 'all' : null)
  const lastView = useRef(view)
  useLayoutEffect(() => {
    if (lastView.current === view) return
    lastView.current = view
    const top = view === null ? coversTop.current : 0
    window.scrollTo({ top, behavior: 'instant' })
    // 실제 스크롤러가 body 인 환경도 함께
    document.body.scrollTop = top
  }, [view])

  if (!albums) return <div className="ygr-skeleton" aria-hidden="true" />
  const covers = albumCovers(albums)
  // 사진첩이 아직 없으면 고를 것이 없다 — 바로 사진을 보인다
  if (covers.length === 0 && !album) return <Wall ko={ko} onPhoto={onPhoto} />

  const groups = coverGroups(covers)
  const group = groups.find((g) => g.key === region)?.key ?? null
  const list = covers.filter((c) => !group || c.group === group)
  const open = (next: AlbumPlace) => {
    if (view === null) coversTop.current = window.scrollY || document.body.scrollTop
    onGo(next)
  }

  if (view !== null) {
    const at = list.findIndex((c) => c.name === album)
    const near = at < 0 ? [] : [list[at - 1], list[at + 1]]
    const here = covers.find((c) => c.name === album)
    return (
      <div>
        <button type="button" className="ygr-more" onClick={() => onGo({ album: null, all: null })}>{ko ? '사진첩 모두 보기' : 'All albums'}</button>
        {album ? (
          <Spot key={album} album={album} title={here ? nameOf(here, ko) : album} total={here?.photo_count} ko={ko} onPhoto={onPhoto}>
            {near.some(Boolean) && (
              <nav className="ygr-near" aria-label={ko ? '이웃한 사진첩' : 'Neighbouring albums'}>
                {near.map((c, i) => c && (
                  <button key={c.name} type="button" className={i ? 'is-next' : undefined} onClick={() => onGo({ album: c.name })}>
                    {i === 0 && <Arrow back />}
                    {c.cover_url && <img src={c.cover_url} alt="" loading="lazy" decoding="async" />}
                    <b>{nameOf(c, ko)}</b>
                    {i === 1 && <Arrow />}
                  </button>
                ))}
              </nav>
            )}
          </Spot>
        ) : (
          <Wall ko={ko} onPhoto={onPhoto} />
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="ygr-albums-top">
        {groups.length > 1 && (
          <div className="ygr-regions" role="group" aria-label={ko ? '지역' : 'Region'}>
            {[{ key: null, ko: '모두', en: 'All' }, ...groups].map((g) => (
              <button key={g.en} type="button" aria-pressed={group === g.key} onClick={() => onGo({ region: g.key })}>
                {ko ? g.ko : g.en} <small>{g.key ? covers.filter((c) => c.group === g.key).length : covers.length}</small>
              </button>
            ))}
          </div>
        )}
        <div className="ygr-album-links">
          {onMap && <button type="button" onClick={onMap}>{ko ? '다녀온 길' : 'Places I have been'}</button>}
          <button type="button" onClick={() => open({ all: '1' })}>{ko ? '모든 사진' : 'All photos'}</button>
        </div>
      </div>
      <div className="ygr-covers">
        {list.map((c) => (
          <button key={c.name} type="button" onClick={() => open({ album: c.name })}>
            {c.cover_url ? <img src={c.cover_url} alt="" loading="lazy" decoding="async" /> : <i />}
            <strong>{nameOf(c, ko)}</strong>
            {c.titles && <span>{[...new Set(c.titles.map(storyTitle))].join(', ')}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

export default YegrinaAlbums
