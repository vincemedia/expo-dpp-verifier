import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, BackHandler, Keyboard, Linking, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { getLinkingURL, clearInitialURL } from 'expo-linking'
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
import { Checking } from './src/Checking'
import { Home, Manual, Scan, About } from './src/Start'
import { HistoryPage, PastRow, Report, pruneExports } from './src/Report'
import { Page, T, Panel, Header, Tap, Button, useColors, row, grow, fonts } from './src/ui'
import { InputError, EvidenceError, incomingLink, SAMPLE, type Network } from './src/identity'
import { connections, SourceError, NotFound } from './src/sources'
import { verify, type Result } from './src/verify'
import { readHistory, mergeHistory, historyKey, savedFor, keepPrevious, type HistoryFilter } from './src/history'

type Route = 'home' | 'scan' | 'manual' | 'about' | 'history' | 'report' | 'checking' | 'error'
type Request = { text: string; network: Network; exact: boolean; previous?: Result }
function Reader() {
  const c = useColors(),
    [loaded, fontError] = useFonts(fonts)
  const [screen, show] = useState<Route>('home'),
    [network, change] = useState<Network>('main'),
    [history, setHistory] = useState<Result[]>([]),
    [ready, setReady] = useState(false)
  const [entryRevision, resetEntry] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<HistoryFilter>('all')
  const [result, setResult] = useState<Result>(),
    [saved, setSaved] = useState(false),
    [comparison, setComparison] = useState<Result>(),
    [error, setError] = useState<unknown>(),
    [stage, step] = useState({ label: 'Finding the passport', n: 0, retrying: false })
  const cancelTo = useRef<Route>('home'),
    from = useRef<Route>('home'),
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
      if (!current || !url) return
      clearInitialURL()
      const text = incomingLink(url)
      if (text) {
        active.current?.abort()
        request.current = { text, network: 'main', exact: false }
        // A second URL can arrive while the user is editing an earlier link.
        // Reset the form (including exact-ID mode) but keep their chosen network.
        resetEntry(n => n + 1)
        show('manual')
      }
    }
    const sub = Linking.addEventListener('url', e => onLink(e.url))
    // Expo retains links delivered between native startup and the JS subscription.
    onLink(getLinkingURL())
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
    if (screen === 'checking') {
      active.current?.abort()
      show(cancelTo.current)
    } else if (screen === 'report') show(from.current)
    else if (screen === 'error' && request.current.previous) show('report')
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
  const check = async (text: string, net: Network, exact = false, previous?: Result) => {
    if (screen !== 'error') cancelTo.current = screen === 'report' || screen === 'manual' ? screen : 'home'
    Keyboard.dismiss()
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    request.current = { text, network: net, exact, previous }
    step({ label: 'Finding the passport', n: 0, retrying: false })
    show('checking')
    try {
      const r = await verify(
        text,
        net,
        controller.signal,
        (label, n) => {
          if (!controller.signal.aborted) step({ label, n, retrying: false })
        },
        connections(net, controller.signal, retrying => {
          if (!controller.signal.aborted) step(current => ({ ...current, retrying }))
        }),
        { exact, previous }
      )
      if (controller.signal.aborted) return
      setResult(r)
      setSaved(false)
      setComparison(previous)
      if (!previous) from.current = 'home'
      show('report')
      if (historyRef.current.some(item => keepPrevious(item, r))) return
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
    const { text, network, exact, previous } = request.current
    void check(text, network, exact, previous)
  }
  const open = (r: Result) => {
    from.current = screen
    setComparison(undefined)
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
  const manual = (text = '') => {
    request.current = { text, network, exact: false }
    show('manual')
  }
  const retryManual = () => {
    change(request.current.network)
    show('manual')
  }
  const scan = () => show('scan')
  const list = () => {
    setQuery('')
    setFilter('all')
    show('history')
  }
  const args = { back, network, change, check }
  if ((!loaded && !fontError) || !ready) return <ActivityIndicator style={grow} color={c.brand} />
  switch (screen) {
    case 'home':
      return (
        <Home
          actions={{
            paste: () => manual(),
            review: manual,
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
      return (
        <Manual
          key={entryRevision}
          {...args}
          initial={request.current.text}
          exactMode={request.current.exact}
          history={history}
          openSaved={(r, text, exact) => {
            request.current = { text, network, exact }
            open(r)
          }}
        />
      )
    case 'scan':
      return <Scan {...args} paste={() => manual()} review={manual} />
    case 'about':
      return <About {...args} />
    case 'history':
      return <HistoryPage {...{ back, items: history, open, remove, query, setQuery, filter, setFilter }} />
    case 'report':
      return result ? (
        <Report
          r={result}
          previous={comparison}
          preserved={!saved && !history.includes(result) && history.some(r => keepPrevious(r, result))}
          saved={saved}
          stored={history.includes(result)}
          back={back}
          recheck={() => check(result.requested, result.network, result.exact, result)}
          remove={() => remove(result)}
          another={home}
        />
      ) : null
    case 'checking':
      return <Checking stage={stage} network={request.current.network} cancel={back} />
    case 'error': {
      const offline = error instanceof SourceError,
        bad = error instanceof InputError,
        absent = error instanceof NotFound,
        blocked = error instanceof EvidenceError
      const title = offline
        ? 'Can’t reach the records'
        : bad
          ? 'Link not recognised'
          : absent
            ? 'No passport found'
            : blocked
              ? 'Check blocked'
              : 'Check interrupted'
      const Icon = offline ? WifiOff : absent ? FileQuestion : CircleAlert
      const { network: net, text, exact } = request.current
      const previous = request.current.previous
        ? history.find(r => r.network === net && r.subject === request.current.previous?.subject)
        : savedFor(history, text, net, exact)
      return (
        <Page header={<Header title="Check result" back={back} />}>
          <Panel style={{ gap: 15, paddingVertical: 23 }}>
            <Icon size={34} color={blocked ? c.danger : c.warning} />
            <T kind="tag" color={c.dim}>
              {net === 'main' ? 'PASSPORT CHECK' : 'TEST MODE'}
            </T>
            <T kind="title">{title}</T>
            <T color={c.dim}>
              {offline || absent || bad || blocked
                ? error.message
                : 'Passcheck couldn’t read the full history. Try again or ask the seller for the passport link.'}
            </T>
            {!bad && (
              <T kind="mono" lines={4}>
                {request.current.text}
              </T>
            )}
            {previous && (offline || absent || request.current.previous) && (
              <>
                <T kind="label">Last saved report</T>
                <PastRow
                  r={previous}
                  open={() => {
                    const origin = from.current
                    open(previous)
                    from.current = request.current.previous ? origin : 'home'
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
