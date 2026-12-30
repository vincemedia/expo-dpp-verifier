import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EvidenceError } from '../src/identity'
import { PublicationPending } from '../src/sources'
import {
  fileNotice,
  fileProblem,
  issuerNote,
  labelCopy,
  onlineProblem,
  type OnlineAnswer
} from '../src/filePresentation'
import { replayEvidence, type Result } from '../src/verify'
import { fileRelation, compareProofLabel } from '../src/proofCheck'

const replay = (name: string) =>
  replayEvidence(JSON.parse(readFileSync('docs/proofs/' + name + '.json', 'utf8')), new AbortController().signal)
function answer(file: Result, current: Result, state: OnlineAnswer['state']): OnlineAnswer {
  return { current, state, relation: fileRelation(file, current), message: '' }
}

test('offline copy distinguishes a checked file from a live result without a passing score', async () => {
  const file = await replay('valid')
  assert.equal(fileNotice(file).tone, 'neutral')
  assert.match(fileNotice(file).body, /Check online/)
  assert.match(issuerNote(file), /couldn’t confirm/)
  assert.equal(fileNotice(file, answer(file, file, 'matches')).tone, 'match')
  assert.match(fileNotice(file, answer(file, file, 'matches')).body, /can’t prove/)
  for (const state of ['earlier', 'unknown', 'pending', 'retired', 'failed', 'conflict'] as const) {
    assert.ok(['warning', 'danger'].includes(fileNotice(file, answer(file, file, state)).tone))
  }
  assert.equal(fileNotice({ ...file, issuerRevoked: true }, answer(file, file, 'matches')).tone, 'danger')
})

test('new entries show both version numbers and label warnings stay independent', async () => {
  const earlier = await replay('earlier')
  const full = await replay('valid')
  assert.match(fileNotice(earlier, undefined, full).title, /newer copy/)
  const stale = fileNotice(earlier, answer(earlier, full, 'earlier'))
  assert.match(stale.body, /version 1.*version 3/)
  assert.equal(labelCopy[compareProofLabel(earlier, full.subject)].tone, 'match')
  assert.equal(labelCopy[compareProofLabel(earlier, full.subject + 'X')].tone, 'danger')
  assert.equal(stale.tone, 'warning')
  const conflict = { ...full, entries: full.entries.slice(1) }
  assert.equal(fileNotice(earlier, undefined, conflict).tone, 'danger')
})

test('broken files and online failures give a specific next step', async () => {
  for (const [name, title] of [
    ['altered', 'Two different passport IDs'],
    ['incomplete', 'Records are missing']
  ] as const) {
    await assert.rejects(replay(name), (error: unknown) => {
      assert.equal(fileProblem(error).title, title)
      assert.match(fileProblem(error).body, /Ask the seller/)
      return true
    })
  }
  assert.equal(onlineProblem(new EvidenceError('detail', 'HISTORY_MISMATCH')).tone, 'danger')
  assert.match(onlineProblem(new PublicationPending()).title, /update/)
  assert.match(onlineProblem(new Error()).body, /connection/)
})
