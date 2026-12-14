import { Circle, LayoutList, Paintbrush, Type } from 'lucide-react'
import {
  CHAT_EVENT_HIGHLIGHTS,
  CHAT_EVENT_HIGHLIGHT_OPACITY,
  CHAT_MESSAGE_LAYOUTS,
  DEFAULT_CUSTOM_HIGHLIGHT_COLOR,
  parseChatEventHighlight,
  parseChatMessageLayout,
  type ChatEventHighlight,
  type ChatMessageLayout
} from '../../../../../shared/chatAppearance'
import {
  getChatAppearanceI18n,
  getTikTokEventText,
  type AppLanguageCode,
  type getConfigI18n
} from '../../../shared/i18n'
import { hexToRgba } from '../../../shared/utils/color'
import { TikTokActionNotice } from '../../Chat/components/TikTokActionNotice'
import { FieldLabel } from './FieldLabel'
import {
  ColorField,
  SelectField,
  SettingCard,
  SettingSwitch,
  SliderField,
  settingStackClass
} from './SettingUi'

const FONT_WEIGHTS = [300, 400, 500, 600, 700] as const

type ConfigI18n = ReturnType<typeof getConfigI18n>

type AppearanceSettingProps = {
  i18n: ConfigI18n
  language: AppLanguageCode
  inputClass: string
  fontSize: number
  fontWeight: number
  background: string
  opacity: number
  platformColorDot: boolean
  messageLayout: ChatMessageLayout
  eventHighlight: ChatEventHighlight
  eventHighlightColor: string | null
  eventHighlightOpacity: number | null
  onFontSizeChange: (size: number) => void
  onFontWeightChange: (weight: number) => void
  onBackgroundChange: (color: string) => void
  onOpacityChange: (opacity: number) => void
  onPlatformColorDotChange: (enabled: boolean) => void
  onMessageLayoutChange: (layout: ChatMessageLayout) => void
  onEventHighlightChange: (highlight: ChatEventHighlight) => void
  onEventHighlightColorChange: (color: string | null) => void
  onEventHighlightOpacityChange: (opacity: number | null) => void
}

