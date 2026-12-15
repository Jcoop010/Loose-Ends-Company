/**
 * Built-in sample contractor CSV shared by /check and the landing-page preview.
 * Single source of truth so the hero console can never drift from the real
 * browser-local check output.
 */
export const SAMPLE_CONTRACTOR_THREE_COL_CSV = [
  'Transaction Type,Status,Amount',
  'Estimate,Accepted,4850.00',
  'Estimate,Approved,3120.00',
  'Invoice,Overdue,2450.00',
  'Estimate,Signed,1890.00',
  'Invoice,Open,1640.00',
].join('\n')
