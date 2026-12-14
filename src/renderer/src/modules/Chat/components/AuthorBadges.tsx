import { useEffect, useState } from 'react'
import { resolveTwitchBadge, subscribeTwitchBadges } from '../../../shared/api/twitchBadges'
import { cn } from '../../../shared/lib'
import { roleBadgeIcon, type ChatBadge } from '../../../shared/utils/chatBadges'
import { isSafeDisplayImageUrl } from '../../../shared/utils/chatHtml'
import { safeCssColor } from '../../../shared/utils/color'

export function AuthorBadges({
  badges,
  side = 'left'
}: {
  badges?: ChatBadge[]
  side?: 'left' | 'right'
}) {
  const [, setRevision] = useState(0)
  const hasTwitchBadges = Boolean(badges?.some((badge) => badge.twitch))

  useEffect(() => {
    if (!hasTwitchBadges) return

    return subscribeTwitchBadges(() => {
      setRevision((current) => current + 1)
    })
  }, [hasTwitchBadges])

  const resolved = badges
    ?.filter((badge) => (badge.position ?? 'left') === side)
    .map((badge) => {
      if (badge.twitch) {
        const twitch = resolveTwitchBadge(
          badge.twitch.setId,
          badge.twitch.version,
          badge.twitch.channelId
        )
        if (twitch) {
          return { ...badge, imageUrl: twitch.imageUrl, title: twitch.title || badge.title }
        }
      }

      if (badge.imageUrl || (badge.label && !badge.role)) return badge
      const fallback = roleBadgeIcon(badge.role ?? badge.twitch?.setId ?? badge.id.split('/')[0])
      return fallback ? { ...badge, imageUrl: fallback } : badge
    })
    .filter((badge) => badge.imageUrl || badge.label)

  if (!resolved?.length) return null

  return (
    <span className="inline-flex items-center gap-0.5 mr-1 align-middle">
      {resolved.map((badge) => (
        <span
          key={badge.id}
          className={cn(
            'inline-flex items-center gap-[1px] align-middle',
            badge.position && badge.label && 'rounded bg-gray-800/80'
          )}
          style={
            badge.position && badge.label
              ? {
                  backgroundColor: safeCssColor(badge.backgroundColor, '') || undefined,
                  color: safeCssColor(badge.textColor, '#ffffff')
                }
              : undefined
          }
        >
          {badge.imageUrl && isSafeDisplayImageUrl(badge.imageUrl) ? (
            <img
              src={badge.imageUrl}
              alt={badge.title ?? badge.id}
              title={badge.title}
              className={cn(
                'h-[16px] min-h-[16px] object-contain inline-block align-middle',
                badge.wide ? 'w-auto min-w-[16px]' : 'w-[16px] min-w-[16px]',
                badge.position && 'max-w-[16px]'
              )}
            />
          ) : null}
          {badge.label ? (
            <span
              className={
                badge.position
                  ? 'px-0.5 py-0.5 text-[11px] font-semibold leading-none'
                  : 'text-white text-[11px] font-bold leading-none text-outline'
              }
              title={badge.title}
            >
              {badge.label}
            </span>
          ) : null}
        </span>
      ))}
    </span>
  )
}
