export type SiteMode = 'beta' | 'church'
export const SITE_MODE: SiteMode
export const IS_BETA: boolean
export const BETA: {
  name: string
  nameEn: string
  bot: string
  botEn: string
  title: string
  tagline: string
  contact: string
  description: string
}
export const ICON_VERSION: string
export const APP_ICON: string
export const isHiddenPath: (path: string) => boolean
