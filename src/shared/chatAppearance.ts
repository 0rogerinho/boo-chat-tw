export const CHAT_MESSAGE_LAYOUTS = ['inline', 'stacked'] as const
export const CHAT_EVENT_HIGHLIGHTS = ['standard', 'accent', 'tinted', 'outlined'] as const

export type ChatMessageLayout = (typeof CHAT_MESSAGE_LAYOUTS)[number]
export type ChatEventHighlight = (typeof CHAT_EVENT_HIGHLIGHTS)[number]

export const CHAT_EVENT_HIGHLIGHT_OPACITY: Record<ChatEventHighlight, number> = {
  standard: 100,
  accent: 100,
  tinted: 16,
  outlined: 55
}

export const DEFAULT_CUSTOM_HIGHLIGHT_COLOR = '#38bdf8'

export const DEFAULT_CHAT_APPEARANCE = {
  messageLayout: 'inline',
  eventHighlight: 'standard',
  eventHighlightColor: null,
  eventHighlightOpacity: null
} as const

export function parseChatMessageLayout(value: unknown): ChatMessageLayout {
  return (
    CHAT_MESSAGE_LAYOUTS.find((layout) => layout === value) ?? DEFAULT_CHAT_APPEARANCE.messageLayout
  )
}

export function parseChatEventHighlight(value: unknown): ChatEventHighlight {
  return (
    CHAT_EVENT_HIGHLIGHTS.find((style) => style === value) ?? DEFAULT_CHAT_APPEARANCE.eventHighlight
  )
}
