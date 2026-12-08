// Seed dogfood org + brand stubs from legacy projects/. Content stays in projects/.
// Usage: node cloud/migrate-tenancy.mjs [--dry-run]
import { execFileSync } from 'node:child_process'
import { DOGFOOD_ORG_ID, DOGFOOD_ORG_NAME, BOOTSTRAP_OWNER_EMAIL } from '../shared/saas.mjs'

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

const fromValue = (v) =>
  'stringValue' in v ? v.stringValue
  : 'booleanValue' in v ? v.booleanValue
  : 'integerValue' in v ? Number(v.integerValue)
  : 'doubleValue' in v ? v.doubleValue
  : 'timestampValue' in v ? v.timestampValue
  : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(fromValue)
  : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, fromValue(x)]))
  : null

const toValue = (v) => {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number' && Number.isInteger(v)) return { integerValue: String(v) }
  if (typeof v === 'number') return { doubleValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } }
  if (typeof v === 'object') {
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } }
  }
  return { stringValue: String(v) }
}

async function call(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${text.slice(0, 500)}`)
  return json
}

async function patchDoc(path, fields, mask) {
  const qs = mask.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&')
  if (dryRun) {
    console.log(`[dry-run] PATCH ${path}`, fields)
    return
  }
  await call(`${DOCS}/${path}?${qs}`, {
    method: 'PATCH',
    body: { fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, toValue(v)])) },
  })
}

const projects = (await call(`${DOCS}/projects?pageSize=100`)).documents ?? []
console.log(`Found ${projects.length} project(s)`)

await patchDoc(`orgs/${DOGFOOD_ORG_ID}`, {
  name: DOGFOOD_ORG_NAME,
  plan: 'dogfood',
  creditBalance: 0,
  publicSignup: false,
  updatedAt: new Date().toISOString(),
}, ['name', 'plan', 'creditBalance', 'publicSignup', 'updatedAt'])

for (const doc of projects) {
  const id = doc.name.split('/').pop()
  const fields = Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, fromValue(v)]))
  const name = fields.name || id
  await patchDoc(`orgs/${DOGFOOD_ORG_ID}/brands/${id}`, {
    name,
    projectId: id,
    status: 'active',
    updatedAt: new Date().toISOString(),
  }, ['name', 'projectId', 'status', 'updatedAt'])
  console.log(`brand ${id} (${name})`)
}

console.log(`
Next (once): open the web app signed in as ${BOOTSTRAP_OWNER_EMAIL} so the client
writes users/{uid} + orgs/${DOGFOOD_ORG_ID}/members/{uid}, or set membership by hand.

${dryRun ? 'Dry-run only — no writes.' : 'Org + brands upserted.'}
`)
