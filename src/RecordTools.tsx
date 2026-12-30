import React, { useMemo, useState } from 'react'
import { View } from 'react-native'
import { File, Paths } from 'expo-file-system'
import { getDocumentAsync } from 'expo-document-picker'
import {
  CircleCheck,
  CircleMinus,
  LockKeyhole,
  FileCheck2,
  ArrowLeft,
  ArrowRight,
  FileLock2,
  Share2,
  ShieldCheck,
  FlaskConical,
  FilePenLine,
  Trash2
} from 'lucide-react-native'
import { Button, Fold, T, Tap, Value, row, useColors } from './ui'
import {
  versions,
  versionChanges,
  fieldEvidence,
  versionProof,
  versionResult,
  replayVersion,
  evidenceSummary,
  ownerFileLimit,
  ownerFileMatch,
  fileMatchMessage,
  type Version
} from './evidence'
import { experiments, runExperiment } from './brc280/demo'
import type { Result } from './verify'
import { productInformation } from './productInfo'
import { shareJson } from './shareJson'

export function TamperDemo() {
  const [result, set] = useState('')
  const c = useColors()
  return (
    <Fold title="Try changing the evidence" icon={FlaskConical}>
      <View accessibilityLiveRegion="polite" style={{ padding: 12, borderRadius: 14, backgroundColor: c.ice }}>
        <T kind={result ? 'label' : 'small'} color={result ? c.ink : c.dim}>
          {result || 'Try editing a copy of the sample bicycle. The original stays untouched.'}
        </T>
      </View>
      {experiments.map((step, i) => (
        <Button
          secondary
          key={step.label}
          label={step.label}
          icon={i ? Trash2 : FilePenLine}
          onPress={() => {
            try {
              set(runExperiment(i))
            } catch {
              set('Could not run the example.')
            }
          }}
        />
      ))}
    </Fold>
  )
}

