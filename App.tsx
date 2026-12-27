import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, BackHandler, Keyboard, Linking, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  ArrowRight,
  CircleAlert,
  FileQuestion,
  RefreshCw,
  WifiOff,
  ScanLine,
  Keyboard as Keys
} from 'lucide-react-native'
import { Home, Manual, Scan, About } from './src/Start'
import { HistoryPage, PastRow, Report, pruneExports } from './src/Report'
import { Page, T, Panel, Header, Tap, Button, useColors, row, grow, fonts } from './src/ui'
import { InputError, EvidenceError, SAMPLE, type Network } from './src/identity'
import { SourceError, NotFound } from './src/sources'
import { verify, type Result } from './src/verify'
import { readHistory, mergeHistory, historyKey } from './src/history'

type Route = 'home' | 'scan' | 'manual' | 'about' | 'history' | 'report' | 'checking' | 'error'
type Request = { text: string; network: Network; exact: boolean }
function Reader() {
  const c = useColors(),
    [loaded, fontError] = useFonts(fonts)
  const [screen, show] = useState<Route>('home'),
    [network, change] = useState<Network>('main'),
    [history, setHistory] = useState<Result[]>([]),
    [ready, setReady] = useState(false)
  const [entryRevision, resetEntry] = useState(0)
  const [result, setResult] = useState<Result>(),
    [saved, setSaved] = useState(false),
    [error, setError] = useState<unknown>(),
    [stage, step] = useState({ label: 'Finding the passport', n: 0 })
  const from = useRef<Route>('home'),
    active = useRef<AbortController | null>(null),
    request = useRef<Request>({ text: '', network: 'main', exact: false })
  const historyRef = useRef<Result[]>([])
  const store = async (items: Result[]) => {
    const previous = historyRef.current
    historyRef.current = items
    setHistory(items)
    try {
      if (items.length) await AsyncStorage.setItem(historyKey, JSON.stringify(items))
      else await AsyncStorage.removeItem(historyKey)
    } catch {
      if (historyRef.current === items) {
        historyRef.current = previous
        setHistory(previous)
      }
      Alert.alert('Storage unavailable', 'The change could not be saved to this device.')
    }
  }
  useEffect(() => {
    let current = true
    pruneExports()
    AsyncStorage.getItem(historyKey)
      .then(raw => {
        if (current) {
          const recent = readHistory(raw)
          setHistory(recent)
          historyRef.current = recent
        }
      })
      .catch(() => Alert.alert('History unavailable'))
      .finally(() => {
        if (current) setReady(true)
      })
    const onLink = (url: string | null) => {
      if (!current || !url?.startsWith('passcheck://check?')) return
      try {
        const text = new URL(url).searchParams.get('link')
        if (!text) return
        active.current?.abort()
        request.current = { text, network: 'main', exact: false }
        // A second URL can arrive while the user is editing an earlier link.
        // Reset the form (including exact-ID mode) but keep their chosen network.
        resetEntry(n => n + 1)
        show('manual')
      } catch {}
    }
    void Linking.getInitialURL().then(onLink)
    const sub = Linking.addEventListener('url', e => onLink(e.url))
    return () => {
      current = false
      active.current?.abort()
      sub.remove()
    }
  }, [])
  const home = () => {
    active.current?.abort()
    show('home')
  }
  const back = () => {
    if (screen === 'report') show(from.current)
    else home()
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false
      back()
      return true
    })
    return () => subscription.remove()
  }, [screen])
  const check = async (text: string, net: Network, exact = false) => {
    Keyboard.dismiss()
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    request.current = { text, network: net, exact }
    step({ label: 'Finding the passport', n: 0 })
    show('checking')
    try {
      const r = await verify(
        text,
        net,
        controller.signal,
        (label, n) => {
          if (!controller.signal.aborted) step({ label, n })
        },
        undefined,
        exact
      )
      if (controller.signal.aborted) return
      setResult(r)
      setSaved(false)
      from.current = 'home'
      show('report')
      try {
        await store(mergeHistory(historyRef.current, r))
      } catch {
        Alert.alert('Report not saved', 'This report is too large for local history. You can still share it.')
      }
    } catch (err) {
      if (controller.signal.aborted) return
      setError(err)
      show('error')
    }
  }
  const again = () => {
    const { text, network, exact } = request.current
    void check(text, network, exact)
  }
  const open = (r: Result) => {
    from.current = screen
    setResult(r)
    setSaved(true)
    show('report')
  }
  const remove = (r?: Result) =>
    Alert.alert(
      r ? 'Delete this report?' : 'Clear all history?',
      'This removes the saved results from this device. Public records stay unchanged.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            pruneExports(true)
            void store(r ? historyRef.current.filter(i => i !== r) : [])
            if (screen === 'report') {
              setResult(undefined)
              back()
            }
          }
        }
      ]
    )
  const manual = () => {
    request.current = { text: '', network, exact: false }
    show('manual')
  }
  const retryManual = () => {
    change(request.current.network)
    show('manual')
  }
  const scan = () => show('scan')
  const list = () => show('history')
  const args = { back, network, change, check }
  if ((!loaded && !fontError) || !ready) return <ActivityIndicator style={grow} color={c.brand} />
  switch (screen) {
    case 'home':
      return (
        <Home
          actions={{
            paste: manual,
            scan,
            history: list,
            info: () => show('about'),
            sample: () => check(SAMPLE, 'main')
          }}
          network={network}
        >
          {history.length > 0 && (
            <View style={{ gap: 4 }}>
              <View style={row}>
                <T kind="heading" style={grow}>
                  Recent checks
                </T>
                <Tap label="View history" style={{ ...row, gap: 5 }} onPress={list}>
                  <T color={c.brand} kind="small">
                    View all
                  </T>
                  <ArrowRight size={16} color={c.brand} />
                </Tap>
              </View>
              <Panel style={{ paddingVertical: 6 }}>
                {history.slice(0, 2).map(r => (
                  <PastRow key={r.network + r.subject} r={r} open={() => open(r)} />
                ))}
              </Panel>
            </View>
          )}
        </Home>
      )
    case 'manual':
      return <Manual key={entryRevision} {...args} initial={request.current.text} exactMode={request.current.exact} />
    case 'scan':
      return <Scan {...args} paste={manual} />
    case 'about':
      return <About {...args} />
    case 'history':
      return <HistoryPage {...{ back, items: history, open, remove }} />
    case 'report':
      return result ? (
        <Report
          r={result}
          saved={saved}
          stored={history.includes(result)}
          back={back}
          recheck={() => check(result.requested, result.network, result.exact)}
          remove={() => remove(result)}
          another={home}
        />
      ) : null
    case 'checking':
      return (
        <Page>
          <Header title="Checking passport" back={home} />
          <View style={{ ...grow, justifyContent: 'center', gap: 24 }}>
            <ActivityIndicator size="large" color={c.brand} />
            <T kind="heading" style={{ textAlign: 'center' }}>
              {stage.label}
            </T>
            <View accessibilityLiveRegion="polite" accessibilityLabel={stage.label} style={{ ...row, gap: 6 }}>
              {[0, 1, 2, 3].map(n => (
                <View
                  key={n}
                  style={{ ...grow, height: 5, borderRadius: 6, backgroundColor: n <= stage.n ? c.brand : c.line }}
                />
              ))}
            </View>
            <T style={{ textAlign: 'center' }} kind="small" color={c.dim}>
              {request.current.network === 'main' ? 'Mainnet' : 'Testnet'} · Checking public evidence on this device
            </T>
          </View>
          <Tap label="Cancel check" onPress={home} style={row}>
            <T kind="label" color={c.brand}>
              Cancel
            </T>
          </Tap>
        </Page>
      )
    case 'error': {
      const offline = error instanceof SourceError,
        bad = error instanceof InputError,
        absent = error instanceof NotFound,
        blocked = error instanceof EvidenceError
      const title = offline
        ? 'Source unavailable'
        : bad
          ? 'Link not recognised'
          : absent
            ? 'No passport found'
            : blocked
              ? 'Check blocked'
              : 'Check interrupted'
      const Icon = offline ? WifiOff : absent ? FileQuestion : CircleAlert
      const previous = history.find(
        r => r.network === request.current.network && [r.subject, r.requested].includes(request.current.text.trim())
      )
      return (
        <Page>
          <Header title="Check result" back={home} />
          <Panel style={{ gap: 15, paddingVertical: 23 }}>
            <Icon size={34} color={blocked ? c.danger : c.warning} />
            <T kind="title">{title}</T>
            <T color={c.dim}>
              {offline || absent || bad || blocked
                ? error.message
                : 'Passcheck could not finish reading the supplied evidence. No successful check was recorded.'}
            </T>
            {!bad && (
              <T kind="mono" lines={4}>
                {request.current.text}
              </T>
            )}
            {previous && offline && (
              <>
                <T kind="label">Last saved report</T>
                <PastRow
                  r={previous}
                  open={() => {
                    open(previous)
                    from.current = 'home'
                  }}
                />
              </>
            )}
          </Panel>
          {!bad && !absent && !blocked && <Button label="Try again" onPress={again} icon={RefreshCw} />}
          <Button secondary={!bad && !absent} label="Edit link or network" icon={Keys} onPress={retryManual} />
          <Button secondary label="Scan another code" icon={ScanLine} onPress={scan} />
        </Page>
      )
    }
  }
}
export default function App() {
  const c = useColors()
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ ...grow, backgroundColor: c.page }}>
        <StatusBar style="auto" />
        <Reader />
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
