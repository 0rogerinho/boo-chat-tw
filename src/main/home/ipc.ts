// src/electron/ipc.ts
import { ipcMain, BrowserWindow, app } from 'electron'
import { randomUUID } from 'node:crypto'
import { createConfigWindow } from '../config'
import { registerConfigIPC } from '../config/ipc'
import { platform } from '../platform'
import {
  MemberMessageAction,
  TikTokLiveConnection,
  WebcastBarrageMessage_BarrageType,
  WebcastEvent
} from 'tiktok-live-connector'
import { loadAppConfig } from '../config/store'
import {
  fetchEmotesApiProxy,
  fetchKickChannelProxy,
  fetchKickRealtimeProxy,
  fetchTwitchApiProxy,
  fetchYouTubeProxy
} from '../http/proxies'
import { resolveTwshotImage } from '../http/twshot'
import { broadcastOverlayEvent } from '../overlay/bus'
import { getLiveUrl, getLocalServerUrl, getOverlayUrl } from '../overlay/server'
import { synthesizeLocalSpeech } from '../tts/piper'
import type { TikTokChatEvent, TikTokChatPayload } from '../../shared/tiktokChat'
import { extractTikTokBadges, type TikTokBadgeMessage } from './tiktokBadges'
import { firstTikTokImageUrl } from './tiktokImages'

export type configData = {
  channel: string
}

let configWin: BrowserWindow | null = null
let mainWin: BrowserWindow | null = null
let tiktokClient: TikTokLiveConnection | null = null
let tiktokChannel: string | null = null
let tiktokConnectToken = 0

type TikTokStatusPayload = {
  status: 'connected' | 'disconnected' | 'error'
  message?: string
  roomId?: string
}

type TikTokMessageData = TikTokBadgeMessage & {
  nickname?: string
  uniqueId?: string
  user?: { nickname?: string; uniqueId?: string }
  comment?: string
  common?: { msgId?: string }
  msgId?: string
}

function formatRetryAfter(ms: number): string {
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`
  }

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`
  }

  return `${seconds}s`
}

function getTikTokFriendlyErrorMessage(error: unknown): string {
  const err = error as {
    name?: string
    message?: string
    reason?: string
    retryAfter?: number
  }

  const rawMessage = err?.message ?? ''
  const isRateLimit =
    err?.name === 'SignatureRateLimitError' ||
    rawMessage.includes('rate_limit_account_hour') ||
    err?.reason?.toLowerCase() === 'rate limited'

  if (isRateLimit) {
    const retryAfterMs = typeof err?.retryAfter === 'number' ? err.retryAfter : null
    if (retryAfterMs && retryAfterMs > 0) {
      return `Foram feitas muitas tentativas de conexão com o canal. Por isso, só será possível tentar de novo em ${formatRetryAfter(retryAfterMs)}.`
    }

    return 'Foram feitas muitas tentativas de conexão com o canal. Por isso, tente novamente em alguns minutos.'
  }

  return rawMessage || 'Erro desconhecido ao conectar TikTok'
}

function sendTikTokStatus(payload: TikTokStatusPayload) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('tiktok-status', payload)
  }
  broadcastOverlayEvent('tiktok-status', payload)
}

function sendTikTokChat(payload: TikTokChatPayload) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('tiktok-chat', payload)
  }
  broadcastOverlayEvent('tiktok-chat', payload)
}

