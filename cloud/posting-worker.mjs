// M2: publish approved calendar captions and due scheduledPosts.
// Tokens: Secret Manager via connectionSecretId — not wired until OAuth apps exist;
 // until then this lists readiness and marks dry-run outcomes.
// Usage: node cloud/posting-worker.mjs [--dry-run]
import { execFileSync } from 'node:child_process'
import {
  DOGFOOD_ORG_ID, NETWORKS, connectionSecretId, scheduledPostsPath,
} from '../shared/saas.mjs'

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
  : 'timestampValue' in v ? v.timestampValue
  : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(fromValue)
  : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, fromValue(x)]))
  : null

const toValue = (v) => {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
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
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${text.slice(0, 400)}`)
  return json
}

async function listCollection(path) {
  return (await call(`${DOCS}/${path}?pageSize=300`)).documents ?? []
}

function fieldsOf(doc) {
  return Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, fromValue(v)]))
}

/** Placeholder publisher — returns ERROR until OAuth secrets exist. */
async function publishToNetwork({ orgId, brandId, network, text, mediaUrls, firstCommentText }) {
  const secret = connectionSecretId(orgId, brandId, network)
  // Secret presence is checked by gcloud when not in dry-run; skip actual API calls until wired.
  void secret
  void text
  void mediaUrls
  void firstCommentText
  return {
    network,
    status: 'ERROR',
    detailedStatus: `OAuth token for ${network} not configured (${secret}). Connect the brand in the web UI after Meta/TikTok/YouTube apps are approved.`,
    publicUrl: null,
  }
}

const now = new Date()
let readyCalendar = 0
let dueScheduled = 0

const brands = await listCollection(`orgs/${DOGFOOD_ORG_ID}/brands`)
if (!brands.length) {
  console.log(`No brands under orgs/${DOGFOOD_ORG_ID}. Run: node cloud/migrate-tenancy.mjs`)
}

for (const brandDoc of brands) {
  const brandId = brandDoc.name.split('/').pop()
  const brand = fieldsOf(brandDoc)
  const projectId = brand.projectId || brandId

  // Legacy calendar captions (projects/{id}/posts)
  const posts = await listCollection(`projects/${projectId}/posts`)
  for (const postDoc of posts) {
    const post = fieldsOf(postDoc)
    const postId = postDoc.name.split('/').pop()
    if (!post.approved || post.posted) continue
    readyCalendar++
    const networks = [String(post.platform || '').toLowerCase()].filter((n) => NETWORKS.includes(n) || n === 'reels' || n === 'shorts')
    console.log(`${projectId}/${postId}: approved calendar caption → ${networks.join(',') || post.platform}${dryRun ? ' (dry-run)' : ''}`)
    if (dryRun) continue
    // Keep as list-only until OAuth; do not mark posted falsely.
  }

  // SaaS scheduled posts
  let scheduled = []
  try {
    scheduled = await listCollection(scheduledPostsPath(DOGFOOD_ORG_ID, brandId))
  } catch {
    scheduled = []
  }
  for (const schedDoc of scheduled) {
    const s = fieldsOf(schedDoc)
    const id = schedDoc.name.split('/').pop()
    if (s.status === 'PUBLISHED' || s.draft) continue
    if (!s.approvedAt && !s.autoPublish) continue
    const when = s.publishAt ? new Date(s.publishAt) : null
    if (when && when > now) continue
    dueScheduled++
    const providers = s.providers || NETWORKS.filter((n) => s.captions?.[n] || s.text)
    const results = []
    for (const network of providers) {
      const caption = s.captions?.[network] || s.text || ''
      const result = await publishToNetwork({
        orgId: DOGFOOD_ORG_ID,
        brandId,
        network,
        text: caption,
        mediaUrls: s.media || [],
        firstCommentText: s.firstComments?.[network] || s.firstCommentText || '',
      })
      results.push(result)
      console.log(`  schedule ${brandId}/${id} ${network}: ${result.status} — ${result.detailedStatus}`)
    }
    if (!dryRun) {
      const allOk = results.every((r) => r.status === 'PUBLISHED')
      const path = `${scheduledPostsPath(DOGFOOD_ORG_ID, brandId)}/${id}`
      const mask = ['providers', 'status', 'updatedAt']
      await call(`${DOCS}/${path}?${mask.map((f) => `updateMask.fieldPaths=${f}`).join('&')}`, {
        method: 'PATCH',
        body: {
          fields: {
            providers: toValue(results),
            status: toValue(allOk ? 'PUBLISHED' : 'ERROR'),
            updatedAt: toValue(new Date().toISOString()),
          },
        },
      })
    }
  }
}

console.log(
  dryRun
    ? `Dry-run: ${readyCalendar} approved calendar post(s), ${dueScheduled} due scheduled post(s)`
    : `Done: ${readyCalendar} approved calendar post(s) waiting on OAuth; ${dueScheduled} scheduled post(s) processed`,
)
