import { canonicalJson } from '@bsv/dpp-protocol'
import { Utils } from '@bsv/sdk'
import { utc, verifies, signedMessage } from './reference/record'
import type { State } from './reference/reader'
import type { Enrollment } from './passport'

// Passcheck extension. These are signed statements, never a change of state
// or a substitute for EPCIS validation or proof of on-chain anchoring.
export type Appointment = { key: string; kind: 'repair' | 'inspection'; validFrom: string; validUntil: string }
export type Statement = {
  format: 'passcheck-observation@1'
  kind: Appointment['kind']
  network: 'test'
  passportId: string
  subject: string
  assetId: string
  recordId: string
  recordDigest: string
  observer: string
  observedAt: string
  signedAt: string
  conclusion: 'repaired' | 'passed' | 'failed'
  note: string
}
export type Observation = { statement: Statement; signature: string }
export const observationProof = (edition: Enrollment['edition'], s: Statement) =>
  signedMessage(edition, 'passcheck-observation', 'observation ' + s.recordId, Utils.toArray(canonicalJson(s), 'utf8'))
export function verifyObservations(history: State[], e: Enrollment, claims: Observation[]) {
  const seen = new Set<string>()
  return claims.map(({ statement: s, signature }) => {
    const state = history.find(row => row.recordId === s.recordId)
    const failed = { result: 'failed' as const, conclusion: undefined }
    if (
      !state ||
      s.format !== 'passcheck-observation@1' ||
      s.assetId !== e.trust.assetId ||
      s.subject !== e.trust.subject ||
      s.passportId !== e.trust.passportId ||
      s.network !== e.network ||
      s.recordDigest !== state.recordDigest ||
      !utc(s.observedAt) ||
      !utc(s.signedAt) ||
      s.observedAt < state.body.timestamp ||
      s.signedAt < s.observedAt ||
      state.body.op === 'RETIRE' ||
      history.some(next => next.body.timestamp > state.body.timestamp && next.body.timestamp <= s.observedAt) ||
      typeof s.note !== 'string' ||
      s.note.length > 2048 ||
      Object.keys(s).length !== 13 ||
      (s.kind === 'repair'
        ? s.conclusion !== 'repaired'
        : s.kind !== 'inspection' || !['passed', 'failed'].includes(s.conclusion)) ||
      !/^(?:[a-f0-9]{2}){1,72}$/.test(signature) ||
      seen.has(canonicalJson(s)) ||
      !verifies(s.observer, observationProof(e.edition, s), Uint8Array.from(Utils.toArray(signature, 'hex')))
    )
      return failed
    seen.add(canonicalJson(s))
    const independent = ![
      state.body.issuer,
      state.body.publisher,
      state.body.controller,
      state.body.custodian
    ].includes(s.observer)
    if (s.kind === 'inspection' && !independent) return failed
    const authorised = e.observers?.some(
      a =>
        a.key === s.observer &&
        a.kind === s.kind &&
        utc(a.validFrom) &&
        utc(a.validUntil) &&
        a.validFrom <= s.observedAt &&
        s.signedAt < a.validUntil
    )
    return { result: authorised ? ('verified' as const) : ('unknown' as const), independent, ...s }
  })
}
