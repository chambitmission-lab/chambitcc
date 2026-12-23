// 사진첩 — 다녀오신 곳을 고르면 그곳의 사진이 모인다
import { useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaMeta, YegrinaPost } from '../../types/yegrina'
import { MorePosts, PostsState } from './YegrinaParts'

interface YegrinaAlbumsProps {
  albums: YegrinaMeta['albums']
  /** null 이면 모든 사진 */
  album: string | null
  ko: boolean
  onPick: (album: string | null) => void
  onPhoto: (post: YegrinaPost, index: number) => void
}

const YegrinaAlbums = ({ albums, album, ko, onPick, onPhoto }: YegrinaAlbumsProps) => {
  const query = useYegrinaPosts({ hasPhotos: true, album: album ?? undefined }, true)
  const all = ko ? '모든 사진' : 'All photos'
  return (
    <div className="ygr-two">
      <nav aria-label={ko ? '사진첩 고르기' : 'Choose an album'}>
        <div>
          <button type="button" aria-pressed={album === null} onClick={() => onPick(null)}>{all}</button>
        </div>
        {albums.length > 0 && (
          <div>
            <h3>{ko ? '다녀오신 곳' : 'Places'}</h3>
            {albums.map((a) => (
              <button key={a.name} type="button" aria-pressed={album === a.name} onClick={() => onPick(a.name)}>{a.name}</button>
            ))}
          </div>
        )}
      </nav>
      <section>
        <h2>{album ?? all}</h2>
        <PostsState query={query} ko={ko} empty={ko ? '아직 사진이 없어요' : 'No photos yet'}>
          <div className="ygr-wall">
            {query.posts.flatMap((post) =>
              post.photos.map((photo, i) => (
                <button key={photo.id} type="button" onClick={() => onPhoto(post, i)} aria-label={ko ? `${post.title} 사진 ${i + 1} 크게 보기` : `Open photo ${i + 1} of ${post.title}`}>
                  <img src={photo.thumb_url || photo.url} alt="" loading="lazy" decoding="async" />
                </button>
              )),
            )}
          </div>
          <MorePosts query={query} ko={ko} />
        </PostsState>
      </section>
    </div>
  )
}

export default YegrinaAlbums