export async function connectTikTokChannel(rawChannel: string) {
  const channel = rawChannel?.trim().replace(/^@/, '')

  if (!channel) {
    return { success: false, error: 'Canal do TikTok inválido.' }
  }

  if (tiktokClient && tiktokChannel === channel) {
    return { success: true, alreadyConnected: true }
  }

  const currentToken = ++tiktokConnectToken
  try {
    await disconnectTikTok()
    if (currentToken !== tiktokConnectToken) return { success: false, cancelled: true }

    const language = (loadAppConfig().data as { language?: string } | null)?.language ?? 'pt-BR'
    const usePortuguese = language === 'pt-BR'
    const giftCatalog = new Map<string, { name?: string; imageUrl?: string }>()

    const bindChatListeners = (client: TikTokLiveConnection) => {
      const publish = (data: TikTokMessageData, event?: TikTokChatEvent) => {
        if (currentToken !== tiktokConnectToken || tiktokClient !== client) return

        const username =
          data.nickname || data.user?.nickname || data.uniqueId || data.user?.uniqueId
        if (event?.kind === 'tiktokJoin' && !username) return

        const payload = {
          username: username || 'TikTok',
          channel,
          timestamp: Date.now(),
          badges: extractTikTokBadges(data)
        }

        if (event) {
          const messageId = data.common?.msgId || data.msgId
          const eventId = messageId && messageId !== '0' ? messageId : randomUUID()
          sendTikTokChat({ ...payload, id: `tiktok-${channel}-${event.kind}-${eventId}`, event })
        } else {
          sendTikTokChat({ ...payload, message: data?.comment || '' })
        }
      }

      client.on(WebcastEvent.CHAT, (data) => publish(data))
      client.on(WebcastEvent.MEMBER, (data) => {
        if (data.action === MemberMessageAction.JOINED) {
          publish(data, { kind: 'tiktokJoin' })
        }
      })
      client.on(WebcastEvent.FOLLOW, (data) => publish(data, { kind: 'tiktokFollow' }))
      client.on(WebcastEvent.SHARE, (data) => publish(data, { kind: 'tiktokShare' }))
      client.on(WebcastEvent.BARRAGE, (data) => {
        if (data.msgType !== WebcastBarrageMessage_BarrageType.BARRAGE_TYPE_SUBSCRIBE) return

        const user =
          data.content?.piecesList.find((piece) => piece.userValue?.user)?.userValue?.user ??
          data.common?.displayText?.piecesList.find((piece) => piece.userValue?.user)?.userValue?.user
        publish({ ...data, user }, { kind: 'tiktokSubscribe' })
      })
      client.on(WebcastEvent.GIFT, (data) => {
        const details = data.giftDetails
        const giftId = String(data.giftId)
        const gift = giftCatalog.get(giftId)
        const imageUrl = firstTikTokImageUrl(details?.giftImage, details?.icon, details?.previewImage)
        if (data.giftId > 0 && imageUrl && imageUrl !== gift?.imageUrl) {
          giftCatalog.set(giftId, { ...gift, imageUrl })
        }
        if (details?.giftType === 1 && !data.repeatEnd) return

        publish(data, {
          kind: 'tiktokGift',
          giftName: details?.giftName,
          giftNamePtBr: usePortuguese ? gift?.name : undefined,
          giftImageUrl: imageUrl ?? gift?.imageUrl,
          count: Number(data.repeatCount) || 1
        })
      })
    }

    let client = createTikTokClient(channel, usePortuguese)
    bindChatListeners(client)
    tiktokClient = client
    tiktokChannel = channel

    let state
    try {
      state = await client.connect()
    } catch (firstError) {
      const message = firstError instanceof Error ? firstError.message : String(firstError)
      const shouldFallback = message.includes('Unexpected server response: 200')

      if (!shouldFallback) {
        throw firstError
      }

      console.warn(
        'TikTok WS retornou HTTP 200 na tentativa padrão, tentando fallback de conexão...'
      )

      try {
        await client.disconnect()
      } catch {
        // ignora erros de cleanup da tentativa inicial
      }
      client.removeAllListeners()
      if (currentToken !== tiktokConnectToken) return { success: false, cancelled: true }

      client = createTikTokClient(channel, usePortuguese, true)
      bindChatListeners(client)
      tiktokClient = client
      tiktokChannel = channel
      state = await client.connect()
    }

    if (currentToken !== tiktokConnectToken || tiktokChannel !== channel) {
      try {
        await client.disconnect()
      } catch {
        // ignora erros ao encerrar conexão obsoleta
      }
      client.removeAllListeners()
      return { success: false, cancelled: true }
    }

    sendTikTokStatus({ status: 'connected', roomId: String(state.roomId ?? '') })

    if (state.roomId) {
      void client
        .fetchAvailableGifts()
        .then((gifts: unknown) => {
          if (currentToken !== tiktokConnectToken || !Array.isArray(gifts)) return

          for (const gift of gifts) {
            if (gift?.id == null) continue

            const giftId = String(gift.id)
            giftCatalog.set(giftId, {
              name: typeof gift.name === 'string' ? gift.name.trim() : undefined,
              imageUrl: giftCatalog.get(giftId)?.imageUrl ?? firstTikTokImageUrl(gift.image, gift.icon)
            })
          }
        })
        .catch(() => {
          // Gift notifications can still use the name from the event.
        })
    }

    return { success: true, roomId: state.roomId }
  } catch (error) {
    if (currentToken !== tiktokConnectToken) return { success: false, cancelled: true }

    const friendlyMessage = getTikTokFriendlyErrorMessage(error)

    console.error('Erro ao conectar TikTok:', error)
    sendTikTokStatus({
      status: 'error',
      message: friendlyMessage
    })

    await disconnectTikTok()

    return {
      success: false,
      error: friendlyMessage
    }
  }
}

