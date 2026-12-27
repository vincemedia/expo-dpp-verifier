import React, { useState, useRef, useEffect } from 'react'
import { View, Platform, TextInput, Linking, AppState, useWindowDimensions, ActivityIndicator } from 'react-native'
import * as Haptics from 'expo-haptics'
import { t } from './locale'
import { Offline } from './Offline'
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import {
  ScanLine,
  Image as Photo,
  ClipboardPaste,
  CircleX,
  Barcode,
  ArrowUpRight,
  ArrowRight,
  History,
  CircleHelp,
  ShieldCheck,
  Link2,
  Flashlight,
  FlashlightOff,
  Camera,
  Keyboard,
  ChevronRight,
  FileSearch,
  Clock3,
  Layers3,
  LockKeyhole,
  Settings2,
  Globe2
} from 'lucide-react-native'
import { SIGNED_SAMPLE, parseInput, exactInput, InputError, maxLinkLength, type Network } from './identity'
import {
  T,
  Header,
  Tap,
  Button,
  Page,
  Panel,
  IconButton,
  ProductImage,
  stamp,
  useColors,
  row,
  grow,
  Divider,
  Fold
} from './ui'
import { EmptyState } from './EmptyState'
import { PassportArt } from './PassportArt'
import { choosePassportPhoto } from './photo'
import { savedFor } from './history'
import type { Result } from './verify'

function usePhoto(review: (link: string) => void) {
  const [picking, setPicking] = useState(false)
  const [photoError, setError] = useState('')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const choose = async () => {
    if (picking) return
    setError('')
    setPicking(true)
    try {
      const link = await choosePassportPhoto()
      if (mounted.current && link) review(link)
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof InputError
            ? e.message
            : 'Could not read this photo. Try a screenshot or paste the passport link.'
        )
    } finally {
      if (mounted.current) {
        setPicking(false)
      }
    }
  }
  return { picking, choose, photoError, clearPhotoError: () => setError('') }
}

function PhotoError({ message }: { message: string }) {
  const c = useColors()
  return message ? (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: c.cream, padding: 12, borderRadius: 12 }}
    >
      <T kind="small" color={c.warning}>
        {message}
      </T>
    </View>
  ) : null
}

