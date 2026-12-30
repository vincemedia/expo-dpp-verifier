// Compile the published, non-retired public schemas on the build host.
// Metro cannot ship node:fs and Hermes should never compile remote schemas.
import { SUPPORTED_PROFILE_IDS, readPublicPayloadSchema } from '@bsv/dpp-profiles'
import Ajv from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import standalone from 'ajv/dist/standalone/index.js'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const ajv = new Ajv({ strict: false, ownProperties: true, code: { source: true } })
addFormats(ajv)
const names = {}
for (const id of SUPPORTED_PROFILE_IDS) {
  const schema = readPublicPayloadSchema(id)
  ajv.addSchema(schema)
  names['v' + Object.keys(names).length] = schema.$id
}
// The trial processor binds these exact artefacts. A profile upgrade needs
// an explicit compatibility review, even if the schema ID stays the same.
const resolve = createRequire(import.meta.url).resolve
for (const [file, hash] of [
  ['manifests/general@2.json', '70bbcaa8d145dd8928dcc61fc5e44343784c97d71783695e2b46cf91531b1c7d'],
  [
    'generated/payload-schema/general@2.public.schema.json',
    'fa82ad26b73ddfb99b7fea20b464b20c6f2e4c58ef750f567c880f83f5fa8a6c'
  ]
]) {
  const bytes = readFileSync(resolve('@bsv/dpp-profiles/' + file))
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('BRC-280 profile changed: ' + file)
}
const expectations = JSON.parse(
  readFileSync(new URL('../src/brc280/reference/expectations.schema.json', import.meta.url), 'utf8')
)
const portable = JSON.parse(readFileSync(new URL('../docs/proofs/passcheck-1.schema.json', import.meta.url), 'utf8'))
ajv.addSchema(portable)
names.portable = portable.$id
ajv.addSchema(expectations)
names.brc280 = expectations.$id
const keys = SUPPORTED_PROFILE_IDS.map((id, i) => JSON.stringify(id) + ':exports.v' + i)
keys.push('brc280:exports.brc280', 'portable:exports.portable')
writeFileSync(
  new URL('../src/validators.js', import.meta.url),
  standalone(ajv, names) + '\nmodule.exports={' + keys.join(',') + '}\n'
)
