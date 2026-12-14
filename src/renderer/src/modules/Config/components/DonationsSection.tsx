import { ExternalLink } from 'lucide-react'
import booChatLogo from '../../../../../../resources/icon.png'
import { DONATION_URL } from '../../../../../shared/donations'
import type { getConfigI18n } from '../../../shared/i18n'

export function DonationsSection({ i18n }: { i18n: ReturnType<typeof getConfigI18n> }) {
  return (
    <section
      aria-labelledby="donations-heading"
      className="mx-auto max-w-xl overflow-hidden rounded-[14px] border border-gray-700 bg-gray-950/60"
    >
      <div className="space-y-4 bg-[radial-gradient(ellipse_at_top_left,rgba(14,165,233,0.14),transparent_70%)] px-5 py-6">
        <div className="flex items-center gap-3.5">
          <img
            src={booChatLogo}
            alt=""
            className="size-14 shrink-0 rounded-full ring-1 ring-white/15"
          />
          <h2 id="donations-heading" className="text-2xl font-semibold tracking-tight text-white">
            {i18n.donationsHeading}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-gray-300">
          {i18n.donationsDescription}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-4 border-t border-gray-800 bg-gray-900/70 px-5 py-4">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-gray-400">{i18n.donationTitle}</p>
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-gray-300">
            <strong className="text-3xl font-semibold leading-none tracking-tight text-white">
              R$ 1
            </strong>
            <span>{i18n.donationOrMore}</span>
          </p>
        </div>
        <a
          href={DONATION_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-[7px] bg-primary-300 px-4 py-2 text-sm font-semibold text-gray-950 transition-colors hover:bg-primary-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
        >
          {i18n.donateViaLivePix}
          <ExternalLink size={15} className="shrink-0" aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}
