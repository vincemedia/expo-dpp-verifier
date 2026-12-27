import { parseArgs } from 'node:util'
import { readFileSync, statSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { reviewIssuer } from './issuerReview'

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      apply: { type: 'boolean' },
      'confirm-key': { type: 'string' },
      'confirm-name': { type: 'string' },
      help: { type: 'boolean' }
    }
  })
  if (values.help || positionals.length !== 1) {
    console.log(
      'npm run issuer:review -- Review-SERIAL.json [--apply --confirm-name "Approved company" --confirm-key PUBLIC_KEY]'
    )
    if (!values.help) process.exitCode = 1
    return
  }
  const path = 'src/issuer-directory.json'
  const original = readFileSync(path, 'utf8')
  const file = positionals[0]!
  if (!statSync(file).isFile() || statSync(file).size > 16384) throw Error('Choose a small Studio JSON file.')
  const grant = await reviewIssuer(JSON.parse(readFileSync(file, 'utf8')), AbortSignal.timeout(90000))
  console.log(
    'The published history matches this request. Confirm business identity and authority for this exact item independently.'
  )
  console.log(JSON.stringify(grant, null, 2))
  if (!values.apply) return console.log('Preview only. No directory changes.')
  if (values['confirm-name'] !== grant.name || values['confirm-key'] !== grant.key)
    throw Error('Supply the independently confirmed name and public key before applying this grant.')
  const records = JSON.parse(original)
  if (
    records.some(
      (r: Record<string, string>) => r.network === grant.network && r.subject === grant.subject && r.key === grant.key
    )
  )
    return console.log('This exact grant is already present.')
  const temp = path + '.review'
  writeFileSync(temp, JSON.stringify([...records, grant], null, 2) + '\n', { flag: 'wx' })
  try {
    if (readFileSync(path, 'utf8') !== original) throw Error('Directory changed during review. Repeat the check.')
    renameSync(temp, path)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
  console.log('Added one exact-item grant. Review the diff, rebuild and run a fresh check.')
}
main().catch(error => {
  console.error(error instanceof SyntaxError ? 'Invalid JSON file.' : error.message)
  process.exitCode = 1
})
