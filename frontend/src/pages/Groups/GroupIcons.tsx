/**
 * 기도방(/groups) 아이콘 — Phosphor Icons Duotone.
 * 그룹 아이콘은 DB(prayer_groups.icon)에 이모지로 저장돼 있어 데이터는 그대로 두고
 * <GroupGlyph emoji={group.icon} /> 가 렌더 시점에 아이콘으로 바꾼다. (같은 방식: PlanGlyph)
 * 매핑에 없는 이모지는 원래 글자를 그대로 출력한다.
 */
import type { CSSProperties, ReactElement } from 'react'
import { CalendarBlank, ChatsCircle, Feather, FlowerTulip, GearSix, BookOpen, Church, Cross, HandsPraying, Heart, MusicNote, Plant, ShareNetwork, Sparkle, Star, Ticket, User, Users, type Icon } from '../../components/icons/phosphor'

export type GroupIconProps = { size?: number; className?: string; style?: CSSProperties }

const duotone =
  (Base: Icon) =>
  ({ size = 20, className, style }: GroupIconProps) => (
    <Base size={size} weight="duotone" color="currentColor" className={className} style={style} aria-hidden="true" />
  )

export const PrayIcon = duotone(HandsPraying)
export const ChurchIcon = duotone(Church)
export const CrossIcon = duotone(Cross)
export const NoteIcon = duotone(MusicNote)
export const BookIcon = duotone(BookOpen)
export const PeopleIcon = duotone(Users)
export const PersonIcon = duotone(User)
export const DoveIcon = duotone(Feather)
export const StarIcon = duotone(Star)
export const HeartIcon = duotone(Heart)
export const SproutIcon = duotone(Plant)
export const TicketIcon = duotone(Ticket)
export const TulipIcon = duotone(FlowerTulip)
export const CalendarIcon = duotone(CalendarBlank)
export const ShareIcon = duotone(ShareNetwork)
export const GearIcon = duotone(GearSix)
// 체크는 듀오톤을 쓰지 않는다 — Phosphor 듀오톤 Check 는 뒤에 옅은 네모 판이 깔려
// 흰 버튼·작은 원 안에서 "상자 속 상자"처럼 어색하게 보인다. 선만 그린다.
export const CheckIcon = ({ size = 20, className, style }: GroupIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden="true">
    <polyline points="5 12.5 10 17.5 19.5 7" />
  </svg>
)
export const SparkleIcon = duotone(Sparkle)
export const ChatsIcon = duotone(ChatsCircle)

const GLYPHS: Record<string, (p: GroupIconProps) => ReactElement> = {
  '🙏': PrayIcon,
  '⛪': ChurchIcon,
  '💒': ChurchIcon,
  '✝': CrossIcon,
  '🎵': NoteIcon,
  '📖': BookIcon,
  '👥': PeopleIcon,
  '👤': PersonIcon,
  '🕊': DoveIcon,
  '🌟': StarIcon,
  '⭐': StarIcon,
  '❤': HeartIcon,
  '💙': HeartIcon,
  '🌱': SproutIcon,
  '🎟': TicketIcon,
  '🌷': TulipIcon,
}

const normalize = (e: string) => e.replace(/️/g, '').trim()

export const GroupGlyph = ({
  emoji,
  size = 20,
  className,
  style,
}: GroupIconProps & { emoji?: string | null }) => {
  const key = normalize(emoji || '👥')
  const Glyph = GLYPHS[key]
  if (!Glyph) {
    return (
      <span className={className} style={{ fontSize: size, lineHeight: 1, ...style }}>
        {emoji}
      </span>
    )
  }
  return <Glyph size={size} className={className} style={style} />
}

/**
 * 방의 얼굴 — 사진(photo_url)이 있으면 사진, 없으면 선 아이콘(GroupGlyph). 2026-12-15
 * 사진은 부모 틀을 꽉 채운다(부모에 position:relative + overflow:hidden + 둥근 모서리가 있어야 한다).
 */
export const GroupFace = ({
  icon,
  photoUrl,
  size = 20,
  className,
  style,
}: GroupIconProps & { icon?: string | null; photoUrl?: string | null }) =>
  photoUrl ? (
    <img
      src={photoUrl}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
    />
  ) : (
    <GroupGlyph emoji={icon || '🙏'} size={size} className={className} style={style} />
  )
