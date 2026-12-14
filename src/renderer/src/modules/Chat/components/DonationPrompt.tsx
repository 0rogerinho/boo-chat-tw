import { useEffect, useRef } from 'react'
import { HeartHandshake, X } from 'lucide-react'
import { DONATION_URL } from '../../../../../shared/donations'
import { getConfigI18n, getDonationPromptI18n, type AppLanguageCode } from '../../../shared/i18n'

const SUPPORT_PROMPT_DISMISSED = 'boochat:donation-prompt-1.3.0-dismissed'

export function DonationPrompt({ language }: { language: AppLanguageCode }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const dismissRef = useRef<HTMLButtonElement>(null)
  const { title, message, dismiss } = getDonationPromptI18n(language)
  const { donateViaLivePix } = getConfigI18n(language)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    try {
      if (localStorage.getItem(SUPPORT_PROMPT_DISMISSED)) return
    } catch {
      // Show the prompt if local storage cannot be read.
    }

    dialog.showModal()
    dismissRef.current?.focus()
  }, [])

  const dismissPrompt = () => {
    try {
      localStorage.setItem(SUPPORT_PROMPT_DISMISSED, '1')
    } catch {
      // The dialog can still close if local storage is unavailable.
    }
    dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault()
        dismissPrompt()
      }}
      aria-labelledby="support-title"
      aria-describedby="support-message"
      className="no-move m-auto max-h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto rounded-lg border border-gray-700 bg-gray-900 p-4 text-white shadow-xl backdrop:bg-black/60"
    >
      <div className="flex items-center gap-2">
        <HeartHandshake size={20} className="shrink-0 text-primary-300" aria-hidden="true" />
        <h2 id="support-title" className="flex-1 text-base font-semibold">{title}</h2>
        <button
          type="button"
          onClick={dismissPrompt}
          aria-label={dismiss}
          className="grid size-7 shrink-0 place-items-center rounded-md text-gray-400 hover:bg-gray-800 hover:text-white"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <p id="support-message" className="mt-2 text-sm leading-relaxed text-gray-300">{message}</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          ref={dismissRef}
          type="button"
          onClick={dismissPrompt}
          className="inline-flex min-h-9 items-center rounded-md px-3 py-1.5 text-sm text-gray-300 hover:bg-gray-800 hover:text-white"
        >
          {dismiss}
        </button>
        <a
          href={DONATION_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={dismissPrompt}
          className="inline-flex min-h-9 items-center rounded-md bg-primary-300 px-3 py-1.5 text-sm font-semibold text-gray-950 hover:bg-primary-200"
        >
          {donateViaLivePix}
        </a>
      </div>
    </dialog>
  )
}
