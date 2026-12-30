import React from 'react'
import { Value, stamp } from './ui'
import { core, statusOf, type Result } from './verify'
import { descriptions, labels, journeyTitle } from './findings'
export function LocalJourney({ result, from = 0 }: { result: Result; from?: number }) {
  return (
    <>
      {result.entries.slice(from).map(entry => (
        <Value
          key={entry.id}
          label={stamp(entry.time)}
          value={journeyTitle(entry) + (entry.op === 'RETIRE' && entry.note ? ' · ' + entry.note : '')}
        />
      ))}
    </>
  )
}

export function LocalChecks({ result }: { result: Result }) {
  return (
    <>
      {([...core, 'subjectBinding', 'recordEncoding', 'schema', 'issuerAuthority'] as const).map(key => (
        <Value
          key={key}
          label={descriptions[key][0]}
          value={
            key === 'issuerAuthority' && result.issuerRevoked ? 'Signing key revoked' : labels[statusOf(result, key)]
          }
        />
      ))}
    </>
  )
}
