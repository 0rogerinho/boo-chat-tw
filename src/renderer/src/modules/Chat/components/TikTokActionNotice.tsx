import { FaGift, FaRightToBracket, FaShare, FaTicket, FaUserPlus } from 'react-icons/fa6'
import { useState } from 'react'
import type { TikTokChatEvent, TikTokGiftEvent } from '../../../../../shared/tiktokChat'
import {
  CHAT_EVENT_HIGHLIGHT_OPACITY,
  DEFAULT_CHAT_APPEARANCE,
  type ChatEventHighlight,
  type ChatMessageLayout
} from '../../../../../shared/chatAppearance'
import tiktokLogo from '../../../shared/assets/tiktok-logo.png'
import { cn } from '../../../shared/lib'
import { getTikTokGiftName, type AppLanguageCode } from '../../../shared/i18n'
import type { ChatBadge } from '../../../shared/utils/chatBadges'
import { isSafeDisplayImageUrl } from '../../../shared/utils/chatHtml'
import { getChatAuthorColor, hexToRgba, normalizeHexColor } from '../../../shared/utils/color'
import { AuthorBadges } from './AuthorBadges'

const TIKTOK_ACTION_ICONS = {
  tiktokJoin: { Icon: FaRightToBracket, color: '#7dd3fc' },
  tiktokFollow: { Icon: FaUserPlus, color: '#6ee7b7' },
  tiktokGift: { Icon: FaGift, color: '#f9a8d4' },
  tiktokShare: { Icon: FaShare, color: '#c4b5fd' },
  tiktokSubscribe: { Icon: FaTicket, color: '#fcd34d' }
} as const

const HIGHLIGHT_CLASSES = {
  standard: '',
  accent: 'border-l-2 py-1.5 pl-2 pr-1.5',
  tinted: 'rounded-md px-2 py-1.5',
  outlined: 'rounded-md border px-2 py-1.5'
} as const

type TikTokActionNoticeProps = {
  kind: TikTokChatEvent['kind']
  gift?: TikTokGiftEvent
  language?: AppLanguageCode
  message: string
  username: string
  badges?: ChatBadge[]
  fontSize: number
  platformColorDot: boolean
  messageLayout?: ChatMessageLayout
  highlight?: ChatEventHighlight
  highlightColor?: string | null
  highlightOpacity?: number | null
}

export function TikTokActionNotice({
  kind,
  gift,
  language,
  message,
  username,
  badges,
  fontSize,
  platformColorDot,
  messageLayout = DEFAULT_CHAT_APPEARANCE.messageLayout,
  highlight = DEFAULT_CHAT_APPEARANCE.eventHighlight,
  highlightColor,
  highlightOpacity
}: TikTokActionNoticeProps) {
  const { Icon, color: defaultColor } = TIKTOK_ACTION_ICONS[kind]
  const color = normalizeHexColor(highlightColor, defaultColor)
  const highlightPaint = hexToRgba(
    color,
    highlightOpacity ?? CHAT_EVENT_HIGHLIGHT_OPACITY[highlight]
  )
  const stacked = messageLayout === 'stacked'
  const [failedImageUrl, setFailedImageUrl] = useState<string>()
  const giftImageUrl = gift?.giftImageUrl
  const giftName = gift ? getTikTokGiftName(language, gift) : undefined
  const showGiftImage =
    giftImageUrl && giftImageUrl !== failedImageUrl && isSafeDisplayImageUrl(giftImageUrl)

  return (
    <div
      className={cn(
        'flex w-full min-w-0 items-start gap-1.5',
        stacked ? 'leading-tight' : 'leading-snug',
        HIGHLIGHT_CLASSES[highlight]
      )}
      style={{
        fontSize,
        borderColor:
          highlight === 'accent' || highlight === 'outlined' ? highlightPaint : undefined,
        backgroundColor: highlight === 'tinted' ? highlightPaint : undefined
      }}
    >
      {!gift && (
        <span
          aria-hidden="true"
          className="flex h-[1.375em] shrink-0 items-center"
          style={{ color }}
        >
          <Icon className="size-[0.85em]" />
        </span>
      )}
      <span className="flex h-[1.375em] shrink-0 items-center">
        {platformColorDot ? (
          <span aria-label="TikTok" role="img" className="size-2 rounded-full bg-[#FE2C55]" />
        ) : (
          <img src={tiktokLogo} alt="TikTok" className="size-[0.8em] object-contain" />
        )}
      </span>
      <div
        className={cn('min-w-0 [overflow-wrap:anywhere]', stacked && 'flex flex-col items-start')}
      >
        <span>
          {badges?.length ? <AuthorBadges badges={badges} /> : null}
          <span
            className="tiktok-action-author font-semibold"
            style={{ color: getChatAuthorColor(username) }}
          >
            {username}
          </span>
          {gift && (
            <FaGift
              aria-hidden="true"
              className="ml-1 inline-block size-[0.85em] align-middle"
              style={{ color }}
            />
          )}
          {badges?.some((badge) => badge.position === 'right') && (
            <AuthorBadges badges={badges} side="right" />
          )}
        </span>
        {!stacked && <span className="text-gray-400">{gift ? ': ' : ' · '}</span>}
        {gift ? (
          <span className="tiktok-action-text inline-flex max-w-full items-center gap-1.5 align-middle font-medium text-gray-200">
            {showGiftImage ? (
              <img
                src={giftImageUrl}
                alt={giftName}
                title={giftName}
                className="size-[1.5em] shrink-0 object-contain"
                onError={() => setFailedImageUrl(giftImageUrl)}
              />
            ) : (
              <span className="sr-only">{giftName}</span>
            )}
            <span title={giftName} className="shrink-0 tabular-nums">
              ×{gift.count}
            </span>
          </span>
        ) : (
          <span className="tiktok-action-text font-medium text-gray-200">{message}</span>
        )}
      </div>
    </div>
  )
}
