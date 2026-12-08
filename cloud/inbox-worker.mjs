// M4: sync comment threads into orgs/.../inbox/{threadId}.
 // Reply path is stubbed until OAuth; first-comment on publish lives in posting-worker.
// Usage: node cloud/inbox-worker.mjs [--dry-run]
import { execFileSync } from 'node:child_process'
import { DOGFOOD_ORG_ID, inboxPath } from '../shared/saas.mjs'

const PROJECT = 'pamer-studio'
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`
const dryRun = process.argv.includes('--dry-run')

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
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } }
  if (v && typeof v === 'object') {
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } }
  }
  return { nullValue: null }
}

async function call(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${text.slice(0, 400)}`)
  try { return JSON.parse(text) } catch { return null }
}

const brands = (await call(`${DOCS}/orgs/${DOGFOOD_ORG_ID}/brands?pageSize=100`)).documents ?? []
let written = 0
for (const brandDoc of brands) {
  const brandId = brandDoc.name.split('/').pop()
  // Placeholder thread so the Inbox UI is not empty before OAuth sync.
  const threadId = 'setup-oauth'
  const payload = {
    network: 'meta',
    status: 'pending_oauth',
    title: 'Connect networks to sync comments',
    body: 'Inbox sync starts after Instagram/Facebook/Threads (then YouTube/TikTok) OAuth is connected for this brand.',
    unread: true,
    updatedAt: new Date().toISOString(),
  }
  console.log(`${brandId}/inbox/${threadId}`, dryRun ? '(dry-run)' : 'upsert')
  if (dryRun) continue
  const path = `${inboxPath(DOGFOOD_ORG_ID, brandId)}/${threadId}`
  const mask = Object.keys(payload).map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&')
  await call(`${DOCS}/${path}?${mask}`, {
    method: 'PATCH',
    body: { fields: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, toValue(v)])) },
  })
  written++
}
console.log(dryRun ? `Dry-run: ${brands.length} brand(s)` : `Inbox shells: ${written}`)
