import { build } from 'esbuild'
import { readFileSync, mkdirSync, cpSync, writeFileSync, rmSync } from 'node:fs'
import associations from './associations.cjs'
import app from '../app.json' with { type: 'json' }
const out = 'dist/web'
const dir = 'packages/verifier-web'
rmSync(out, { force: true, recursive: true })
mkdirSync(out, { recursive: true })
for (const file of ['index.html', 'embed.html', 'reader.css', 'art'])
  cpSync(dir + '/' + file, out + '/' + file, { recursive: true })
cpSync('docs/proofs/passcheck-1.schema.json', out + '/passcheck-1.schema.json')
const outfit = 'node_modules/@expo-google-fonts/outfit'
cpSync(outfit + '/700Bold/Outfit_700Bold.ttf', out + '/outfit.ttf')
cpSync(outfit + '/LICENSE_FONT', out + '/outfit-license.txt')
// A Pages project is mounted below the account root. Keep absolute asset
// paths for branded hosts that rewrite nested product routes to index.html.
if (process.argv.includes('--pages')) {
  const page = out + '/index.html'
  writeFileSync(page, readFileSync(page, 'utf8').replaceAll('"/reader.', '"./reader.'))
}
const origin = process.env.EXPO_PUBLIC_PASSPORT_ORIGIN
if (origin) {
  associations.passportHost(origin)
  mkdirSync(out + '/.well-known')
  for (const [name, data] of Object.entries(
    associations.files(app.expo, process.env.APPLE_TEAM_ID, process.env.ANDROID_SIGNING_SHA256)
  ))
    writeFileSync(out + '/.well-known/' + name, JSON.stringify(data))
}
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) =>
    /^EXPO_PUBLIC_(DPP_(MAIN|TEST)_(INDEX|BACKUP)|STUDIO_ORIGIN|TRUST_SOURCES|ISSUER_DIRECTORY|VERIFICATION_POLICY|PRODUCT_ACTIONS)$/.test(
      key
    )
  )
)
await build({
  entryPoints: [dir + '/index.ts'],
  bundle: true,
  platform: 'browser',
  outfile: out + '/reader.js',
  target: 'es2022',
  minify: true,
  legalComments: 'linked',
  define: { 'process.env': JSON.stringify(env) }
})

// Use the same colour tokens and evidence controls inside an isolated shadow root.
writeFileSync(
  out + '/widget.css',
  readFileSync(dir + '/reader.css', 'utf8').replaceAll(':root', ':host') +
    '\n:host{display:block;color-scheme:light dark;border:1px solid var(--line);border-radius:20px;overflow-wrap:anywhere}main{padding:18px}main>strong,main>label{display:block;margin-bottom:12px}button:disabled{opacity:.55}section:empty,p:empty{display:none}input{min-width:0}code{white-space:pre-wrap;overflow-wrap:anywhere}'
)
await build({
  entryPoints: [dir + '/widget.ts'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  outfile: out + '/widget.js',
  target: 'es2022',
  minify: true,
  legalComments: 'linked',
  define: { 'process.env': JSON.stringify(env) }
})
