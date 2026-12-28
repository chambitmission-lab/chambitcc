import { useNavigate } from 'react-router-dom'
import { preloadRoute } from '../../../utils/routePreload'
import type { DioramaEntry } from './readerEntries'
import './DioramaReaderCard.css'

/** 읽기 화면 — 이야기가 시작되는 절 바로 위에 놓는 장면 한 장. 누르면 그 자리로 들어간다(뒤로 가면 읽던 곳) */
const DioramaReaderCard = ({ entry }: { entry: DioramaEntry }) => {
  const navigate = useNavigate()
  const to = `/bible/diorama?ch=${entry.id}`
  return (
    <button
      type="button"
      className="drc"
      onPointerEnter={() => void preloadRoute('/bible/diorama')}
      onPointerDown={() => void preloadRoute('/bible/diorama')}
      onClick={(e) => {
        e.stopPropagation()
        navigate(to)
      }}
    >
      <img src={entry.img} alt="" width={960} height={400} loading="lazy" decoding="async" />
      <span className="drc__txt">
        <b>{entry.title}</b>
        <span>{entry.line}</span>
      </span>
      <span className="material-icons-round drc__go" aria-hidden>
        play_arrow
      </span>
    </button>
  )
}

export default DioramaReaderCard
