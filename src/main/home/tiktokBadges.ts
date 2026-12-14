import { BadgeStruct_BadgeSceneType, BadgeStruct_Position, type User } from 'tiktok-live-connector'
import type { TikTokBadge } from '../../shared/tiktokChat'
import { firstTikTokImageUrl } from './tiktokImages'

type BadgeImage = {
  url?: string | string[] | { urlList?: string[] }
  urlList?: string[]
  mUrls?: string[]
  mUri?: string
  width?: number
  height?: number
  content?: { name?: string; level?: string; fontColor?: string }
}

type BadgeData = BadgeImage & {
  imageUrl?: string
  displayType?: string | number
  type?: string
  name?: string
  badgeScene?: number | { icon?: BadgeImage }
  badgeSceneType?: number
  position?: number
  image?: BadgeImage & { image?: BadgeImage }
  icon?: BadgeImage
  str?: { str?: string }
  text?: { key?: string; defaultPattern?: string }
  combine?: {
    icon?: BadgeImage
    str?: string
    text?: { key?: string; defaultPattern?: string }
    fontStyle?: { fontColor?: string }
    background?: { backgroundColorCode?: string }
    backgroundDarkMode?: { backgroundColorCode?: string }
  }
  logExtra?: { level?: string }
}

type BadgeUser = Partial<
  Pick<User, 'userHonor' | 'fansClub' | 'fansClubInfo' | 'subscribeInfo' | 'userAttr' | 'verified'>
> & {
  badges?: BadgeData[]
  badgeList?: BadgeData[]
  userBadges?: BadgeData[]
  newUserBadges?: BadgeImage[]
  badgeImageList?: BadgeImage[]
  isModerator?: boolean
}

export type TikTokBadgeMessage = {
  user?: BadgeUser
  userBadges?: BadgeData[]
  badgeList?: BadgeData[]
  isModerator?: boolean
  userIdentity?: { isModeratorOfAnchor?: boolean; isSubscriberOfAnchor?: boolean }
  publicAreaCommon?: { userLabel?: BadgeImage }
}

const BADGE_SCENES = new Map<number, { kind: string; title: string }>([
  [BadgeStruct_BadgeSceneType.BADGE_SCENE_TYPE_ADMIN, { kind: 'moderator', title: 'Moderação' }],
  [
    BadgeStruct_BadgeSceneType.BADGE_SCENE_TYPE_SUBSCRIBER,
    { kind: 'subscriber', title: 'Assinante' }
  ],
  [
    BadgeStruct_BadgeSceneType.BADGE_SCENE_TYPE_NEW_SUBSCRIBER,
    { kind: 'subscriber', title: 'Assinante' }
  ],
  [
    BadgeStruct_BadgeSceneType.BADGE_SCENE_TYPE_USER_GRADE,
    { kind: 'gifter', title: 'Nível de presentes' }
  ],
  [BadgeStruct_BadgeSceneType.BADGE_SCENE_TYPE_FANS, { kind: 'fans', title: 'Clube de fãs' }]
])

const MODERATOR_BADGE =
  /(?:^|[^a-z0-9])(?:mod|moderators?|moderador(?:a)?|moderação|admin)(?:$|[^a-z0-9])/i
const NEW_GIFTER_BADGE = /live_ng_|\bnew[\s_-]*gifter\b/i

function isModeratorBadge(...values: (string | number | undefined)[]): boolean {
  return values.some((value) => typeof value === 'string' && MODERATOR_BADGE.test(value))
}

function isNewGifterBadge(...values: (string | number | undefined)[]): boolean {
  return values.some((value) => typeof value === 'string' && NEW_GIFTER_BADGE.test(value))
}

function badgeArt(...images: (BadgeImage | undefined)[]): Pick<TikTokBadge, 'imageUrl' | 'wide'> {
  for (const image of images) {
    if (!image) continue

    const imageUrl = firstTikTokImageUrl(image)
    if (imageUrl) return { imageUrl, wide: (image.width ?? 0) > (image.height ?? 0) }
  }
  return {}
}

function levelLabel(value: number | string | undefined): string | undefined {
  const level = Number(value)
  return Number.isSafeInteger(level) && level > 0 ? String(level) : undefined
}

function badgeText(value: string | undefined): string | undefined {
  const text = value?.trim()
  return text && !/[{}]/.test(text) ? text : undefined
}

