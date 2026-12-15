export const STRIPE_CHECKOUT_LINKS = {
  annual: 'https://buy.stripe.com/fZu6oI19agDs6yMc807Zu07',
  partner: 'https://buy.stripe.com/fZubJ24lmbj86yMdc47Zu08',
  shadowAudit: 'https://buy.stripe.com/dRm00k7xy1IybT6eg87Zu06',
} as const

export interface PricingAction {
  label: string
  href: string
  external?: boolean
}

export interface PricingOffer {
  key: string
  name: string
  price: string
  cadence: string
  detail: string
  bestFor: string
  action: PricingAction
  primary?: boolean
}

/**
 * Single source of truth for public pricing copy and checkout links.
 * Keep this aligned across the landing page and /check.
 * Existing live Stripe checkout URLs are preserved verbatim.
 */
export const PRICING_OFFERS: readonly PricingOffer[] = [
  {
    key: 'free-check',
    name: 'Free 60-Sec Browser-Local Check',
    price: '$0',
    cadence: '',
    detail: 'Zero signup · zero OAuth · anonymized CSV',
    bestFor: 'Any owner who wants proof before a call',
    action: { label: 'Run free check', href: '/check' },
    primary: true,
  },
  {
    key: 'pilot',
    name: 'Done-For-You 48-Hr Pilot',
    price: '$249',
    cadence: ' one-time',
    detail: '$500+ found or $0 guarantee',
    bestFor: 'Owners who want the queue worked for them',
    action: { label: 'Request the pilot', href: '/#audit' },
  },
  {
    key: 'single-shop',
    name: 'Single-Shop Unlimited Seats',
    price: '$199',
    cadence: '/mo',
    detail: 'Unlimited seats · one shop',
    bestFor: 'Shops running their own recovery queue',
    action: { label: 'Start with an audit', href: '/#audit' },
  },
  {
    key: 'founding',
    name: 'Founding 10 Annual Pass',
    price: '$999',
    cadence: '/yr',
    detail: 'Unlimited seats · founding cohort',
    bestFor: 'Owners ready to lock in a year after the audit',
    action: { label: 'Annual checkout', href: STRIPE_CHECKOUT_LINKS.annual, external: true },
  },
  {
    key: 'partner',
    name: 'Bookkeeping Firm Partner License',
    price: '$499',
    cadence: '/mo',
    detail: 'Up to 15 trades clients · or 20% recurring rev-share',
    bestFor: 'CPAs and bookkeepers serving trades',
    action: { label: 'Firm checkout', href: STRIPE_CHECKOUT_LINKS.partner, external: true },
  },
  {
    key: 'sprint',
    name: '48-Hr Deep Recovery Sprint',
    price: '$1,500',
    cadence: ' one-time',
    detail: 'Full 12-month audit',
    bestFor: 'Owners who want the whole year checked at once',
    action: { label: 'Book the sprint', href: STRIPE_CHECKOUT_LINKS.shadowAudit, external: true },
  },
]
