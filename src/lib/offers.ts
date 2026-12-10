/**
 * Single public offer: $199/mo with unlimited seats.
 * The free wedge is the browser-local CSV check at /check.
 * The paid audit form lives at #audit; checkout uses STRIPE_PRICE_ID_REVENUE_RECOVERY.
 */
export const PLAN_PRICE = '$199'
export const PLAN_LABEL = '$199/mo · unlimited seats'
export const AUDIT_HREF = '#audit'

/** @deprecated Use PLAN_PRICE. Kept so older imports still resolve to the live offer. */
export const PILOT_PRICE = PLAN_PRICE
/** @deprecated Use AUDIT_HREF. */
export const PILOT_HREF = AUDIT_HREF
