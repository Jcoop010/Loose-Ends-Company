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
 *
 * This catalog is retained for the existing Stripe payment links and the
 * pricing/checkout regression contracts. Public pages render
 * PUBLIC_PRICING_TIERS below.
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
    detail: 'Read-only proof before switching',
    bestFor: 'Owners who want the leaks checked first',
    action: { label: 'Book the audit', href: STRIPE_CHECKOUT_LINKS.shadowAudit, external: true },
  },
]

export interface FoundingAnnualOffer {
  original: string
  price: string
  savings: string
  href: string
}

export interface PublicPricingTier {
  key: string
  name: string
  price: string
  cadence: string
  tagline: string
  features: readonly string[]
  action: PricingAction
  secondaryAction?: PricingAction
  featured?: boolean
  foundingAnnual?: FoundingAnnualOffer
}

/**
 * The three non-overlapping tiers rendered on public surfaces:
 * free local check, flat Core Plan, and the managed / firm partner path.
 */
export const PUBLIC_PRICING_TIERS: readonly PublicPricingTier[] = [
  {
    key: 'check',
    name: 'Free Self-Serve Check',
    price: '$0',
    cadence: ' forever',
    tagline: '100% browser-local 3-column CSV scan',
    features: [
      'Zero login · zero server upload',
      'Ranked leaks with category totals',
      'Same engine used by the Core Plan audit',
    ],
    action: { label: 'Run Free Check', href: '/check' },
  },
  {
    key: 'core',
    name: 'Core Plan',
    price: '$199',
    cadence: '/mo',
    tagline: 'Flat price · unlimited seats · every workspace',
    features: [
      'Command Center · CRM · Quotes & E-Sign · Invoices & AR',
      'Agent Ledger with 1-Click Undo',
      'Field Co-Pilot: live camera + voice staging',
      'Human approval before every customer write',
    ],
    action: { label: 'Get My Free 48-Hour Leak Audit', href: '/#audit' },
    secondaryAction: {
      label: 'Founding 10 annual checkout',
      href: STRIPE_CHECKOUT_LINKS.annual,
      external: true,
    },
    featured: true,
    foundingAnnual: {
      original: '$2,388/yr',
      price: '$999/yr',
      savings: 'save 58%',
      href: STRIPE_CHECKOUT_LINKS.annual,
    },
  },
  {
    key: 'partner',
    name: 'Managed / Bookkeeping Partner',
    price: '$499',
    cadence: '/mo',
    tagline: 'Managed review queue, or a firm partner seat',
    features: [
      'We work the review queue with your shop',
      'OR up to 15 client workspaces',
      '20% recurring rev-share for CPAs & bookkeepers',
      'Same human-in-the-loop guardrails per client',
    ],
    action: { label: 'Talk to Justin', href: '/#audit' },
    secondaryAction: {
      label: 'Firm checkout',
      href: STRIPE_CHECKOUT_LINKS.partner,
      external: true,
    },
  },
]

