// M3: pull per-brand daily insights into orgs/.../insights/{day}.
// Until OAuth metrics APIs are wired, writes a shell row so the Insights UI has shape.
// Usage: node cloud/insights-worker.mjs [--dry-run] [--day=YYYY-MM-DD]
import { execFileSync } from 'node:child_process'
import { DOGFOOD_ORG_ID, NETWORKS, insightsPath } from '../shared/saas.mjs'

const PROJECT = 'pamer-studio'
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`
const dryRun = process.argv.includes('--dry-run')
const dayArg = process.argv.find((a) => a.startsWith('--day='))?.slice(6)
const day = dayArg || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

const token = process.env.CLOUD_RUN_JOB
  ? (await (await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'Metadata-Flavor': 'Google' } })).json()).access_token
  : execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim()
const headers = {
  authorization: `Bearer ${token}`,
  'content-type': 'application/json',
  ...(!process.env.CLOUD_RUN_JOB && { 'x-goog-user-project': PROJECT }),
}

const toValue = (v) => {
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number' && Number.isInteger(v)) return { integerValue: String(v) }
  if (typeof v === 'number') return { doubleValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } }
  if (v && typeof v === 'object') {
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } }
  }
  return { nullValue: null }
}

async function call(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${text.slice(0, 400)}`)
  return json
}

const brands = (await call(`${DOCS}/orgs/${DOGFOOD_ORG_ID}/brands?pageSize=100`)).documents ?? []
for (const brandDoc of brands) {
  const brandId = brandDoc.name.split('/').pop()
  const networks = Object.fromEntries(NETWORKS.map((n) => [n, {
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    replies: 0,
    avgWatchPct: null,
    source: 'pending_oauth',
  }]))
  const payload = {
    day,
    networks,
    note: 'Shell metrics until platform insight APIs are connected for this brand.',
    updatedAt: new Date().toISOString(),
  }
  console.log(`${brandId}/${day}`, dryRun ? '(dry-run)' : 'write')
  if (dryRun) continue
  const path = `${insightsPath(DOGFOOD_ORG_ID, brandId)}/${day}`
  const mask = Object.keys(payload).map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&')
  await call(`${DOCS}/${path}?${mask}`, {
    method: 'PATCH',
    body: { fields: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, toValue(v)])) },
  })
}
console.log(`Insights ${day}: ${brands.length} brand(s)`)