export function Scope({ r }: { r: Result }) {
  const c = useColors(),
    summary = evidenceSummary(r)
  return (
    <View style={{ gap: 6, padding: 14, borderRadius: 16, backgroundColor: c.ice }}>
      <T kind="label">{summary.publicData}</T>
      <T kind="small">
        {summary.issuer} · {summary.publication}
      </T>
      <T kind="small" color={c.dim}>
        {summary.limits}
      </T>
    </View>
  )
}
function PrivateFile({ r, index }: { r: Result; index: number }) {
  const [result, set] = useState('')
  const [busy, working] = useState(false)
  async function check() {
    working(true)
    set('')
    try {
      const choice = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
      if (choice.canceled) return
      const file = new File(choice.assets[0]!.uri)
      try {
        if (!file.size || file.size > ownerFileLimit) throw Error()
        set(fileMatchMessage(ownerFileMatch(r, index, await file.bytes())))
      } finally {
        if (file.uri.startsWith(Paths.cache.uri + 'DocumentPicker/')) file.delete()
      }
    } catch {
      set('Choose the original encrypted file, up to 6 MB.')
    } finally {
      working(false)
    }
  }
  return (
    <Fold title="Restricted file" icon={FileLock2}>
      <T kind="small">Have the private file? Check if it belongs to this version. The file stays on this device.</T>
      <Button secondary disabled={busy} icon={FileCheck2} label="Check encrypted file" onPress={check} />
      {!!result && <T kind="label">{result}</T>}
    </Fold>
  )
}
export function PublicFields({ r, index, rows }: { r: Result; index: number; rows: Version[] }) {
  const [limit, more] = useState(8)
  const c = useColors()
  const fields = useMemo(() => fieldEvidence(rows, index), [rows, index])
  if (!rows[index]) return null
  return (
    <>
      <Fold icon={FileCheck2} title="Public fields" subtitle={fields.length + ' fields · version ' + (index + 1)}>
        <T kind="small" color={c.dim}>
          The version next to each detail shows when it last changed.
        </T>
        {fields.slice(0, limit).map(f => (
          <Value key={f.field} label={f.label + ' · v' + f.since} value={f.value} />
        ))}
        {fields.length > limit && (
          <Button secondary icon={ArrowRight} label="Show more fields" onPress={() => more(limit + 12)} />
        )}
      </Fold>
      {rows[index]?.ownerHash && <PrivateFile r={r} index={index} />}
    </>
  )
}
export function ProductScope({ r }: { r: Result }) {
  const c = useColors()
  const rows = useMemo(() => versions(r), [r])
  const checklist = productInformation(rows.at(-1))
  const missing = checklist.filter(i => i.status === 'Not listed').length
  return (
    <>
      {!!checklist.length && (
        <Fold icon={FileCheck2} title="Product information" subtitle={missing ? missing + ' missing' : 'What’s listed'}>
          <T kind="small" color={c.dim}>
            A listed detail can still be wrong. Ask the maker about anything missing.
          </T>
          {checklist.map(({ label, status }) => {
            const present = status === 'Provided',
              absent = status === 'Not listed'
            const Icon = present ? CircleCheck : absent ? CircleMinus : LockKeyhole
            return (
              <View style={row} key={label}>
                <Icon size={18} color={present ? c.brand : c.dim} />
                <T kind="small" style={{ flex: 1 }}>
                  {label}
                </T>
                <T kind="small" color={c.dim} style={{ flexShrink: 1 }}>
                  {present ? 'Listed' : absent ? 'Missing' : 'Private'}
                </T>
              </View>
            )
          })}
        </Fold>
      )}
      <PublicFields r={r} rows={rows} index={rows.length - 1} />
    </>
  )
}
export function RecordTools({ r, rows, index }: { r: Result; rows: Version[]; index: number }) {
  const [prior, choose] = useState(index - 1)
  const [result, set] = useState('')
  const [busy, working] = useState(false)
  const c = useColors()
  const selected = rows[index]
  if (!selected) return <T kind="small">Recheck the passport to load this version’s evidence.</T>
  const changes = prior >= 0 ? versionChanges(rows[prior]!, selected) : []
  async function check() {
    working(true)
    try {
      set(versionResult(r, index, await replayVersion(r, index, new AbortController().signal)))
    } catch {
      set('Could not verify this version. Check the original passport.')
    } finally {
      working(false)
    }
  }
  return (
    <>
      {prior >= 0 && (
        <>
          <View style={{ ...row, justifyContent: 'space-between' }}>
            {index > 1 && (
              <Tap
                label="Earlier comparison version"
                disabled={prior === 0}
                style={{ padding: 12 }}
                onPress={() => choose(prior - 1)}
              >
                <ArrowLeft size={20} color={prior === 0 ? c.dim : c.brand} />
              </Tap>
            )}
            <T kind="label">
              Version {prior + 1} → {index + 1}
            </T>
            {index > 1 && (
              <Tap
                label="Later comparison version"
                disabled={prior === index - 1}
                style={{ padding: 12 }}
                onPress={() => choose(prior + 1)}
              >
                <ArrowRight size={20} color={prior === index - 1 ? c.dim : c.brand} />
              </Tap>
            )}
          </View>
          {changes.length ? (
            <Fold title={'Changes · ' + changes.length} icon={FilePenLine}>
              {changes.map(d => (
                <Value key={d.field} label={d.label} value={d.from + ' → ' + d.to} />
              ))}
            </Fold>
          ) : (
            <T kind="small" color={c.dim}>
              No product fields changed.
            </T>
          )}
        </>
      )}
      <Button secondary icon={ShieldCheck} disabled={busy} label={'Verify version ' + (index + 1)} onPress={check} />
      {!!result && <T kind="small">{result}</T>}
      <PublicFields r={r} index={index} rows={rows} />
      <Button
        secondary
        icon={Share2}
        label="Share history up to this version"
        onPress={() => shareJson(JSON.stringify(versionProof(r, index)))}
      />
    </>
  )
}
