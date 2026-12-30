import React, { useEffect, useRef, useState } from 'react'
import { Keyboard, TextInput, View, Platform } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import {
  Globe,
  ScanLine,
  ClipboardCheck,
  X,
  FileCheck2,
  Check,
  History,
  ArrowLeft,
  AlertTriangle,
  CircleCheck,
  FileText,
  Keyboard as Keys
} from 'lucide-react-native'
import { Button, Fold, T, Value, stamp, useColors, row, grow, Divider } from './ui'
import { Sheet, ActionRow } from './Sheet'
import { ProductHeading } from './ProductArt'
import { ProductScope } from './RecordTools'
import { LocalChecks, LocalJourney } from './FileDetails'
import { CheckIllustration } from './CheckIllustration'
import { checkScene } from './checkArt'
import { createVerifier } from './client'
import { trustProviders } from './mobileTrust'
import { canCheckOnline, checkProofOnline, compareProofLabel, fileRelation, proofPrivacy } from './proofCheck'
import {
  fileNotice,
  onlineProblem,
  fileSteps,
  issuerNote,
  labelCopy,
  type LabelResult,
  type OnlineAnswer
} from './filePresentation'
import { type Notice } from './proofWords'
import { maxLinkLength } from './identity'
import { type Result } from './verify'
import { journeyTitle } from './findings'

const verifier = createVerifier({ trustProviders })
type Stage = 'file' | 'label' | 'camera' | 'help' | 'history' | 'online' | 'checking'
const titles: Record<Stage, string> = {
  file: 'Passport file',
  label: 'Compare the label',
  camera: 'Scan the label',
  help: 'About this check',
  history: 'Inside the file',
  online: 'Online result',
  checking: 'Checking online'
}

