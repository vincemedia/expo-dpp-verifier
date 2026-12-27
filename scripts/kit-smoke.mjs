import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'

const cwd = mkdtempSync(join(tmpdir(), 'passcheck-consumer-'))
try {
  const run = (cmd, args) => execFileSync(cmd, args, { cwd, stdio: 'inherit' })
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'external-consumer', type: 'module', private: true }))
  run('npm', [
    'install',
    '--no-audit',
    '--no-fund',
    '--ignore-scripts',
    resolve('dist/packages/passcheck-verifier-core-1.0.0.tgz')
  ])
  const source = `import {createVerifier,receivingPolicy,SAMPLE,parseInput} from '@passcheck/verifier-core'
const client=createVerifier()
export async function inspect(link:string){
  return receivingPolicy.evaluate(await client.verify(link))
}
if(!parseInput(SAMPLE).serial) throw Error('Bad label')
await client.verify('unrelated').then(()=>{throw Error('Accepted unrelated QR')},e=>{if(!e.message.includes('passport link'))throw e})
console.log('Standalone consumer passed')`
  writeFileSync(join(cwd, 'inspect.ts'), source)
  run(resolve('node_modules/.bin/tsc'), [
    '--strict',
    '--ignoreConfig',
    '--module',
    'nodenext',
    '--target',
    'es2023',
    '--skipLibCheck',
    'inspect.ts'
  ])
  run(process.execPath, ['inspect.js'])
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
