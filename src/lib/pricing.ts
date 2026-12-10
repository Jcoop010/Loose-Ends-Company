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
 */
export const PRICING_OFFERS: readonly PricingOffer[] = [
  {
    key: 'core',
    name: 'Core Plan',
    price: '$199',
    cadence: '/mo',
    detail: 'Flat price · unlimited seats',
    bestFor: 'Shops starting with the free read-only audit',
    action: { label: 'Start free audit', href: '/#audit' },
    primary: true,
  },
  {
    key: 'managed',
    name: 'Managed / Growth Plan',
    price: '$499',
    cadence: '/mo',
    detail: 'Managed review queue',
    bestFor: 'Shops that want the queue worked with them',
    action: { label: 'Talk to Justin', href: '/#audit' },
  },
  {
    key: 'partner',
    name: 'Bookkeeping Firm Partner',
    price: '$499',
    cadence: '/mo',
    detail: '20% recurring revenue share',
    bestFor: 'CPAs and bookkeepers serving trades',
    action: { label: 'Firm checkout', href: STRIPE_CHECKOUT_LINKS.partner, external: true },
  },
  {
    key: 'annual',
    name: 'Annual Plan',
    price: '$999',
    cadence: '/yr',
    detail: 'Unlimited seats · Founding 10 checkout',
    bestFor: 'Owners ready to lock in the year after the audit',
    action: { label: 'Annual checkout', href: STRIPE_CHECKOUT_LINKS.annual, external: true },
  },
  {
    key: 'shadow',
    name: '48-Hour Read-Only Shadow Audit',
    price: '$1,500',
    cadence: ' one-time',
    detail: 'Read-only proof · Deep Recovery Sprint checkout',
    bestFor: 'Owners who want the leaks checked first',
    action: { label: 'Book the audit', href: STRIPE_CHECKOUT_LINKS.shadowAudit, external: true },
  },
]