function Status({ value }: { value: Notice }) {
  const c = useColors()
  const Icon = value.tone === 'match' ? CircleCheck : value.tone === 'neutral' ? FileCheck2 : AlertTriangle
  const ink = { match: c.success, neutral: c.brand, warning: c.warning, danger: c.danger }[value.tone]
  return (
    <View style={{ ...row, alignItems: 'flex-start' }} accessibilityLiveRegion="polite">
      <Icon color={ink} size={22} />
      <View style={{ ...grow, gap: 4 }}>
        <T kind="label" color={value.tone === 'danger' ? ink : c.ink}>
          {value.title}
        </T>
        <T kind="small" color={c.dim}>
          {value.body}
        </T>
      </View>
    </View>
  )
}
export function ProofActions({ file, known, close }: { file: Result; known?: Result; close: () => void }) {
  const c = useColors()
  const [stage, go] = useState<Stage>('file')
  const [text, set] = useState('')
  const [match, show] = useState<LabelResult>()
  const [error, warn] = useState<Notice>()
  const [live, update] = useState<OnlineAnswer>()
  const [step, advance] = useState(0)
  const controller = useRef<AbortController | null>(null)
  const held = useRef(false)
  const [, ask] = useCameraPermissions()
  const camera = useRef<CameraView>(null)
  const [cameraError, setCameraError] = useState(false)
  const [focused, focus] = useState(false)
  useEffect(
    () => () => {
      controller.current?.abort()
      controller.current = null
    },
    []
  )
  const conflict = !!known && fileRelation(file, known) === 'conflict'
  const enabled = canCheckOnline(file) && !conflict
  const result = error ?? fileNotice(file, live, known)
  const cameraUnavailable = () => {
    setCameraError(true)
    go('label')
  }
  const scan = async () => {
    Keyboard.dismiss()
    try {
      if (!(await ask()).granted) return cameraUnavailable()
      held.current = false
      setCameraError(false)
      go('camera')
    } catch {
      cameraUnavailable()
    }
  }
  const compare = (value: string) => {
    Keyboard.dismiss()
    const answer = compareProofLabel(file, value)
    set(answer === 'unknown' ? '' : value)
    show(answer)
    setCameraError(false)
    go(answer === 'unknown' ? 'label' : 'file')
  }
  const check = async () => {
    if (controller.current || !enabled) return
    const request = new AbortController()
    controller.current = request
    go('checking')
    advance(0)
    try {
      const answer = await checkProofOnline(verifier, file.bundle, request.signal, known, (_, step) => {
        if (!request.signal.aborted) advance(step)
      })
      if (!request.signal.aborted) {
        update(answer)
        warn(undefined)
      }
    } catch (e) {
      if (!request.signal.aborted) warn(onlineProblem(e))
    } finally {
      if (controller.current === request) {
        controller.current = null
        go('file')
      }
    }
  }
  const back = () => {
    Keyboard.dismiss()
    controller.current?.abort()
    controller.current = null
    go(stage === 'camera' ? 'label' : 'file')
  }
  const dismiss = () => {
    controller.current?.abort()
    controller.current = null
    close()
  }
  const canCompare = canCheckOnline(file)
  const hasChanges = !error && live?.state === 'earlier' && live.current.entries.length > file.entries.length
  const footer =
    stage === 'checking' ? (
      <Button secondary icon={X} label="Cancel check" onPress={back} />
    ) : stage === 'label' ? (
      <Button label="Compare codes" icon={ClipboardCheck} disabled={!text.trim()} onPress={() => compare(text)} />
    ) : stage === 'camera' ? (
      <Button secondary label="Paste a link instead" icon={Keys} onPress={back} />
    ) : stage !== 'file' ? (
      <Button secondary label="Back to file" icon={ArrowLeft} onPress={back} />
    ) : enabled && (!live || error || live.state === 'unknown' || live.state === 'pending') ? (
      <View style={{ gap: 8 }}>
        <T kind="small" color={c.dim}>
          {proofPrivacy}
        </T>
        <Button icon={Globe} label={live || error ? 'Try again online' : 'Check for updates'} onPress={check} />
      </View>
    ) : hasChanges ? (
      <Button label="See what changed" icon={History} onPress={() => go('online')} />
    ) : (
      <Button label="Done" icon={Check} onPress={dismiss} />
    )
  return (
    <Sheet
      title={titles[stage]}
      close={dismiss}
      back={stage === 'file' ? undefined : back}
      info={stage === 'file' ? { label: 'What does this check mean?', open: () => go('help') } : undefined}
      footer={footer}
    >
      {stage === 'file' && (
        <>
          <ProductHeading
            product={file}
            tag={file.network === 'test' ? 'TEST PASSPORT' : 'VERSION ' + file.entries.length}
          />
          <Divider />
          {match && <Status value={labelCopy[match]} />}
          <Status value={result} />
          {live && !error && (
            <T raw kind="small" color={c.dim}>
              {issuerNote(live.current)}
            </T>
          )}
          <View>
            {canCompare && (
              <ActionRow
                icon={ScanLine}
                title={match ? 'Compare again' : 'Compare with product'}
                value="Scan or paste"
                onPress={() => go('label')}
              />
            )}
            {live && (
              <>
                <Divider />
                <ActionRow
                  icon={Globe}
                  title={error ? 'Last online check' : 'Online result'}
                  value={stamp(live.current.report.checkedAt)}
                  onPress={() => go('online')}
                />
              </>
            )}
            <Divider />
            <ActionRow
              icon={FileText}
              title="Inside the file"
              value={'Version ' + file.entries.length}
              onPress={() => go('history')}
            />
          </View>
        </>
      )}
      {stage === 'help' && (
        <>
          <T kind="label">On this device</T>
          <T>
            We check the digital signatures to see if someone changed a signed entry. We also check how the entries fit
            together.
          </T>
          <T kind="label">When you check online</T>
          <T>
            We send the passport ID and record IDs to public services to look for changes. We don’t send your file or
            your label photo.
          </T>
          <T kind="label">What you still need to check</T>
          <T>A label can be copied. Compare the serial number on the item and ask the seller who made the passport.</T>
        </>
      )}
      {stage === 'label' && (
        <>
          <T kind="small">Use the QR code on the item. This step works offline.</T>
          <Button label="Scan product QR" icon={ScanLine} onPress={scan} />
          {cameraError && <T color={c.warning}>Camera unavailable. Paste the label link below.</T>}
          <T kind="label">Or paste the link from the label</T>
          <TextInput
            underlineColorAndroid="transparent"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Product label link"
            onFocus={() => focus(true)}
            onBlur={() => focus(false)}
            placeholder="https://…"
            placeholderTextColor={c.dim}
            value={text}
            style={{
              fontFamily: 'Body',
              fontSize: 16,
              color: c.ink,
              padding: 14,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: focused ? c.brand : c.line
            }}
            onChangeText={set}
            onSubmitEditing={() => compare(text)}
          />
          {match === 'unknown' && !text && <Status value={labelCopy.unknown} />}
        </>
      )}
      {stage === 'camera' && (
        <>
          <T>Fit the whole QR code inside the frame.</T>
          <View style={{ aspectRatio: 1, borderRadius: 20, overflow: 'hidden' }}>
            <CameraView
              ref={camera}
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onMountError={cameraUnavailable}
              onCameraReady={async () => {
                const v = camera.current
                if (Platform.OS === 'ios' && v) {
                  try {
                    const lenses = await v.getAvailableLensesAsync()
                    if (camera.current === v && !lenses.length) cameraUnavailable()
                  } catch {}
                }
              }}
              onBarcodeScanned={({ data }) => {
                if (held.current) return
                held.current = true
                compare(data.length <= maxLinkLength ? data : '')
              }}
            />
            <View
              pointerEvents="none"
              style={{ position: 'absolute', inset: '12%', borderRadius: 18, borderWidth: 2, borderColor: '#FFFFFFCC' }}
            />
          </View>
        </>
      )}
      {stage === 'checking' && (
        <>
          <CheckIllustration scene={checkScene(step, '')} />
          <View accessibilityLiveRegion="polite">
            <T kind="label" style={{ textAlign: 'center' }}>
              {fileSteps[step] ?? 'Checking records'}…
            </T>
          </View>
        </>
      )}
      {stage === 'history' && (
        <>
          <T kind="label">
            Version {file.entries.length} · {file.network === 'main' ? 'Mainnet' : 'Testnet'}
          </T>
          <T kind="small">These checks use the file you opened. They can’t tell you if there’s a newer version.</T>
          <Fold icon={History} title="Product journey">
            <LocalJourney result={file} />
          </Fold>
          <ProductScope r={file} />
          <Fold icon={FileCheck2} title="File checks">
            <LocalChecks result={file} />
            <Value label="Passport ID" value={file.subject} copy />
          </Fold>
        </>
      )}
      {stage === 'online' && live && (
        <>
          {error && <T color={c.warning}>This is an earlier result. Your last try didn’t finish.</T>}
          <Status value={fileNotice(file, live)} />
          <Value label="Checked on this device" value={stamp(live.current.report.checkedAt)} />
          {hasChanges ? (
            <>
              <T kind="label">New since version {file.entries.length}</T>
              <LocalJourney result={live.current} from={file.entries.length} />
            </>
          ) : (
            !!live.current.entries.length && (
              <Value label="Latest entry found" value={journeyTitle(live.current.entries.at(-1)!)} />
            )
          )}
          <T raw kind="small">
            {issuerNote(live.current)}
          </T>
          <Fold icon={History} title="Full online history" subtitle={'Version ' + live.current.entries.length}>
            <LocalJourney result={live.current} />
          </Fold>
          <Fold icon={FileCheck2} title="Online checks">
            <LocalChecks result={live.current} />
          </Fold>
          <Button secondary icon={Globe} label="Check again online" onPress={check} />
        </>
      )}
    </Sheet>
  )
}
