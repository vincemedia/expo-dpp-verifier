// Compile the published, non-retired public schemas on the build host.
// Metro cannot ship node:fs and Hermes should never compile remote schemas.
import { SUPPORTED_PROFILE_IDS, readPublicPayloadSchema } from '@bsv/dpp-profiles'
import Ajv from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import standalone from 'ajv/dist/standalone/index.js'
import { writeFileSync } from 'node:fs'
const ajv = new Ajv({ strict: false, ownProperties: true, code: { source: true } })
addFormats(ajv)
const names = {}
for (const id of SUPPORTED_PROFILE_IDS) {
  const schema = readPublicPayloadSchema(id)
  ajv.addSchema(schema)
  names['v' + Object.keys(names).length] = schema.$id
}
const keys = SUPPORTED_PROFILE_IDS.map((id, i) => JSON.stringify(id) + ':exports.v' + i)
writeFileSync(
  new URL('../src/validators.js', import.meta.url),
  standalone(ajv, names) + '\nmodule.exports={' + keys.join(',') + '}\n'
)
