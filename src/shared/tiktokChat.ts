export type TikTokBadge = {
  id: string
  title?: string
  imageUrl?: string
  label?: string
  wide?: boolean
  role?: 'moderator' | 'verified'
  position?: 'left' | 'right'
  backgroundColor?: string
  textColor?: string
}

export type TikTokGiftEvent = {
  kind: 'tiktokGift'
  giftName?: string
  giftNamePtBr?: string
  giftImageUrl?: string
  count: number
}

export type TikTokChatEvent =
  | { kind: 'tiktokFollow' | 'tiktokShare' | 'tiktokSubscribe' | 'tiktokJoin' }
  | TikTokGiftEvent

export type TikTokChatPayload = {
  username: string
  channel: string
  timestamp: number
  badges?: TikTokBadge[]
} & ({ message: string; event?: undefined } | { id: string; event: TikTokChatEvent })
