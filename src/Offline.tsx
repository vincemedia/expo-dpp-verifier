import { ProofActions } from './ProofActions'
import { ProductScope } from './RecordTools'
import { BranchView } from './BranchView'
import { snapshots } from './brc280/catalogue'
import { openProof, type BranchReport } from './brc280/passport'
import { evidenceFormat } from './brc280/registry'
import { EvidenceError } from './identity'
import { trustProviders } from './mobileTrust'
import React, { useEffect, useRef, useState } from 'react'
import { File, Paths } from 'expo-file-system'
import { getDocumentAsync } from 'expo-document-picker'
import { FileCheck2, FolderOpen } from 'lucide-react-native'
import { Button, Fold, T, useColors, Value, stamp } from './ui'
import { core, replayEvidence, statusOf, type EvidenceBundle, type Result } from './verify'
import { descriptions, labels, journeyTitle } from './findings'

export function Offline({
  bundle,
  history = [],
  onToggle
}: {
  bundle?: EvidenceBundle
  history?: Result[]
  onToggle?: (expanded: boolean) => void
}) {
  const c = useColors()
  const request = useRef<AbortController | null>(null)
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [branch, setBranch] = useState<BranchReport>()
  const [busy, setBusy] = useState(false)
  useEffect(() => () => request.current?.abort(), [])
  const run = async () => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    setBranch(undefined)
    setResult(undefined)
    try {
      let data: unknown = bundle
      if (!data) {
        const choice = await getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true })
        if (choice.canceled || controller.signal.aborted) return
        const file = new File(choice.assets[0]!.uri)
        try {
          if (!file.size || file.size > 6_000_000) throw Error()
          data = JSON.parse(await file.text())
        } finally {
          if (file.uri.startsWith(Paths.cache.uri + 'DocumentPicker/')) file.delete()
        }
      }
      if (controller.signal.aborted) return
      if (evidenceFormat(data) === 'brc280') {
        setBranch(
          openProof(
            data,
            snapshots.map(s => s.enrollment)
          )
        )
        return
      }
      const checked = await replayEvidence(data, controller.signal, undefined, trustProviders)
      if (!controller.signal.aborted) setResult(checked)
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof EvidenceError
            ? e.message
            : 'Choose a Passcheck evidence file under 6 MB. A summary or report won’t work.'
        )
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  return (
    <Fold
      onToggle={onToggle}
      icon={FileCheck2}
      title={bundle ? 'Check saved evidence offline' : 'Open an evidence file'}
    >
      <T kind="small">
        Check signatures and history links on this phone. Offline checks can’t confirm public records, current
        permissions or newer updates.
      </T>
      <Button
        secondary
        icon={FolderOpen}
        disabled={busy}
        onPress={run}
        label={busy ? 'Checking…' : bundle ? 'Run offline check' : 'Choose evidence file'}
      />
      {!!error && <T color={c.warning}>{error}</T>}
      {branch && <BranchView report={branch} />}
      {result && (
        <>
          <T kind="label" color={c.warning}>
            {result.report.checks.some(c => c.status === 'fail')
              ? 'Offline check failed'
              : 'Offline check · Limited result'}
          </T>
          {result.subject.startsWith('https://draft.passcheck.invalid/') && (
            <T kind="label" color={c.warning}>
              Unpublished draft · Practice only
            </T>
          )}
          {result.sample && <T kind="small">Fictional sample</T>}
          <T raw>{result.name}</T>
          <Value label={result.network === 'test' ? 'Testnet' : 'Mainnet'} value={result.subject} />
          <ProofActions
            file={result}
            known={history.find(item => item.subject === result.subject && item.network === result.network)}
          />
          <T kind="label">Product journey</T>
          <LocalJourney result={result} />
          <ProductScope r={result} />
          <LocalChecks result={result} />
        </>
      )}
    </Fold>
  )
}

export function LocalJourney({ result }: { result: Result }) {
  return (
    <>
      {result.entries.map(entry => (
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
