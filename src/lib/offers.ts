/**
 * Public offer configuration for the homepage.
 *
 * The $249 pilot does not have a live payment link yet, so every pilot CTA scrolls to the
 * request form (#pilot). When the Stripe Payment Link is ready, paste it here and every
 * "Start my $249 pilot" button switches to Stripe checkout automatically.
 */
export const PILOT_CHECKOUT_URL: string | null = null

export const PILOT_PRICE = '$249'
export const PLAN_PRICE = '$199'

/** Where pilot CTAs point: Stripe checkout when configured, otherwise the request form. */
export const PILOT_HREF: string = PILOT_CHECKOUT_URL ?? '#pilot'
export const PILOT_IS_CHECKOUT: boolean = PILOT_CHECKOUT_URL !== null

/** Sign-up entry for a new $199/mo workspace (opens the "Start workspace" tab on /dashboard). */
export const WORKSPACE_SIGNUP_PATH = '/dashboard?mode=signup'