type StartActions = {
  review: (link: string) => void
  scan: () => void
  paste: () => void
  history: () => void
  info: () => void
  sample: () => void
}
export function Home({
  actions,
  children,
  network
}: {
  actions: StartActions
  children: React.ReactNode
  network: Network
}) {
  const c = useColors(),
    { width, height, fontScale } = useWindowDimensions()
  const { picking, choose, photoError } = usePhoto(actions.review)
  const returning = !!children
  const compact = returning || height < 720 || fontScale > 1.15
  const [lesson, setLesson] = useState(0)
  const lessons = [
    'Try a fictional battery with a real history. No camera needed.',
    'Look for five checks. They tell you if the history matches the public records.',
    'Compare the serial number on the result with the label. Even a real QR code can be copied.'
  ]
  return (
    <Page
      footer={
        <View style={{ gap: 10 }}>
          <PhotoError message={photoError} />
          <Button label="Scan QR code" onPress={actions.scan} icon={ScanLine} />
          <View style={{ flexDirection: width < 355 || fontScale > 1.15 ? 'column' : 'row', gap: 10 }}>
            <View style={{ flexBasis: 'auto', flexGrow: 1, flexShrink: 1 }}>
              <Button
                secondary
                label="Enter link"
                accessibilityLabel="Paste or type a link"
                onPress={actions.paste}
                icon={Link2}
              />
            </View>
            <View style={{ flexBasis: 'auto', flexGrow: 1, flexShrink: 1 }}>
              <Button
                secondary
                label={picking ? 'Reading…' : photoError ? 'Try another photo' : 'Use photo'}
                accessibilityLabel={photoError ? 'Try another photo' : 'Choose a photo or screenshot'}
                disabled={picking}
                onPress={choose}
                icon={Photo}
              />
            </View>
          </View>
        </View>
      }
      header={
        <Header
          title="Passcheck"
          right={
            <>
              <IconButton icon={History} label="History" onPress={actions.history} />
              <IconButton icon={CircleHelp} label="How it works and network" onPress={actions.info} />
            </>
          }
        />
      }
    >
      <View style={{ gap: 14 }}>
        <View style={{ alignItems: 'center', paddingTop: compact ? 0 : 8, paddingBottom: compact ? 0 : 8, gap: 8 }}>
          <PassportArt height={compact ? Math.max(88, Math.min(140, height * 0.12)) : Math.min(218, height * 0.23)} />
          <T kind="title" style={{ textAlign: 'center', marginTop: 6 }}>
            Check a product
          </T>
          <T color={c.dim} style={{ textAlign: 'center', maxWidth: 310 }}>
            {returning
              ? 'Scan a product label to check its history.'
              : 'A product passport records an item’s history. Scan the QR code on its label to check that history.'}
          </T>
        </View>
        {network === 'test' && (
          <Tap label="Switch network" onPress={actions.info} style={{ alignItems: 'center' }}>
            <T kind="label" color={c.warning}>
              Test mode is on · Change
            </T>
          </Tap>
        )}
      </View>
      <View style={{ gap: 10, marginTop: 6 }}>
        <T kind="heading">Try a sample</T>
        <Tap
          label="Check Hearth 10 sample, fictional home battery"
          onPress={actions.sample}
          style={{ ...row, padding: 14, borderRadius: 20, backgroundColor: c.card }}
        >
          {fontScale <= 1.65 && <ProductImage size={74} />}
          <View style={{ ...grow, gap: 2 }}>
            <View
              style={{
                alignSelf: 'flex-start',
                borderRadius: 6,
                backgroundColor: c.sampleTint,
                paddingHorizontal: 7,
                paddingVertical: 3
              }}
            >
              <T kind="tag" color={c.sample}>
                {network === 'test' ? 'SAMPLE · MAINNET' : 'SAMPLE'}
              </T>
            </View>
            <T kind="heading" style={{ fontSize: 20 }}>
              Hearth 10
            </T>
            <T color={c.dim} kind="small">
              Fictional home battery
            </T>
          </View>
          <View style={{ padding: 10, borderRadius: 30, backgroundColor: c.ice }}>
            <ArrowRight size={20} color={c.brand} />
          </View>
        </Tap>
      </View>
      {!returning && (
        <Panel>
          <Fold icon={FileSearch} title="Guide me through the sample">
            <T kind="tag" color={c.brand}>
              {lesson + 1} / 3
            </T>
            <T>{lessons[lesson]}</T>
            <Button
              secondary
              icon={ArrowRight}
              label={lesson < 2 ? 'Next' : 'Check Hearth 10'}
              onPress={() => (lesson < 2 ? setLesson(lesson + 1) : actions.sample())}
            />
            {lesson > 0 && (
              <Tap label="Previous step" onPress={() => setLesson(lesson - 1)}>
                <T color={c.brand}>Previous step</T>
              </Tap>
            )}
          </Fold>
        </Panel>
      )}
      {children}
      <Tap label="How Passcheck works" onPress={actions.info} style={{ ...row, gap: 7, marginTop: 'auto' }}>
        <ShieldCheck color={c.dim} size={17} />
        <T kind="small" style={{ flexShrink: 1 }} color={c.dim}>
          How Passcheck works
        </T>
        <ChevronRight size={15} color={c.dim} />
      </Tap>
    </Page>
  )
}
type NetworkControl = { network: Network; change: (n: Network) => void }
export function NetworkChoice({ network, change }: NetworkControl) {
  const c = useColors()
  return (
    <View style={{ gap: 9 }}>
      <T kind="label">Network</T>
      <T kind="small" color={c.dim}>
        Use Mainnet for published passports. Testnet is for practice records only.
      </T>
      <View style={{ ...row, backgroundColor: c.ice, padding: 4, borderRadius: 15, gap: 4 }}>
        {(['main', 'test'] as const).map(n => (
          <Tap
            key={n}
            label={n === 'main' ? 'Mainnet' : 'Testnet'}
            selected={network === n}
            onPress={() => change(n)}
            style={{ ...grow, alignItems: 'center', backgroundColor: network === n ? c.card : 'transparent' }}
          >
            <T kind="label" color={network === n ? c.brand : c.dim}>
              {n === 'main' ? 'Mainnet' : 'Testnet'}
            </T>
          </Tap>
        ))}
      </View>
    </View>
  )
}
type Check = (text: string, network: Network, exact?: boolean) => void
export function Manual({
  back,
  check,
  history,
  openSaved,
  network,
  change,
  initial = '',
  exactMode = false
}: {
  back: () => void
  check: Check
  initial?: string
  exactMode?: boolean
  history: Result[]
  openSaved: (r: Result, text: string, exact: boolean) => void
} & NetworkControl) {
  const c = useColors(),
    [text, set] = useState(initial),
    [exact, setExact] = useState(exactMode),
    [error, setError] = useState(''),
    [focused, focus] = useState(false)
  const field = useRef<TextInput>(null)
  const submit = () => {
    try {
      if (exact) exactInput(text)
      else parseInput(text)
      check(text, network, exact)
    } catch (e) {
      setError(e instanceof InputError ? e.message : 'Check the identifier and try again.')
    }
  }
  const preview = React.useMemo(() => {
    if (!exact && text.trim()) {
      try {
        return parseInput(text)
      } catch {
        return
      }
    }
  }, [text, exact])
  const cached = React.useMemo(() => savedFor(history, text, network, exact), [history, text, network, exact])
  const edit = (value: string) => {
    if (value.length > maxLinkLength) {
      set('')
      setError('This link is too long. Enter a shorter passport link or the exact public ID.')
      return
    }
    set(value)
    setError('')
  }
  const paste = async () => {
    try {
      const value = await Clipboard.getStringAsync()
      if (value.trim()) {
        edit(value.trim())
      } else setError('Your clipboard is empty. Type a link instead.')
    } catch {
      setError('Paste from the keyboard instead.')
    }
  }
  return (
    <Page
      header={<Header title={exact ? 'Enter a passport ID' : 'Enter a link'} back={back} />}
      footer={<Button label="Check passport" disabled={!text.trim()} icon={FileSearch} onPress={submit} />}
    >
      <T color={c.dim}>
        {exact
          ? 'Only enter a public passport ID. Passcheck sends the whole ID to the passport service.'
          : 'Use the full passport link from the product label. A store page won’t work.'}
      </T>
      <Panel>
        <View style={row}>
          <T kind="label" style={grow}>
            {exact ? 'Passport ID' : 'Passport link'}
          </T>
          {!!text && (
            <Tap
              label="Clear input"
              onPress={() => {
                set('')
                setError('')
                field.current?.focus()
              }}
              style={{ width: 44, alignItems: 'center' }}
            >
              <CircleX size={19} color={c.dim} />
            </Tap>
          )}
          <Tap label="Paste from clipboard" onPress={paste} style={{ ...row, gap: 6 }}>
            <ClipboardPaste size={17} color={c.brand} />
            <T kind="label" color={c.brand}>
              Paste
            </T>
          </Tap>
        </View>
        <TextInput
          ref={field}
          testID="passport-input"
          accessibilityLabel={t(exact ? 'Passport ID' : 'Passport link')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={exact ? 'default' : 'url'}
          placeholder={exact ? 'Exact public identifier' : 'https://…/01/…/21/…'}
          placeholderTextColor={c.dim}
          multiline
          value={text}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          onChangeText={edit}
          style={{
            fontFamily: 'Body',
            fontSize: 16,
            color: c.ink,
            borderWidth: 1.5,
            borderColor: error ? c.danger : focused ? c.brand : c.line,
            borderRadius: 12,
            padding: 14,
            minHeight: 116,
            maxHeight: 210,
            textAlignVertical: 'top'
          }}
        />
        {!!error && (
          <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
            <T color={c.danger} kind="small">
              {error}
            </T>
          </View>
        )}
        {!error && preview?.serial && (
          <View style={{ ...row, backgroundColor: c.ice, padding: 12, borderRadius: 12 }}>
            <Barcode size={22} color={c.brand} />
            <View style={grow}>
              <T kind="caption" color={c.dim}>
                Serial number in this link
              </T>
              <T kind="mono">{preview.serial}</T>
              <T kind="caption" color={preview.validDigit ? c.dim : c.warning}>
                Product code (GTIN) · {preview.gtin}
                {preview.validDigit ? '' : ' · This code may have a typo. Check the label.'}
              </T>
            </View>
          </View>
        )}
        {network === 'test' && (
          <T kind="small" color={c.warning}>
            Test mode is on. Only test passports will appear.
          </T>
        )}
      </Panel>
      {cached && !error && (
        <Tap
          label={'Open saved report for ' + cached.name}
          onPress={() => openSaved(cached, text, exact)}
          style={{ ...row, padding: 15, borderRadius: 16, backgroundColor: c.card }}
        >
          <History color={c.brand} size={21} />
          <View style={grow}>
            <T kind="label">Open saved report</T>
            <T kind="small" lines={2}>
              {cached.name}
            </T>
            <T kind="caption" color={c.dim}>
              {stamp(cached.report.checkedAt)} · Available offline
            </T>
          </View>
          <ChevronRight color={c.dim} size={18} />
        </Tap>
      )}
      <Panel style={{ paddingVertical: 3 }}>
        <Fold
          icon={Settings2}
          title="Advanced options"
          subtitle={exact ? 'Using an exact ID' : 'Network and exact ID'}
          open={exact || network === 'test'}
        >
          <NetworkChoice network={network} change={change} />
          <Divider />
          <T kind="small" color={c.dim}>
            Only use an exact ID if the company that made the passport gave you one.
          </T>
          <Tap
            label="Toggle exact ID entry"
            onPress={() => {
              setExact(!exact)
              setError('')
            }}
            style={{ alignSelf: 'flex-start' }}
          >
            <T color={c.brand} kind="small">
              {exact ? 'Use a passport link instead' : 'Use an exact passport ID'}
            </T>
          </Tap>
        </Fold>
      </Panel>
      <Panel>
        <Offline />
      </Panel>
      <Tap onPress={() => check(SIGNED_SAMPLE, 'main')} label="Try the Hearth 10 sample" style={{ ...row, gap: 5 }}>
        <T color={c.brand} style={{ flexShrink: 1, textAlign: 'center' }}>
          Try the Hearth 10 sample
        </T>
        <ArrowUpRight color={c.brand} size={17} />
      </Tap>
    </Page>
  )
}
export function Scan({
  back,
  paste,
  review,
  check,
  network
}: {
  back: () => void
  paste: () => void
  review: (link: string) => void
  check: Check
  network: Network
}) {
  const c = useColors(),
    [permission, ask, refresh] = useCameraPermissions(),
    [torch, light] = useState(false),
    [error, setError] = useState<'camera' | 'code'>(),
    held = useRef(false),
    camera = useRef<CameraView>(null)
  const unavailable = () => {
    light(false)
    setError('camera')
  }
  const { picking, choose: pick, photoError, clearPhotoError } = usePhoto(review)
  const choose = async () => {
    held.current = true
    light(false)
    await pick()
    held.current = false
  }
  const onReady = async () => {
    // iOS also reports a ready view when there is no rear capture device.
    const current = camera.current
    if (Platform.OS !== 'ios' || !current) return
    try {
      const lenses = await current.getAvailableLensesAsync()
      if (camera.current === current && !held.current && !lenses.length) unavailable()
    } catch {
      // Lens discovery is optional on devices where the preview is already working.
    }
  }
  useEffect(() => {
    const listener = AppState.addEventListener('change', s => {
      if (s === 'active') void refresh().catch(unavailable)
      else light(false)
    })
    return () => listener.remove()
  }, [refresh])
  const Light = torch ? FlashlightOff : Flashlight
  const onCode = ({ data }: { data: string }) => {
    if (held.current) return
    held.current = true
    light(false)
    try {
      if (data.startsWith('PCD1:') && data.length <= 2200) {
        review(data)
        return
      }
      const link = parseInput(data).requested
      void Haptics.selectionAsync().catch(() => {})
      check(link, network)
    } catch {
      setError('code')
    }
  }
  const photoAction = {
    icon: Photo,
    label: photoError ? 'Choose another photo' : 'Choose a photo or screenshot',
    onPress: choose
  }
  const linkAction = { icon: Keyboard, label: 'Paste or type a link', onPress: paste }
  if (!picking && permission && (!permission.granted || error || photoError)) {
    const retry = {
      icon: ScanLine,
      label: 'Scan again',
      onPress: () => {
        held.current = false
        clearPhotoError()
        setError(undefined)
      }
    }
    const access = {
      icon: Camera,
      label: permission.canAskAgain ? 'Allow camera access' : 'Open settings',
      onPress: () => {
        if (permission.canAskAgain) void ask().catch(unavailable)
        else void Linking.openSettings().catch(unavailable)
      }
    }
    const useImage = !!photoError || error === 'camera'
    const title = photoError
      ? 'Photo not recognised'
      : error === 'camera'
        ? 'Camera unavailable'
        : error === 'code'
          ? 'No passport in this code'
          : 'Scan a product label'
    const body =
      photoError ||
      (error === 'camera'
        ? 'Try a photo of the QR code or paste the passport link. You can check a product without a camera.'
        : error === 'code'
          ? 'Look for a QR code marked “Product passport” or “DPP”. No data was sent.'
          : permission.canAskAgain
            ? 'Allow camera access to read the QR code. Camera images stay on your phone.'
            : 'Turn on camera access for Passcheck in Settings, or choose a photo instead.')
    return (
      <Page
        header={<Header title="Scan QR code" back={back} />}
        footer={
          <>
            <Button {...(useImage ? photoAction : error ? retry : access)} />
            {!useImage && <Button secondary {...photoAction} />}
            <Button secondary {...linkAction} />
            {useImage && (
              <Tap label={retry.label} onPress={retry.onPress} style={{ ...row, gap: 7 }}>
                <ScanLine color={c.brand} size={19} />
                <T kind="label" color={c.brand}>
                  {retry.label}
                </T>
              </Tap>
            )}
          </>
        }
      >
        <EmptyState scene={useImage ? 'photo' : 'scan'} title={title} body={body} />
      </Page>
    )
  }
  return (
    <Page
      header={<Header title="Scan QR code" back={back} />}
      footer={
        <>
          {!picking && !!permission && (
            <Button
              icon={Light}
              label={torch ? 'Turn off flashlight' : 'Turn on flashlight'}
              secondary
              onPress={() => light(!torch)}
            />
          )}
          <Button secondary {...photoAction} disabled={picking} />
          <Button secondary {...linkAction} disabled={picking} />
        </>
      }
    >
      {picking ? (
        <Panel style={{ alignItems: 'center', gap: 12 }}>
          <ActivityIndicator color={c.brand} />
          <T kind="label">Reading QR code on this device…</T>
        </Panel>
      ) : !permission ? (
        <ActivityIndicator color={c.brand} />
      ) : (
        <>
          <View style={{ aspectRatio: 1, overflow: 'hidden', borderRadius: 24, backgroundColor: '#101224' }}>
            <CameraView
              ref={camera}
              onCameraReady={onReady}
              style={grow}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onCode}
              onMountError={unavailable}
            />
            <View
              pointerEvents="none"
              style={{ position: 'absolute', inset: '12%', borderRadius: 22, borderWidth: 1, borderColor: '#FFFFFF88' }}
            >
              {[0, 1, 2, 3].map(i => (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    width: 45,
                    height: 45,
                    borderTopLeftRadius: 22,
                    borderLeftWidth: 4,
                    borderTopWidth: 4,
                    borderColor: '#fff',
                    ...(i === 0 || i === 3 ? { left: -2 } : { right: -2 }),
                    ...(i < 2 ? { top: -2 } : { bottom: -2 }),
                    transform: [{ rotate: 90 * i + 'deg' }]
                  }}
                />
              ))}
            </View>
          </View>
          <T color={c.dim} style={{ textAlign: 'center' }}>
            Fit one QR code inside the frame.{' '}
            {network === 'main' ? 'The check starts automatically.' : 'Test mode checks test passports only.'}
          </T>
        </>
      )}
    </Page>
  )
}
export function About({ back, network, change }: { back: () => void } & NetworkControl) {
  const c = useColors()
  return (
    <Page header={<Header title="About Passcheck" back={back} />}>
      <T kind="heading">How it works</T>
      <Panel>
        <Fold icon={FileSearch} title="What’s a product passport?" open>
          <T>
            A digital product passport is a record for a product. It can show when a company created the record and what
            changed later, like a repair.
          </T>
          <T color={c.dim}>
            Look for a QR code marked “Product passport” or “DPP” on the item or its packaging. Scan it, use a photo of
            the code or paste the link.
          </T>
        </Fold>
        <Divider />
        <Fold icon={ShieldCheck} title="Does a pass mean it’s genuine?">
          <T>
            No. Passcheck checks the history against public records. Someone could still copy a real QR code onto a
            different item.
          </T>
          <T color={c.dim}>
            Compare the serial number on the item with the one in the passport. If they differ, check for typos and ask
            the seller before you rely on the record.
          </T>
        </Fold>
        <Divider />
        <Fold icon={CircleHelp} title="Words you might see">
          <T kind="label">GTIN</T>
          <T>The product code. Many items share it. A serial number picks out one item.</T>
          <T kind="label">Digital signature</T>
          <T>
            A way to check who signed an entry with a particular key and whether it changed later. The key alone can’t
            name a company.
          </T>
          <T kind="label">Block</T>
          <T>A batch of public records. Its height tells you where it sits in the chain.</T>
          <T kind="label">Mainnet / Testnet</T>
          <T>Mainnet is the live network. Testnet is for practice and development.</T>
        </Fold>
        <Divider />
        <Fold icon={Globe2} title="Where is my data sent?">
          <T>
            Passcheck sends the passport ID or product and serial numbers to the BSV Association’s passport service. It
            asks WhatsOnChain for public records and Chaintracks for block data by height. These services see your
            internet address. Scanning a code won’t open its website.
          </T>
        </Fold>
        <Divider />
        <Fold icon={Clock3} title="Is this the latest record?">
          <T>
            A new event might not show up right away. Saved results show what Passcheck found at the time. Tap “Check
            again” to look for updates.
          </T>
        </Fold>
        <Divider />
        <Fold icon={LockKeyhole} title="What stays on my device?">
          <T>
            Photos are read locally. The serial you type for comparison is never sent or saved. Up to 20 recent public
            reports are kept here. Delete one or clear them all from History.
          </T>
        </Fold>
        <Divider />
        <Fold icon={Layers3} title="Supported passports">
          <T>
            BSV Association DPP working draft, record versions 1 and 2. Scan an uncompressed GS1 item link, paste its
            path or enter any exact public passport ID. Only the selected public index is queried.
          </T>
          <T kind="mono">dpp-protocol 0.3.0-beta.14</T>
        </Fold>
      </Panel>
      <Panel style={{ paddingVertical: 4 }}>
        <Fold
          icon={Settings2}
          title="Advanced options"
          subtitle={network === 'test' ? 'Test mode is on' : 'Network settings'}
          open={network === 'test'}
        >
          <NetworkChoice network={network} change={change} />
          <T kind="small" color={c.dim}>
            The Hearth 10 sample always uses Mainnet.
          </T>
        </Fold>
      </Panel>
    </Page>
  )
}
