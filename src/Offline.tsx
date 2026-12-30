import { ProofActions } from './ProofActions'
import { BranchView } from './BranchView'
import { snapshots } from './brc280/catalogue'
import { openProof, type BranchReport } from './brc280/passport'
import { evidenceFormat } from './brc280/registry'
import { fileProblem } from './filePresentation'
import { ActionRow, Sheet } from './Sheet'
import { trustProviders } from './mobileTrust'
import React, { useEffect, useRef, useState } from 'react'
import { File, Paths } from 'expo-file-system'
import { getDocumentAsync } from 'expo-document-picker'
import { FileCheck2, FolderOpen } from 'lucide-react-native'
import { Button, T, useColors } from './ui'
import { replayEvidence, type EvidenceBundle, type Result } from './verify'

export function Offline({
  bundle,
  history = [],
  close
}: {
  bundle?: EvidenceBundle
  history?: Result[]
  close?: () => void
}) {
  const c = useColors()
  const request = useRef<AbortController | null>(null)
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState<ReturnType<typeof fileProblem>>()
  const [branch, setBranch] = useState<BranchReport>()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError(undefined)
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
      if (!controller.signal.aborted) setError(fileProblem(e))
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  useEffect(() => {
    if (bundle) void run()
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [bundle])
  const dismiss = () => {
    setError(undefined)
    setBranch(undefined)
    setResult(undefined)
    close?.()
  }
  return (
    <>
      {!bundle && (
        <ActionRow
          icon={FileCheck2}
          title={busy ? 'Opening file…' : 'Open an evidence file'}
          value="JSON · up to 6 MB"
          onPress={run}
        />
      )}
      {error && (
        <Sheet
          title="File check"
          close={dismiss}
          footer={!bundle ? <Button label="Choose another file" icon={FolderOpen} onPress={run} /> : undefined}
        >
          <T kind="heading" color={c.warning}>
            {error.title}
          </T>
          <T>{error.body}</T>
        </Sheet>
      )}
      {branch && (
        <Sheet title="File check" close={dismiss}>
          <BranchView report={branch} />
        </Sheet>
      )}
      {result && (
        <ProofActions
          file={result}
          close={dismiss}
          known={history.find(item => item.subject === result.subject && item.network === result.network)}
        />
      )}
    </>
  )
}
