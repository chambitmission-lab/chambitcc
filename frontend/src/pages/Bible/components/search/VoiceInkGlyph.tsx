/**
 * 성경 검색창 음성 버튼 아이콘 — 검색창 잉크 테두리·돋보기와 같은 붓선 문법.
 * 평소: 먹색 붓으로 그린 마이크. 듣는 중: 번진 잉크 방울 위에 흰 붓 음파 + 옅은 잉크 고리가 퍼진다.
 * 고리는 HTML 래퍼(span)의 transform 으로만 움직여 필터는 한 번만 그려진다(매 프레임 재계산 없음).
 */
export const VoiceInkGlyph = ({ listening }: { listening: boolean }) =>
  listening ? (
    <>
      <span className="search-voice-ink-ring" aria-hidden="true">
        <svg viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="16" filter="url(#bible-voice-ink-ring)" />
        </svg>
      </span>
      <svg className="search-voice-ink search-voice-ink--on" viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <filter id="bible-voice-ink-blob" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="9" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="bible-voice-ink-ring" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="13" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="bible-voice-ink-bars" x="-30%" y="-20%" width="160%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="2" seed="5" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="1.1" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <circle className="search-voice-ink__blob" cx="18" cy="18" r="15.5" filter="url(#bible-voice-ink-blob)" />
        <g className="search-voice-ink__bars" filter="url(#bible-voice-ink-bars)">
          <path d="M11.2 16.4v3.2" />
          <path d="M14.6 13.2v9.4" />
          <path d="M18 10.6v14.6" />
          <path d="M21.4 13.6v8.6" />
          <path d="M24.8 16.2v3.6" />
        </g>
      </svg>
    </>
  ) : (
    <svg className="search-voice-ink" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <filter id="bible-voice-ink-idle" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.24" numOctaves="2" seed="5" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g filter="url(#bible-voice-ink-idle)">
        <path className="search-voice-ink__body" d="M12 3.4c-1.7 0-2.9 1.3-2.9 2.9v5.3c0 1.7 1.3 2.9 2.9 2.9s2.9-1.2 2.9-2.9V6.3c0-1.6-1.2-2.9-2.9-2.9z" />
        <path d="M6.3 11.1c.1 3.4 2.5 5.9 5.7 5.9 3.2 0 5.6-2.6 5.8-5.9" />
        <path d="M12 17.1v3.3" />
        <path className="search-voice-ink__base" d="M9.1 20.6c1.9-.2 3.9-.2 5.8 0" />
      </g>
    </svg>
  )