export async function disconnectTikTokChannel() {
  tiktokConnectToken++
  await disconnectTikTok()
  return { success: true }
}

async function disconnectTikTok() {
  const client = tiktokClient
  if (!client) return

  tiktokClient = null
  tiktokChannel = null

  try {
    await client.disconnect()
  } catch (error) {
    console.error('Erro ao desconectar TikTok:', error)
  } finally {
    client.removeAllListeners()
    if (!tiktokClient) sendTikTokStatus({ status: 'disconnected' })
  }
}

function createTikTokClient(
  channel: string,
  usePortuguese: boolean,
  fallback = false
): TikTokLiveConnection {
  const localeOptions = usePortuguese
    ? {
        webClientParams: {
          app_language: 'pt-BR',
          browser_language: 'pt-BR',
          webcast_language: 'pt-BR'
        },
        webClientHeaders: { 'Accept-Language': 'pt-BR,pt;q=0.9' }
      }
    : undefined
  if (!fallback) return new TikTokLiveConnection(channel, localeOptions)

  // Fallback para casos em que o endpoint WS retorna HTTP 200
  return new TikTokLiveConnection(channel, {
    ...localeOptions,
    connectWithUniqueId: true,
    fetchRoomInfoOnConnect: false,
    wsClientHeaders: {
      Origin: 'https://www.tiktok.com',
      Referer: 'https://www.tiktok.com/'
    }
  })
}

function applyOverlayMode(enabled: boolean) {
  if (!mainWin || mainWin.isDestroyed()) {
    return
  }

  if (enabled) {
    if (platform.isWindows) {
      mainWin.setAlwaysOnTop(true, 'screen-saver')
    } else if (platform.isMacOS) {
      mainWin.setAlwaysOnTop(true, 'floating')
    } else {
      mainWin.setAlwaysOnTop(true)
    }

    mainWin.setIgnoreMouseEvents(true, { forward: true })
    return
  }

  mainWin.setAlwaysOnTop(false)
  mainWin.setIgnoreMouseEvents(false)
}

