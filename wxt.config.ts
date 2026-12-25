import type { UserConfig } from 'wxt'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { version } from './package.json'

export default {
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  zip: {
    name: 'better-trading-plus',
    artifactTemplate: '{{name}}-{{version}}-{{browser}}.zip',
    sourcesTemplate: '{{name}}-{{version}}-sources.zip',
    excludeSources: [
      '.env*',
      '**/.env*',
      '.dev-profiles/**',
      '.output/**',
      '.wxt/**',
      'node_modules/**',
      'web-ext.config.ts',
    ],
  },
  manifest: {
    name: 'PoE Better Trading+',
    description: 'Search enhancements for Path of Exile trading.',
    permissions: ['storage'],
    host_permissions: ['https://poe.ninja/*'],
    web_accessible_resources: [
      {
        resources: ['assets/images/*', 'item-capture.js', 'live-search.js', 'search-history.js'],
        matches: [
          '*://*.pathofexile.com/*',
          '*://pathofexile.com/*',
          '*://*.pathofexile2.com/*',
          '*://pathofexile2.com/*',
        ],
      },
    ],
    icons: { 128: 'assets/images/logo.png' },
    browser_specific_settings: {
      gecko: {
        // No id on first AMO submission: the placeholder is taken by the
        // original add-on, so let AMO assign a fresh GUID, then set it in .env.release.
        ...(process.env.FIREFOX_EXTENSION_ID ? { id: process.env.FIREFOX_EXTENSION_ID } : {}),
        data_collection_permissions: {
          required: ['none'],
        },
      },
    },
  },
  vite: async () => {
    const { default: tailwindcss } = await import('@tailwindcss/vite')
    return {
      plugins: [
        tailwindcss(),
        {
          name: 'current-changelog',
          resolveId(id) {
            if (id === '#current-changelog?raw') return '\0current-changelog'
          },
          load(id) {
            if (id === '\0current-changelog')
              return `export default ${JSON.stringify(readFileSync(resolve(`changelogs/${version}.md`), 'utf8'))}`
          },
        },
      ],
    }
  },
} satisfies UserConfig
