import { cpSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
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
  for (const name of ['hearth', 'policy']) cpSync('tests/fixtures/' + name + '.json', join(cwd, name + '.json'))
  cpSync('src/brc280/trial.json', join(cwd, 'trial.json'))
  const source = `import {openProof,type Enrollment,createVerifier,receivingPolicy,SAMPLE,parseInput,SIGNED_SAMPLE,outcome} from '@passcheck/verifier-core'
const {default:trial}=await import('./trial.json',{with:{type:'json'}})
const checked=openProof(trial.proof,[trial.enrollment as Enrollment])
if(checked.status!=='inactive'||checked.holds.length!==1||checked.continuity!=='incomplete')throw Error('Incorrect hold')
const client=createVerifier()
export async function inspect(link:string){
  return receivingPolicy.evaluate(await client.verify(link))
}
if(!parseInput(SAMPLE).serial) throw Error('Bad label')
await client.verify('unrelated').then(()=>{throw Error('Accepted unrelated QR')},e=>{if(!e.message.includes('passport link'))throw e})
const {default:fixture}=await import('./hearth.json',{with:{type:'json'}})
const {default:policy}=await import('./policy.json',{with:{type:'json'}})
const replay=await client.replay({format:'passcheck-1',subject:SIGNED_SAMPLE,network:'main',policy,records:fixture.outputs.map((row:{beef:number[];outputIndex:number})=>({beef:btoa(String.fromCharCode(...row.beef)),outputIndex:row.outputIndex}))},new AbortController().signal)
if(replay.name!=='Hearth 10'||!replay.offline||outcome(replay)!=='partial'||replay.entries.length!==3)throw Error('Failed to replay')
console.log('Standalone consumer passed')`
  writeFileSync(join(cwd, 'inspect.ts'), source)
  run(resolve('node_modules/.bin/tsc'), [
    '--strict',
    '--resolveJsonModule',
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