export const registerIPC = (win: BrowserWindow) => {
  // Atualizar referência da janela principal
  mainWin = win

  // Remover listeners antigos antes de criar novos
  ipcMain.removeAllListeners('setFullScreen')
  ipcMain.removeAllListeners('alwaysOnTop')
  ipcMain.removeAllListeners('set-overlay-mode')
  ipcMain.removeAllListeners('closeFilePreview')
  ipcMain.removeAllListeners('close')
  ipcMain.removeAllListeners('setIgnoreMouseEvents')
  ipcMain.removeAllListeners('open-config')

  // Remover handler anterior se existir
  ipcMain.removeHandler('get-system')
  ipcMain.removeHandler('tiktok-connect')
  ipcMain.removeHandler('tiktok-disconnect')
  ipcMain.removeHandler('get-overlay-url')
  ipcMain.removeHandler('tts-synthesize')

  ipcMain.handle('get-system', () => {
    return process.platform
  })

  ipcMain.handle('get-overlay-url', () => {
    const url = getOverlayUrl()
    const appUrl = getLocalServerUrl()
    const liveUrl = getLiveUrl()
    return url && appUrl && liveUrl
      ? { success: true, url, appUrl, liveUrl }
      : { success: false, error: 'Servidor HTTP local indisponível' }
  })

  ipcMain.handle(
    'tts-synthesize',
    async (
      _event,
      payload: { text?: string; author?: string; voice?: string; rate?: number }
    ) => {
      try {
        const text = typeof payload?.text === 'string' ? payload.text.trim() : ''
        const voice = typeof payload?.voice === 'string' ? payload.voice.trim() : ''
        if (!text || !voice) {
          return { success: false, error: 'Texto ou voz invalida' }
        }

        const audio = await synthesizeLocalSpeech({
          text,
          author: typeof payload.author === 'string' ? payload.author : '',
          voice,
          rate: typeof payload.rate === 'number' ? payload.rate : 1
        })

        return { success: true, audioBase64: audio.toString('base64'), mime: 'audio/wav' }
      } catch (error) {
        console.error('Erro ao sintetizar TTS:', error)
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Erro ao gerar voz'
        }
      }
    }
  )

  ipcMain.handle('tiktok-connect', async (_event, rawChannel: string) => {
    return connectTikTokChannel(rawChannel)
  })

  ipcMain.handle('tiktok-disconnect', async () => {
    return disconnectTikTokChannel()
  })

  ipcMain.on('setFullScreen', (_event, showFullscreen: boolean) => {
    if (mainWin && !mainWin.isDestroyed()) {
      showFullscreen ? mainWin.maximize() : mainWin.unmaximize()
    }
  })

  ipcMain.on('alwaysOnTop', (_event, boolean: boolean) => {
    applyOverlayMode(boolean)
  })

  ipcMain.on('set-overlay-mode', (_event, enabled: boolean) => {
    applyOverlayMode(enabled)
  })

  ipcMain.on('closeFilePreview', () => {
    // Comportamento padrão: minimizar a janela
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.minimize()
    }
  })

  ipcMain.on('close', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.close()
    }
  })

  ipcMain.on('setIgnoreMouseEvents', (_event, value: boolean) => {
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.setIgnoreMouseEvents(value, value ? { forward: true } : undefined)
    }
  })

  ipcMain.on('open-config', () => {
    if (!configWin || configWin.isDestroyed()) {
      configWin = createConfigWindow()
      registerConfigIPC(configWin)

      configWin.on('closed', () => {
        configWin = null
      })
    } else {
      configWin.focus()
    }
  })

  ipcMain.removeHandler('get-config')

  ipcMain.handle('get-config', async () => {
    return loadAppConfig()
  })

  // Remover handler anterior se existir
  ipcMain.removeHandler('fetch-youtube')

  // Handler para fazer requisições ao YouTube (sem restrições de CORS)
  ipcMain.handle('fetch-youtube', async (_event, url: string, payload?: string) => {
    return fetchYouTubeProxy(url, payload)
  })

  ipcMain.removeHandler('fetch-twitch-api')

  ipcMain.handle('fetch-twitch-api', async (_event, url: string) => {
    return fetchTwitchApiProxy(url)
  })

  ipcMain.removeHandler('fetch-kick-channel')

  ipcMain.handle('fetch-kick-channel', async (_event, slug: string) => {
    return fetchKickChannelProxy(slug)
  })

  ipcMain.removeHandler('fetch-kick-realtime')

  ipcMain.handle('fetch-kick-realtime', async (_event, channelId: string) => {
    return fetchKickRealtimeProxy(channelId)
  })

  ipcMain.removeHandler('fetch-emotes-api')

  ipcMain.handle('fetch-emotes-api', async (_event, url: string) => {
    return fetchEmotesApiProxy(url)
  })

  ipcMain.removeHandler('twshot-resolve')

  ipcMain.handle('twshot-resolve', async (_event, service: string, id: string) => {
    return resolveTwshotImage(String(service ?? ''), String(id ?? ''))
  })

  ipcMain.removeHandler('get-app-version')
  ipcMain.handle('get-app-version', () => {
    return app.getVersion()
  })

  // Remover listener antigo antes de criar novo
  if (win && !win.isDestroyed()) {
    win.webContents.removeAllListeners('did-finish-load')
    win.webContents.on('did-finish-load', () => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('main-process-message', new Date().toLocaleString())
      }
    })

    // Limpar referência quando a janela for fechada
    win.on('closed', () => {
      if (mainWin === win) {
        mainWin = null
      }

      void disconnectTikTok()
    })
  }
}

// Função para obter a janela principal atual
export const getMainWindow = (): BrowserWindow | null => {
  return mainWin && !mainWin.isDestroyed() ? mainWin : null
}
