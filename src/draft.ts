import { Utils } from '@bsv/sdk'
import { inflateSync, strFromU8 } from 'fflate'
import { InputError, parseInput } from './identity'
import { replayEvidence, type Result } from './verify'

// A rehearsal code carries its own evidence. It never selects a URL to fetch,
// changes the user's network or contributes an operator key or verdict.
export async function inspectDraft(code: string, signal: AbortSignal) {
  const invalid = new InputError('Choose a complete Passcheck preview code.')
  if (!code.startsWith('PCD1:') || code.length > 2200 || !/^PCD1:[a-zA-Z0-9+/]+={0,2}$/.test(code)) throw invalid
  const body = code.slice(5)
  const packed = Utils.toArray(body, 'base64')
  if (Utils.toBase64(packed) !== body) throw invalid
  const bytes = inflateSync(Uint8Array.from(packed), { out: new Uint8Array(12001) })
  if (!bytes.length || bytes.length > 12000) throw invalid
  const data = JSON.parse(strFromU8(bytes))
  if (
    data?.network !== 'test' ||
    typeof data.subject !== 'string' ||
    !data.subject.startsWith('https://draft.passcheck.invalid/01/') ||
    !Array.isArray(data.records) ||
    data.records.length > 10 ||
    data.policy != null
  )
    throw invalid
  const expected = parseInput(data.subject)
  if (expected.exact !== data.subject || !expected.validDigit || !expected.gtin?.startsWith('0952')) throw invalid
  return replayEvidence(data, signal)
}

// A short visual reference for the Studio walkthrough only. This is not
// evidence of identity, publication or possession of a particular phone.
export function draftReference(item: Result) {
  if (
    !item.offline ||
    item.network !== 'test' ||
    !item.subject.startsWith('https://draft.passcheck.invalid/01/') ||
    item.report.checks.some(c => c.status === 'fail') ||
    !['actorSignatures', 'linkage', 'recordEncoding', 'subjectBinding', 'schema'].every(name =>
      item.report.checks.some(c => c.name === name && c.status === 'pass')
    )
  )
    return
  return item.entries.at(-1)?.id.slice(0, 6).toUpperCase()
}
