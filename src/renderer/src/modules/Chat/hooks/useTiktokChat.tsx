import { useEffect, useState } from 'react'
import { getChatSystemTextWithParams, getTikTokEventText } from '../../../shared/i18n'
import { limitMessages } from '../../../shared/utils/limitMessage'
import { useConfigStore } from '../../../shared/store/useConfigStore'
import type { ChatBadge } from '../../../shared/utils/chatBadges'
import { getChatAuthorColor } from '../../../shared/utils/color'
import type { TikTokChatEvent, TikTokGiftEvent } from '../../../../../shared/tiktokChat'

interface IEmojis {
  id: string
  posInit: number
  posEnd: number
}

interface IChat {
  id?: string
  name?: string
  message: string
  color?: string
  emojis?: IEmojis[] | string
  timestamp?: number
  channelId?: string
  badges?: ChatBadge[]
  eventKind?: TikTokChatEvent['kind']
  gift?: TikTokGiftEvent
}

const MAX_PENDING_JOINS = 5
const JOIN_DISPLAY_MS = 3000

export default function useTiktokChat() {
  const [tiktokChat, setTiktokChat] = useState<IChat[]>([])
  const [joinQueue, setJoinQueue] = useState<
    { id: string; username: string; badges?: ChatBadge[] }[]
  >([])
  const currentJoin = joinQueue[0]

  const { config } = useConfigStore()

  useEffect(() => {
    if (!currentJoin) return

    const timer = window.setTimeout(() => {
      setJoinQueue((queue) => (queue[0] === currentJoin ? queue.slice(1) : queue))
    }, JOIN_DISPLAY_MS)

    return () => window.clearTimeout(timer)
  }, [currentJoin])

  useEffect(() => {
    const channel = config?.tiktok?.channel?.trim().replace(/^@/, '')
    const language = config?.language ?? 'pt-BR'
    setJoinQueue([])

    if (!channel) {
      void window.api.disconnectTikTok()
      return
    }

    let active = true

    const appendTikTok = (incoming: IChat) => {
      setTiktokChat((data) => {
        if (incoming.id && data.some((item) => item.id === incoming.id)) return data
        if (
          !incoming.eventKind &&
          data.some(
            (item) =>
              !item.eventKind &&
              item.name === incoming.name &&
              item.message === incoming.message &&
              Math.abs((item.timestamp ?? 0) - (incoming.timestamp ?? 0)) < 1500
          )
        ) {
          return data
        }
        return limitMessages([...data, incoming])
      })
    }

    appendTikTok({
      id: `tiktok-connecting-${channel}`,
      name: 'TikTok',
      color: 'green',
      message: getChatSystemTextWithParams(language, 'connecting', {
        channel
      }),
      emojis: '',
      timestamp: Date.now()
    })

    const unsubscribeStatus = window.api.onTikTokStatus((payload) => {
      if (!active) return
      if (payload.status === 'disconnected' || payload.status === 'error') setJoinQueue([])
      if (payload.status === 'connected') {
        appendTikTok({
          id: `tiktok-connected-${channel}`,
          name: 'TikTok',
          color: 'green',
          message: `Connected to roomId ${payload.roomId ?? '-'}`,
          emojis: '',
          timestamp: Date.now()
        })
      }

      if (payload.status === 'error') {
        appendTikTok({
          id: `tiktok-error-${channel}`,
          name: 'TikTok',
          color: 'red',
          message: payload.message || 'Failed to connect',
          emojis: '',
          timestamp: Date.now()
        })
      }
    })

    const unsubscribeChat = window.api.onTikTokChat((payload) => {
      if (!active || payload.channel !== channel) return
      if (payload.event && payload.event.kind === 'tiktokJoin') {
        const join = { id: payload.id, username: payload.username, badges: payload.badges }
        setJoinQueue((queue) => {
          if (queue.some(({ id }) => id === join.id)) return queue

          const [visible, ...pending] = queue
          return visible ? [visible, ...[...pending, join].slice(-MAX_PENDING_JOINS)] : [join]
        })
        return
      }

      const currentConfig = useConfigStore.getState().config
      const message = payload.event
        ? getTikTokEventText(currentConfig?.language, payload.event)
        : payload.message
      if (!message) return
      if (
        !payload.event &&
        (currentConfig?.bots?.userBots?.includes(payload.username.toLocaleLowerCase()) ||
          message.startsWith('!'))
      ) {
        return
      }

      appendTikTok({
        id: payload.event
          ? payload.id
          : `tiktok-${payload.timestamp}-${payload.username}-${message.slice(0, 40)}`,
        name: payload.username,
        color: getChatAuthorColor(payload.username),
        message,
        emojis: '',
        timestamp: payload.timestamp,
        badges: payload.badges,
        eventKind: payload.event?.kind,
        gift: payload.event?.kind === 'tiktokGift' ? payload.event : undefined
      })
    })

    void window.api.connectTikTok(channel)

    return () => {
      active = false
      unsubscribeStatus()
      unsubscribeChat()
      void window.api.disconnectTikTok()
    }
  }, [config?.tiktok?.channel])

  return {
    tiktokChat,
    currentJoin
  }
}
