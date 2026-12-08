// Client helpers for multi-brand SaaS surfaces (docs/saas.md).
export const DOGFOOD_ORG_ID = 'pamer-owner'
export const BOOTSTRAP_OWNER_EMAIL = 'are.theman@gmail.com'
export const PUBLIC_SIGNUP = false
export const NETWORKS = [
  { id: 'youtube', label: 'YouTube Shorts' },
  { id: 'instagram', label: 'Instagram Reels' },
  { id: 'facebook', label: 'Facebook Reels' },
  { id: 'threads', label: 'Threads' },
  { id: 'tiktok', label: 'TikTok' },
]

export const brandRef = (db, orgId, brandId) =>
  // dynamic import paths avoided — callers pass firestore doc()
  ({ orgId, brandId, path: `orgs/${orgId}/brands/${brandId}` })

/** Ensure dogfood org membership + user profile for the signed-in user. */
export async function ensureDogfoodAccess({ db, user, doc, setDoc, getDoc, serverTimestamp }) {
  const uid = user.uid
  const email = user.email
  const userRef = doc(db, 'users', uid)
  const memberRef = doc(db, 'orgs', DOGFOOD_ORG_ID, 'members', uid)
  const orgRef = doc(db, 'orgs', DOGFOOD_ORG_ID)

  const isBootstrap = email === BOOTSTRAP_OWNER_EMAIL
  if (!isBootstrap && !PUBLIC_SIGNUP) {
    const member = await getDoc(memberRef)
    if (!member.exists()) return { allowed: false, orgId: null, reason: 'not_a_member' }
    await setDoc(userRef, {
      email,
      orgIds: [DOGFOOD_ORG_ID],
      defaultOrgId: DOGFOOD_ORG_ID,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    return { allowed: true, orgId: DOGFOOD_ORG_ID }
  }

  if (isBootstrap) {
    await setDoc(orgRef, {
      name: 'Pamer Studio',
      plan: 'dogfood',
      creditBalance: 0,
      publicSignup: false,
      createdBy: uid,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    await setDoc(memberRef, {
      role: 'owner',
      email,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    await setDoc(userRef, {
      email,
      orgIds: [DOGFOOD_ORG_ID],
      defaultOrgId: DOGFOOD_ORG_ID,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    return { allowed: true, orgId: DOGFOOD_ORG_ID }
  }

  // M5 public path (flag off for now)
  return { allowed: false, orgId: null, reason: 'signup_closed' }
}

export function emptyConnections() {
  return Object.fromEntries(NETWORKS.map((n) => [n.id, { status: 'disconnected', account: null }]))
}