export function AppearanceSetting({
  i18n,
  language,
  inputClass,
  fontSize,
  fontWeight,
  background,
  opacity,
  platformColorDot,
  messageLayout,
  eventHighlight,
  eventHighlightColor,
  eventHighlightOpacity,
  onFontSizeChange,
  onFontWeightChange,
  onBackgroundChange,
  onOpacityChange,
  onPlatformColorDotChange,
  onMessageLayoutChange,
  onEventHighlightChange,
  onEventHighlightColorChange,
  onEventHighlightOpacityChange
}: AppearanceSettingProps) {
  const text = getChatAppearanceI18n(language)
  const previewBackground = hexToRgba(background, opacity)
  const stacked = messageLayout === 'stacked'
  const highlightOpacity = eventHighlightOpacity ?? CHAT_EVENT_HIGHLIGHT_OPACITY[eventHighlight]

  return (
    <div className={settingStackClass}>
      <SettingCard icon={LayoutList} title={text.title} helpAriaLabel={i18n.helpAriaLabel}>
        <SelectField
          id="chat-message-layout"
          label={text.layout}
          helpAriaLabel={i18n.helpAriaLabel}
          value={messageLayout}
          onChange={(value) => onMessageLayoutChange(parseChatMessageLayout(value))}
        >
          {CHAT_MESSAGE_LAYOUTS.map((layout) => (
            <option key={layout} value={layout}>
              {text.layouts[layout]}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="chat-event-highlight"
          label={text.highlight}
          helpAriaLabel={i18n.helpAriaLabel}
          value={eventHighlight}
          onChange={(value) => onEventHighlightChange(parseChatEventHighlight(value))}
        >
          {CHAT_EVENT_HIGHLIGHTS.map((highlight) => (
            <option key={highlight} value={highlight}>
              {text.highlights[highlight]}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="chat-event-color-mode"
          label={text.highlightColor}
          helpAriaLabel={i18n.helpAriaLabel}
          value={eventHighlightColor === null ? 'default' : 'custom'}
          onChange={(mode) =>
            onEventHighlightColorChange(mode === 'custom' ? DEFAULT_CUSTOM_HIGHLIGHT_COLOR : null)
          }
        >
          <option value="default">{text.defaultHighlightColors}</option>
          <option value="custom">{text.customHighlightColor}</option>
        </SelectField>
        {eventHighlightColor !== null && (
          <ColorField
            id="chat-event-custom-color"
            label={text.customHighlightColor}
            helpAriaLabel={i18n.helpAriaLabel}
            color={eventHighlightColor}
            placeholder={DEFAULT_CUSTOM_HIGHLIGHT_COLOR}
            inputClass={inputClass}
            onChange={onEventHighlightColorChange}
          />
        )}
        {eventHighlight !== 'standard' && (
          <div className="space-y-1">
            <SliderField
              id="chat-event-opacity"
              label={text.highlightOpacity}
              helpAriaLabel={i18n.helpAriaLabel}
              value={highlightOpacity}
              display={`${highlightOpacity}%`}
              min={0}
              max={100}
              minLabel="0%"
              maxLabel="100%"
              onChange={onEventHighlightOpacityChange}
            />
            {eventHighlightOpacity !== null && (
              <button
                type="button"
                className="rounded-sm text-xs font-medium text-primary-300 hover:text-primary-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
                onClick={() => onEventHighlightOpacityChange(null)}
              >
                {text.resetHighlightOpacity}
              </button>
            )}
          </div>
        )}
        <figure className="space-y-2 rounded-md border border-gray-700 bg-gray-900 p-3">
          <figcaption className="text-xs font-medium text-gray-400">{text.preview}</figcaption>
          <div
            className="rounded px-1 text-gray-100"
            style={{ fontSize, backgroundColor: previewBackground }}
          >
            <span className={stacked ? 'block font-semibold leading-tight' : 'font-semibold'}>
              Alex{stacked ? '' : ': '}
            </span>
            <span className={stacked ? 'block leading-tight' : undefined}>
              {text.sampleMessage}
            </span>
          </div>
          <div className="rounded" style={{ backgroundColor: previewBackground }}>
            <TikTokActionNotice
              kind="tiktokFollow"
              message={getTikTokEventText(language, { kind: 'tiktokFollow' })}
              username="Alex"
              fontSize={fontSize}
              platformColorDot={platformColorDot}
              messageLayout={messageLayout}
              highlight={eventHighlight}
              highlightColor={eventHighlightColor}
              highlightOpacity={eventHighlightOpacity}
            />
          </div>
          <div className="rounded" style={{ backgroundColor: previewBackground }}>
            <TikTokActionNotice
              kind="tiktokGift"
              gift={{ kind: 'tiktokGift', giftName: 'Rose', count: 3 }}
              language={language}
              message=""
              username="Alex"
              fontSize={fontSize}
              platformColorDot={platformColorDot}
              messageLayout={messageLayout}
              highlight={eventHighlight}
              highlightColor={eventHighlightColor}
              highlightOpacity={eventHighlightOpacity}
            />
          </div>
        </figure>
      </SettingCard>

      <SettingCard
        icon={Type}
        title={i18n.fontTitle}
        help={i18n.fontSizeHelp}
        helpAriaLabel={i18n.helpAriaLabel}
      >
        <SliderField
          id="font-size"
          label={i18n.fontSizeLabel}
          help={i18n.fontSizeHelp}
          helpAriaLabel={i18n.helpAriaLabel}
          value={fontSize}
          display={`${fontSize}px`}
          min={10}
          max={24}
          minLabel="10px"
          maxLabel="24px"
          onChange={onFontSizeChange}
        />

        <SelectField
          id="font-weight"
          label={i18n.fontWeightLabel}
          help={i18n.fontWeightHelp}
          helpAriaLabel={i18n.helpAriaLabel}
          value={String(fontWeight)}
          onChange={(value) => onFontWeightChange(parseInt(value, 10))}
        >
          {FONT_WEIGHTS.map((weight) => (
            <option key={weight} value={weight}>
              {i18n.fontWeights[weight]} ({weight})
            </option>
          ))}
        </SelectField>
      </SettingCard>

      <SettingCard
        icon={Paintbrush}
        title={i18n.bgTitle}
        help={i18n.bgDescription}
        helpAriaLabel={i18n.helpAriaLabel}
      >
        <ColorField
          id="background-color"
          label={i18n.bgColorLabel}
          help={i18n.bgDescription}
          helpAriaLabel={i18n.helpAriaLabel}
          color={background}
          placeholder={i18n.bgPlaceholder}
          inputClass={inputClass}
          onChange={onBackgroundChange}
        />
        <SliderField
          id="bg-opacity"
          label={i18n.bgOpacityLabel}
          help={i18n.bgOpacityHelp}
          helpAriaLabel={i18n.helpAriaLabel}
          value={opacity}
          display={`${opacity}%`}
          min={0}
          max={100}
          minLabel={i18n.mutedLabel}
          maxLabel={i18n.maxLabel}
          onChange={onOpacityChange}
        />
      </SettingCard>

      <SettingCard
        icon={Circle}
        title={i18n.platformColorDotTitle}
        help={i18n.platformColorDotHelp}
        helpAriaLabel={i18n.helpAriaLabel}
        hint={i18n.platformColorDotHelp}
      >
        <div className="flex items-center justify-between gap-3">
          <FieldLabel as="span" help={i18n.platformColorDotHelp} helpAriaLabel={i18n.helpAriaLabel}>
            {i18n.platformColorDotLabel}
          </FieldLabel>
          <SettingSwitch
            checked={platformColorDot}
            label={platformColorDot ? i18n.emotesOn : i18n.emotesOff}
            onChange={onPlatformColorDotChange}
          />
        </div>
      </SettingCard>
    </div>
  )
}
