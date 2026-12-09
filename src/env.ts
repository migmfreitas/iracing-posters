// Which copy of the site this build is. The Pages workflow sets VITE_DEPLOY_ENV:
// "production" for the public site, "staging" for the test copy under /staging/.
// Local dev leaves it unset.
export type DeployEnv = 'production' | 'staging' | 'local'

const raw = import.meta.env.VITE_DEPLOY_ENV
export const DEPLOY_ENV: DeployEnv = raw === 'production' || raw === 'staging' ? raw : 'local'
export const IS_PRODUCTION = DEPLOY_ENV === 'production'

// Branch the admin page reads and saves. Only production edits main; staging
// and local dev edit the staging branch, which is published with "Publish to live".
export const DATA_BRANCH = IS_PRODUCTION ? 'main' : 'staging'

// Staging shares the browser storage of the live site (same github.io origin),
// so its keys get a prefix to keep test data away from people's real posters.
export const storageKey = (key: string) => (DEPLOY_ENV === 'staging' ? `staging:${key}` : key)

// Links between the two copies, worked out from where this build is served.
const base = import.meta.env.BASE_URL
export const LIVE_URL = DEPLOY_ENV === 'staging' ? base.replace(/staging\/$/, '') : base
export const STAGING_URL = IS_PRODUCTION ? `${base}staging/` : base
