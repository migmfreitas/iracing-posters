import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// BASE_PATH is set by the GitHub Pages workflow ("/iracing-posters/", or
// "/iracing-posters/staging/" for the staging copy). Leave it unset for local
// dev or a custom domain served from "/".

// Keeps search engines away from the staging copy.
const noIndexOnStaging = (): Plugin => ({
  name: 'no-index-on-staging',
  transformIndexHtml: () =>
    process.env.VITE_DEPLOY_ENV === 'staging'
      ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' }]
      : [],
})

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), noIndexOnStaging()],
})
