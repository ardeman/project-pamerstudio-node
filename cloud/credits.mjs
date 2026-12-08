// Org credit ledger helpers for Cloud jobs (docs/saas.md M1).
import { creditsPath } from '../shared/saas.mjs'

const PROJECT = 'pamer-studio'
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`

const toValue = (v) => {
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number' && Number.isInteger(v)) return { integerValue: String(v) }
  if (typeof v === 'number') return { doubleValue: v }
  return { stringValue: String(v) }
}

/**
 * Append a ledger entry and bump org.creditBalance.
 * @param {{ token: string, orgId: string, delta: number, reason: string, brandId?: string, dryRun?: boolean }} opts
 */
export async function recordCredit({ token, orgId, delta, reason, brandId = '', dryRun = false }) {
  const headers = {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    'x-goog-user-project': PROJECT,
  }
  const entry = {
    delta,
    reason,
    brandId,
    at: new Date().toISOString(),
  }
  if (dryRun) {
    console.log('[dry-run] credit', orgId, entry)
    return entry
  }
  const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await fetch(`${DOCS}/${creditsPath(orgId)}/${entryId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      fields: Object.fromEntries(Object.entries(entry).map(([k, v]) => [k, toValue(v)])),
    }),
  }).then(async (r) => {
    if (!r.ok) throw new Error(`credit entry: ${r.status} ${await r.text()}`)
  })

  // Read-modify-write balance (jobs are low frequency; transaction API optional later).
  const orgRes = await fetch(`${DOCS}/orgs/${orgId}`, { headers: { authorization: headers.authorization, 'x-goog-user-project': PROJECT } })
  const orgJson = await orgRes.json()
  const bal = Number(orgJson.fields?.creditBalance?.integerValue
    ?? orgJson.fields?.creditBalance?.doubleValue
    ?? 0)
  const next = bal + delta
  await fetch(`${DOCS}/orgs/${orgId}?updateMask.fieldPaths=creditBalance&updateMask.fieldPaths=updatedAt`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      fields: {
        creditBalance: toValue(next),
        updatedAt: toValue(new Date().toISOString()),
      },
    }),
  }).then(async (r) => {
    if (!r.ok) throw new Error(`credit balance: ${r.status} ${await r.text()}`)
  })
  return { ...entry, balance: next }
}
