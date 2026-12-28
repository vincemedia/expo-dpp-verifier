// Adapted for Passcheck from BSVA dpp a62e4ae. See NOTICE and README.md.
import { canonicalJson } from '@bsv/dpp-protocol'
import { check, Refusal } from './record'
import type { Profile } from './reader'

const manifestDigest = '70bbcaa8d145dd8928dcc61fc5e44343784c97d71783695e2b46cf91531b1c7d'
const publicProduct: (value:unknown)=>value is {modelIdentifier?:string,serialNumber?:string,careNote:string} = require('../../validators.js')['general@2']
function productFields(product:unknown){
  if (publicProduct(product)) return product
  throw new Refusal('bad-product')
}

// This trial gives the issuer responsibility for one public General field.
// Derive the change from the two documents, never from an app's description.
function issuerCorrection(before: unknown, after: unknown) {
  const old = productFields(before)
  const next = productFields(after)
  check(canonicalJson({ ...old, careNote: next.careNote }) === canonicalJson(next), 'unauthorised-field')
  check(next.careNote.trim().length > 0 && old.careNote !== next.careNote, 'invalid-correction')
  return { field: '/careNote', before: old.careNote, after: next.careNote }
}

// The trial issuer retains these decision powers after transfer. Each code
// names the only counter-finding that can overturn it in this edition.
const issuerFindings = Object.freeze({
  'duplicate-issuance': 'duplicate-ruled-out',
  'subject-mismatch': 'subject-confirmed',
})

export const generalItem: Profile = {
  edition: 'general@2',
  recoveryWhileHeld: true,
  manifestDigest,
  issuerFindings,
  issuerCorrection,
  subjectOf(product) {
    const { modelIdentifier, serialNumber } = productFields(product)
    if (modelIdentifier && serialNumber) {
      return 'item:' + encodeURIComponent(modelIdentifier) + '/' + encodeURIComponent(serialNumber)
    }
  },
}

/** A model requires an explicit choice by the caller. A missing serial in
 * an item history can never switch the verifier to this identity rule. */
export const generalModel: Profile = {
  edition: 'general@2',
  recoveryWhileHeld: true,
  manifestDigest,
  issuerFindings,
  issuerCorrection,
  subjectOf(product) {
    const { modelIdentifier, serialNumber } = productFields(product)
    if (modelIdentifier && serialNumber === undefined) {
      return 'model:' + encodeURIComponent(modelIdentifier)
    }
  },
}

/** Choose from the verifier's expected subject before reading any record. */
export function generalFor(subject: string): Profile {
  if (/^item:[^/]+\/[^/]+$/.test(subject)) return generalItem
  if (/^model:[^/]+$/.test(subject)) return generalModel
  throw new Refusal('unsupported-subject')
}
