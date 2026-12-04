import { forwardIngest, ingestWebhookUrl, sendForwarded } from '../../../_lib/forwardIngest.mjs'

export default async function handler(req, res) {
  try {
    const slugValue = req.query?.sourceSlug
    const slug = Array.isArray(slugValue) ? slugValue[0] : slugValue
    const result = await forwardIngest(globalThis.fetch, req, ingestWebhookUrl(slug))
    await sendForwarded(res, result)
  } catch (err) {
    const missingSlug = err instanceof Error && err.message === 'Webhook source slug is required.'
    res.status(missingSlug ? 400 : 502)
    res.setHeader('content-type', 'application/json')
    res.send(JSON.stringify({ error: missingSlug ? err.message : 'Ingest upstream is unavailable' }))
  }
}