export function extractTikTokBadges(data: TikTokBadgeMessage): TikTokBadge[] {
  const { user } = data
  const badges: TikTokBadge[] = []
  const seen = new Set<string>()
  const seenImages = new Set<string>()
  const kinds = new Set<string>()
  const duplicateBadgeImages = new Set<string>()
  const unidentifiedBadges = new Set<string>()
  let moderatorArt: Pick<TikTokBadge, 'imageUrl' | 'wide' | 'position'> | undefined
  let isModerator = Boolean(
    user?.userAttr?.isAdmin ||
      user?.isModerator ||
      data.isModerator ||
      data.userIdentity?.isModeratorOfAnchor
  )

  const add = (badge: Omit<TikTokBadge, 'id'>, kind?: string) => {
    const imagePath = badge.imageUrl ? new URL(badge.imageUrl).pathname : undefined
    if (kind === 'new-gifter') {
      if (imagePath) duplicateBadgeImages.add(imagePath)
      return
    }
    if (kind === 'moderator') {
      isModerator = true
      if (imagePath) duplicateBadgeImages.add(imagePath)
      if (!moderatorArt && badge.imageUrl) {
        moderatorArt = {
          imageUrl: badge.imageUrl,
          wide: badge.wide,
          position: badge.position
        }
      }
      return
    }
    if (!badge.imageUrl && !badge.label && !badge.role) return

    const key = imagePath ?? kind ?? badge.title
    const id = `tiktok-${key}-${badge.label ?? ''}`
    if (kind) kinds.add(kind)
    if (seen.has(id)) return
    seen.add(id)
    if (imagePath) seenImages.add(imagePath)
    if (!kind && !badge.label && badge.title === 'TikTok') unidentifiedBadges.add(id)
    badges.push({ ...badge, position: badge.position ?? 'left', id })
  }

  for (const list of [
    user?.badges,
    user?.badgeList,
    user?.userBadges,
    data.badgeList,
    data.userBadges
  ]) {
    for (const badge of list ?? []) {
      const scene = BADGE_SCENES.get(
        typeof badge.badgeScene === 'number' ? badge.badgeScene : (badge.badgeSceneType ?? 0)
      )
      const art = badgeArt(
        badge.combine?.icon,
        badge.image?.image,
        badge.image,
        badge.icon,
        typeof badge.badgeScene === 'object' ? badge.badgeScene?.icon : undefined,
        badge,
        { url: badge.imageUrl }
      )
      const level = levelLabel(badge.logExtra?.level ?? badge.combine?.icon?.content?.level)
      const label =
        badgeText(badge.combine?.str) ||
        badgeText(badge.combine?.text?.defaultPattern) ||
        badgeText(badge.str?.str) ||
        badgeText(badge.text?.defaultPattern) ||
        (badge.combine || !art.imageUrl ? level : undefined)
      const identifiers = [
        badge.type,
        badge.name,
        badge.displayType,
        badge.content?.name,
        badge.combine?.icon?.content?.name,
        badge.image?.image?.content?.name,
        badge.image?.content?.name,
        badge.icon?.content?.name,
        badge.combine?.text?.key,
        badge.text?.key,
        badge.mUri,
        badge.combine?.icon?.mUri,
        badge.image?.image?.mUri,
        badge.image?.mUri,
        badge.icon?.mUri,
        label,
        art.imageUrl
      ]
      const kind = isNewGifterBadge(...identifiers)
        ? 'new-gifter'
        : isModeratorBadge(...identifiers)
          ? 'moderator'
          : scene?.kind
      add(
        {
          ...art,
          label,
          title: scene?.title || badge.content?.name || badge.name || 'TikTok',
          backgroundColor:
            badge.combine?.backgroundDarkMode?.backgroundColorCode ||
            badge.combine?.background?.backgroundColorCode,
          textColor: badge.combine?.fontStyle?.fontColor || badge.combine?.icon?.content?.fontColor,
          position: badge.position === BadgeStruct_Position.POSITIONRIGHT ? 'right' : undefined
        },
        kind
      )
    }
  }

  const honor = user?.userHonor
  if (honor && !kinds.has('gifter')) {
    const level = levelLabel(honor.level)
    const art = badgeArt(honor.newImIconWithLevel, honor.imIconWithLevel)
    add(
      {
        ...(art.imageUrl
          ? art
          : badgeArt(honor.newLiveIcon, honor.liveIcon, honor.currentHonorIcon)),
        label: art.imageUrl ? undefined : level,
        title: level ? `Nível de presentes ${level}` : 'Nível de presentes'
      },
      'gifter'
    )
  }

  const fans = user?.fansClubInfo
  const club = user?.fansClub?.data
  if (!kinds.has('fans') && !fans?.isSleeping && (fans || club)) {
    const level = levelLabel(fans?.fansLevel) ?? levelLabel(club?.level)
    add(
      {
        ...badgeArt(fans?.badge, ...Object.values(club?.badge?.icons ?? {})),
        label: level,
        title: fans?.fansClubName || club?.clubName || club?.badge?.title || 'Clube de fãs'
      },
      'fans'
    )
  }

  const subscription = user?.subscribeInfo
  if (
    !kinds.has('subscriber') &&
    (subscription?.isSubscribedToAnchor || data.userIdentity?.isSubscriberOfAnchor)
  ) {
    add(
      {
        ...badgeArt(subscription?.badge?.originImg, subscription?.badge?.previewImg),
        title: 'Assinante'
      },
      'subscriber'
    )
  }

  for (const image of [
    ...(user?.newUserBadges ?? []),
    ...(user?.badgeImageList ?? []),
    data.publicAreaCommon?.userLabel
  ]) {
    const art = badgeArt(image)
    const identifiers = [image?.content?.name, image?.mUri, art.imageUrl]
    if (isNewGifterBadge(...identifiers)) {
      add(art, 'new-gifter')
      continue
    }
    if (isModeratorBadge(...identifiers)) {
      add(art, 'moderator')
      continue
    }
    if (art.imageUrl && seenImages.has(new URL(art.imageUrl).pathname)) continue
    add({ ...art, title: image?.content?.name || 'TikTok' })
  }

  if (user?.verified) add({ role: 'verified', title: 'Conta verificada' }, 'verified')

  const visibleBadges = badges.filter(
    (badge) =>
      !(isModerator && unidentifiedBadges.has(badge.id)) &&
      (!badge.imageUrl || !duplicateBadgeImages.has(new URL(badge.imageUrl).pathname))
  )
  if (!isModerator) return visibleBadges

  return [
    {
      ...moderatorArt,
      id: 'tiktok-moderator',
      title: 'Moderação',
      role: 'moderator',
      position: moderatorArt?.position ?? 'left'
    },
    ...visibleBadges
  ]
}
