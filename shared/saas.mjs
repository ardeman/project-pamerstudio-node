// Paths and constants for multi-brand SaaS tenancy (see docs/saas.md).
export const DOGFOOD_ORG_ID = 'pamer-owner'
export const DOGFOOD_ORG_NAME = 'Pamer Studio'
export const BOOTSTRAP_OWNER_EMAIL = 'are.theman@gmail.com'
export const PUBLIC_SIGNUP = false // M5: flip when dogfood M2–M3 is stable

export const NETWORKS = ['youtube', 'instagram', 'facebook', 'threads', 'tiktok']

export const brandPath = (orgId, brandId) => `orgs/${orgId}/brands/${brandId}`
export const memberPath = (orgId, uid) => `orgs/${orgId}/members/${uid}`
export const connectionPath = (orgId, brandId, network) =>
  `${brandPath(orgId, brandId)}/connections/${network}`
export const scheduledPostsPath = (orgId, brandId) =>
  `${brandPath(orgId, brandId)}/scheduledPosts`
export const insightsPath = (orgId, brandId) =>
  `${brandPath(orgId, brandId)}/insights`
export const inboxPath = (orgId, brandId) =>
  `${brandPath(orgId, brandId)}/inbox`
export const creditsPath = (orgId) => `orgs/${orgId}/credits`

/** Secret Manager id for a brand network token (never store the value in Firestore). */
export const connectionSecretId = (orgId, brandId, network) =>
  `oauth-${orgId}-${brandId}-${network}`.replace(/[^a-z0-9-]/gi, '-').toLowerCase()
