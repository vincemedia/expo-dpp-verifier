// The published starter is a generator. Stage its API sources outside
// node_modules for tsx, without running the scaffolder or creating wallet keys.
import { cpSync, rmSync } from 'node:fs'
const root = 'node_modules/@bsv/create-dpp-app/template'
rmSync('.engine', { recursive: true, force: true })
cpSync(root + '/apps/api/src', '.engine/src', { recursive: true })
for (const name of ['LICENSE', 'PATENTS', 'NOTICE']) cpSync(root + '/' + name, '.engine/' + name)

// Replace only the wallet network seam in the staged copy. Fail installation if
// a future starter changes that seam instead of silently falling back to defaults.
const { readFileSync, writeFileSync } = await import('node:fs')
const file = '.engine/src/wallet.ts'
const src = readFileSync(file, 'utf8')
const hook = 'const services = new Services(serviceOptions)'
if (src.split(hook).length !== 2) throw Error('Review the pinned writer transport before upgrading')
writeFileSync(
  file,
  '// Passcheck adapter for the BSV Association reference wallet.\n' +
    "import { postApproved } from '../../publishing.mts'\n" +
    src.replace(hook, hook + '\n  services.postBeef = postApproved as typeof services.postBeef')
)
