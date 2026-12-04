import { INGEST_RECORDS_URL, forwardIngest, sendForwarded } from '../../_lib/forwardIngest.mjs'

export default async function handler(req, res) {
  try {
    const result = await forwardIngest(globalThis.fetch, req, INGEST_RECORDS_URL)
    await sendForwarded(res, result)
  } catch {
    res.status(502)
    res.setHeader('content-type', 'application/json')
    res.send(JSON.stringify({ error: 'Ingest upstream is unavailable' }))
  }
}
