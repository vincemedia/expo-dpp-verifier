import React, { useEffect, useRef, useState } from 'react'
import { Keyboard, TextInput, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Globe, ScanLine, ClipboardCheck, X, FileCheck2 } from 'lucide-react-native'
import { Button, Fold, T, Value, stamp, useColors } from './ui'
import { Sheet } from './Sheet'
import { CheckIllustration } from './CheckIllustration'
import { checkScene, type CheckScene } from './checkArt'
import { createVerifier } from './client'
import { trustProviders } from './mobileTrust'
import {
  canCheckOnline,
  checkProofOnline,
  compareProofLabel,
  fileRelation,
  labelMessages,
  proofPrivacy
} from './proofCheck'
import { type Result } from './verify'
import { evidenceSummary } from './evidence'

const verifier = createVerifier({ trustProviders })
export function ProofActions({ file, known }: { file: Result; known?: Result }) {
  const c = useColors()
  const [scanning, scan] = useState(false)
  const [, ask] = useCameraPermissions()
  const [text, set] = useState('')
  const [match, show] = useState('')
  const [issue, warn] = useState('')
  const [live, update] = useState<Awaited<ReturnType<typeof checkProofOnline>>>()
  const [scene, setScene] = useState<CheckScene>()
  const controller = useRef<AbortController | null>(null)
  const held = useRef(false)
  useEffect(() => () => controller.current?.abort(), [])
  const relation = known && fileRelation(file, known)
  const compare = (value: string) => {
    Keyboard.dismiss()
    set(value)
    show(labelMessages[compareProofLabel(file, value)])
  }
  const cameraError = () => {
    scan(false)
    show('Camera unavailable. Paste the product link instead.')
  }
  const start = async () => {
    try {
      if (!(await ask()).granted) return cameraError()
      held.current = false
      show('')
      scan(true)
    } catch {
      cameraError()
    }
  }
  const check = async () => {
    Keyboard.dismiss()
    if (controller.current) return
    const request = new AbortController()
    controller.current = request
    setScene('history')
    warn('')
    update(undefined)
    try {
      const answer = await checkProofOnline(verifier, file.bundle, request.signal, known, (label, step) =>
        setScene(checkScene(step, label))
      )
      if (!request.signal.aborted) update(answer)
    } catch (error) {
      if (!request.signal.aborted) warn(error instanceof Error ? error.message : 'Could not check the public records.')
    } finally {
      if (controller.current === request) {
        controller.current = null
        setScene(undefined)
      }
    }
  }
  if (!canCheckOnline(file)) return null
  return (
    <>
      {!live && relation === 'earlier' && (
        <T color={c.warning}>This file is older than a saved report on this phone.</T>
      )}
      {relation === 'conflict' && (
        <T color={c.danger}>This file conflicts with a saved report. Ask for the original proof.</T>
      )}
      <Fold icon={ScanLine} title="Compare with product" subtitle="Scan or paste the label link offline">
        <Button label="Scan product QR" onPress={start} icon={ScanLine} />
        {scanning && (
          <Sheet title="Scan product QR" close={() => scan(false)}>
            <View style={{ aspectRatio: 1, borderRadius: 18, overflow: 'hidden' }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onMountError={cameraError}
                onBarcodeScanned={({ data }) => {
                  if (held.current) return
                  held.current = true
                  scan(false)
                  compare(data.length <= 1024 ? data : '')
                }}
              />
            </View>
            <T kind="small">Only the label ID is compared. No data leaves this phone.</T>
          </Sheet>
        )}
        <TextInput
          accessibilityLabel="Product label link"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="Paste the product link"
          placeholderTextColor={c.dim}
          style={{
            fontFamily: 'Body',
            fontSize: 16,
            color: c.ink,
            borderColor: c.line,
            borderWidth: 1,
            borderRadius: 12,
            padding: 14
          }}
          value={text}
          onChangeText={v => {
            set(v)
            show('')
          }}
          onSubmitEditing={() => compare(text)}
        />
        <Button
          secondary
          label="Compare IDs"
          icon={ClipboardCheck}
          disabled={!text.trim()}
          onPress={() => compare(text)}
        />
      </Fold>
      {!!match && (
        <View accessibilityLiveRegion="polite">
          <T kind="label" color={match === labelMessages.mismatch ? c.danger : c.ink}>
            {match}
          </T>
        </View>
      )}
      {relation !== 'conflict' && (
        <>
          <T kind="small" color={c.dim}>
            {proofPrivacy}
          </T>
          {scene ? (
            <>
              <CheckIllustration scene={scene} />
              <Button secondary icon={X} label="Cancel check" onPress={() => controller.current?.abort()} />
            </>
          ) : (
            <Button
              label={issue || live ? 'Check online again' : 'Check this proof online'}
              onPress={check}
              icon={Globe}
            />
          )}
          {!!issue && <T color={c.warning}>{issue}</T>}
          {live && (
            <View
              accessibilityLiveRegion="polite"
              style={{ gap: 6, backgroundColor: c.ice, padding: 14, borderRadius: 14 }}
            >
              <T kind="label">{live.message}</T>
              {live.current.sample && <T kind="small">Fictional sample</T>}
              {live.current.network === 'test' && <T kind="small">Testnet · Practice only</T>}
              <T kind="small">
                {evidenceSummary(live.current).issuer} · {evidenceSummary(live.current).publication}
              </T>
              <Fold icon={FileCheck2} title="Online check" subtitle={stamp(live.current.report.checkedAt)}>
                <Value label="File version" value={String(file.entries.length)} />
                <Value label="Public version found" value={String(live.current.entries.length)} />
                <Value label="Last recorded action" value={live.current.entries.at(-1)!.op} />
                <T kind="small">The offline report below still describes the original file.</T>
              </Fold>
            </View>
          )}
        </>
      )}
    </>
  )
}
