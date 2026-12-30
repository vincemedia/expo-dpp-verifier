import { readFileSync, writeFileSync, mkdirSync, rmSync, lstatSync, copyFileSync } from 'node:fs'
import { resolve, dirname, basename, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { validateOrganisation } from '../src/organisation'
import { issuerFor } from '../src/trust'
import { purposes } from '../src/policies'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    id: { type: 'string' },
    name: { type: 'string' },
    scheme: { type: 'string' },
    network: { type: 'string' },
    purpose: { type: 'string' },
    accent: { type: 'string' },
    config: { type: 'string' },
    issuers: { type: 'string' },
    help: { type: 'boolean' }
  }
})
if (values.help) {
  console.log(
    'npm run create -- ../my-reader --id org.example.reader --name "My Reader" [--network main|test] [--purpose ' +
      purposes.join('|') +
      '] [--scheme my-reader] [--config rules.json] [--issuers directory.json] [--accent "#174C82"]'
  )
  process.exit(0)
}
if (positionals.length !== 1 || !positionals[0]) throw Error('Choose a new directory. Use --help for options.')
const target = resolve(positionals[0])
const id = values.id
if (!id || id.length > 120 || !/^([a-z][a-z0-9]*\.){2,}[a-z][a-z0-9]*$/.test(id) || id === 'com.vincemedia.dppverifier')
  throw Error('Provide a unique reverse-domain --id such as org.example.reader')
const slug = basename(target)
const scheme = values.scheme ?? slug
if (
  !/^[a-z][a-z0-9-]{1,60}$/.test(slug) ||
  !/^[a-z][a-z0-9-]{1,60}$/.test(scheme) ||
  ['http', 'https', 'file', 'javascript', 'data', 'intent', 'passcheck'].includes(scheme)
)
  throw Error('Use a lowercase folder name and unique app scheme.')
const name = values.name ?? slug
if (!/^[\p{L}\p{N}][\p{L}\p{N} .-]{0,39}$/u.test(name))
  throw Error('Choose a display name of up to 40 letters, numbers, spaces, dots or hyphens.')

const load = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const raw = values.config ? validateOrganisation(load(values.config)) : {}
const config = validateOrganisation({
  name,
  ...raw,
  network: values.network ?? raw.network ?? 'main',
  purpose: values.purpose ?? raw.purpose ?? 'purchase'
} as import('../src/organisation').Organisation)
if (!purposes.some(p => p === config.purpose)) throw Error('Unknown purpose.')
const issuers = values.issuers ? load(values.issuers) : []
issuerFor('main', '', JSON.stringify(issuers), undefined, [])
const accent = values.accent
if (accent) {
  if (!/^#[\da-fA-F]{6}$/.test(accent)) throw Error('Use a six digit hex colour.')
  const luminance = [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
    const v = parseInt(accent.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return sum + w * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  }, 0)
  if (1.05 / (luminance + 0.05) < 4.5) throw Error('Choose a darker colour for readable white button labels.')
}
// Only tracked starter sources. No signing material, local databases, native
// build directories, environment, operator approvals or deployment workflows.
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(
    f =>
      /^(?:App\.tsx|app\.(?:json|config\.js)|index\.js|babel\.config\.js|tsconfig\.json|package(?:-lock)?\.json|\.gitignore|\.prettier(?:rc|ignore)|LICENSE|PATENTS|NOTICE|PRIVACY\.md|(?:src|scripts|tests|examples|e2e|assets|issuer|modules|packages|plugins|docs\/proofs)\/.+|docs\/[^/]+\.md)$/.test(
        f
      ) &&
      !/(?:^|\/)(?:\.env[^/]*|node_modules|\.engine|local|data|credentials\.json|[^/]+\.(?:pem|p8|p12|jks|keystore|mobileprovision|sqlite|key))(?:\/|$)/.test(
        f
      )
  )
if (!files.includes('App.tsx')) throw Error('Run the generator from a Passcheck git checkout.')
mkdirSync(target)
try {
  const write = (file: string, data: unknown) => writeFileSync(join(target, file), JSON.stringify(data, null, 2) + '\n')
  const replace = (file: string, from: string, to: string) => {
    const path = join(target, file)
    const content = readFileSync(path, 'utf8')
    if (!content.includes(from)) throw Error('Template changed in ' + file)
    writeFileSync(
      path,
      content.replaceAll(from, () => to)
    )
  }
  for (const file of files) {
    if (file === 'scripts/create-passcheck.ts' || file === 'scripts/test-generator.mjs') continue
    const path = join(target, file)
    if (!lstatSync(file).isFile()) throw Error('Expected an ordinary file.')
    mkdirSync(dirname(path), { recursive: true })
    copyFileSync(file, path)
    if (file.endsWith('.yaml')) {
      const original = readFileSync(path, 'utf8')
      writeFileSync(
        path,
        original.replaceAll('com.vincemedia.dppverifier', id).replaceAll('passcheck://', scheme + '://')
      )
    }
  }
  const app = load('app.json')
  Object.assign(app.expo, { name, slug, scheme })
  app.expo.android.package = app.expo.ios.bundleIdentifier = id
  const pkg = load('package.json'),
    lock = load('package-lock.json')
  pkg.name = lock.name = lock.packages[''].name = slug
  delete pkg.scripts.create
  delete pkg.scripts['test:generator']
  write('app.json', app)
  write('package.json', pkg)
  write('package-lock.json', lock)
  write('src/organisation.json', config)
  write('src/issuer-directory.json', issuers)
  write('src/brc280/enrolled.json', [])
  replace('tests/identity.test.ts', 'passcheck://', scheme + '://')
  replace('issuer/server.mts', 'passcheck://', scheme + '://')
  for (const [key, value] of Object.entries({ name, slug, scheme, 'android.package': id })) {
    replace(
      'tests/standalone.test.ts',
      'assert.equal(expo.' + key + ', ' + "'" + key.split('.').reduce((obj, k) => obj[k], load('app.json').expo) + "')",
      'assert.equal(expo.' + key + ', ' + JSON.stringify(value) + ')'
    )
  }
  if (accent) {
    for (const color of ['#3458EF', '#2446EF']) replace('src/ui.tsx', color, accent)
    replace('packages/verifier-web/reader.css', '#404eb4', accent)
  }

  replace('packages/verifier-web/index.html', 'Passcheck', name)
  writeFileSync(
    join(target, 'README.md'),
    '# ' +
      name +
      '\n\nRun `npm ci`, then `npm run check` and `npm test`. Run `npm run android` or `npm run ios` for the phone, or `npm run build:web -- --pages` for the web reader and widget.\n\nThe default network is ' +
      config.network +
      ' and the default purpose is ' +
      config.purpose +
      '. The Hearth sample uses mainnet. Replace the artwork in assets before distributing.\n\nReview [organisation settings](docs/organisation.md), [trust](docs/verification.md) and [privacy](PRIVACY.md). Based on [Passcheck](https://github.com/vincemedia/expo-dpp-verifier).\n'
  )
  console.log('Created ' + target + '\nRun npm ci in that folder, then npm run android or npm run ios.')
} catch (error) {
  rmSync(target, { recursive: true, force: true })
  throw error
}
