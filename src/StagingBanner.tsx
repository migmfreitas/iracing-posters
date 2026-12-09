import { DEPLOY_ENV, LIVE_URL } from './env'

// A thin strip across the top of the staging copy, so it is never mistaken for the live site.
export default function StagingBanner() {
  if (DEPLOY_ENV !== 'staging') return null
  return (
    <div className="staging-banner" role="note">
      <strong>Staging</strong> · a test copy, not the public site. Saved posters here are kept apart from the live site.{' '}
      <a href={LIVE_URL}>Open the live site</a>
    </div>
  )
}
