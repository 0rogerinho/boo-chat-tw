import { useEffect, useState } from 'react'
import YouTubeScraperService, { type ScrapedChatMessage } from '../../../shared/api/youtubeScraper'
import { getChatSystemTextWithParams } from '../../../shared/i18n'
import { useConfigStore } from '../../../shared/store/useConfigStore'
import { safeChatImageHtml } from '../../../shared/utils/chatHtml'

const CHAT_POLL_INTERVAL_MS = 1500
const LIVE_RETRY_INTERVAL_MS = 15000
const MAX_CHAT_POLL_FAILURES = 3

type StatusText = 'connecting' | 'waitingForYouTubeLive' | 'connected'

function processYouTubeEmojis(message: string): string {
  return message.replace(/\[emoji:(\d+):([^\]]+)\]/g, (_, emojiId, emojiName) => {
    return safeChatImageHtml('https://yt3.ggpht.com/' + emojiId, 'emote', {
      alt: String(emojiName ?? ''),
      title: String(emojiName ?? ''),
      style: 'display:inline;width:24px;height:24px;vertical-align:middle;margin:0 2px'
    })
  })
}

export default function useYouTubeChat() {
  const [youtubeChat, setYoutubeChat] = useState<ScrapedChatMessage[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const channel = useConfigStore((state) => state.config?.youtube?.channelName?.trim())

  useEffect(() => {
    setIsConnected(false)
    setError(null)
    setIsLoading(Boolean(channel))
    if (!channel) return

    const scraper = new YouTubeScraperService()
    let active = true
    let timer: number | undefined
    let chatId: string | undefined
    let pollFailures = 0
    let currentStatus: StatusText | undefined

    const showStatus = (status: StatusText) => {
      if (status === currentStatus) return
      currentStatus = status

      const notice: ScrapedChatMessage = {
        id: 'youtube-status-' + channel,
        author: { name: 'YouTube-connect', color: '#ff0000' },
        message: {
          text: getChatSystemTextWithParams(useConfigStore.getState().config?.language, status, {
            channel
          })
        },
        timestamp: Date.now()
      }
      setYoutubeChat((previous) => [...previous.filter((item) => item.id !== notice.id), notice])
    }

    const waitForLive = (message: string | null = null) => {
      chatId = undefined
      pollFailures = 0
      setIsLoading(false)
      setIsConnected(false)
      setError(message)
      showStatus('waitingForYouTubeLive')
      return LIVE_RETRY_INTERVAL_MS
    }

    const retryChat = (message: string | null) => {
      if (++pollFailures >= MAX_CHAT_POLL_FAILURES) return waitForLive(message)

      setIsLoading(false)
      setIsConnected(false)
      setError(message)
      return CHAT_POLL_INTERVAL_MS
    }

    const updateChat = async () => {
      let nextPoll = CHAT_POLL_INTERVAL_MS

      try {
        if (!chatId) {
          const live = await scraper.resolveLiveChatInfo(channel)
          if (!active) return
          if (!live) {
            nextPoll = waitForLive()
            return
          }
          chatId = live.chatId
        }

        const {
          messages,
          continuation,
          error: pollError
        } = await scraper.getLiveChatMessages(chatId)
        if (!active) return

        if (pollError || (!continuation && messages.length === 0)) {
          nextPoll = retryChat(pollError ?? null)
        } else {
          chatId = continuation || chatId
          pollFailures = 0
          setIsLoading(false)
          setIsConnected(true)
          setError(null)
          showStatus('connected')
        }

        if (messages.length > 0) {
          const incoming = messages.map((item) => ({
            ...item,
            message: { text: processYouTubeEmojis(item.message.text) }
          }))
          setYoutubeChat((previous) => {
            const fresh = incoming.filter(
              (item) =>
                !previous.some(
                  (message) =>
                    message.author.name === item.author.name &&
                    message.message.text === item.message.text
                )
            )
            return fresh.length ? [...previous, ...fresh] : previous
          })
        }
      } catch (cause) {
        if (!active) return
        const message = cause instanceof Error ? cause.message : 'Erro ao obter o chat do YouTube'
        nextPoll = chatId ? retryChat(message) : waitForLive(message)
      } finally {
        if (active) timer = window.setTimeout(updateChat, nextPoll)
      }
    }

    showStatus('connecting')
    void updateChat()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [channel])

  return { youtubeChat, isConnected, error, isLoading, processYouTubeEmojis }
}
