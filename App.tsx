import { organisation } from './src/organisation'
import { catalogue, snapshots } from './src/brc280/catalogue'
import type { BranchReport } from './src/brc280/passport'
import { BranchView } from './src/BranchView'
import { shareJson } from './src/shareJson'
import { CheckIllustration } from './src/CheckIllustration'
import { trustProviders } from './src/mobileTrust'
import { incomingLink, isQuickScan } from './src/links'
import React, { useEffect, useRef, useState } from 'react'
import { useLocales } from 'expo-localization'
import { refreshLanguage, t } from './src/locale'
import { Alert, BackHandler, Keyboard, Linking, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { getLinkingURL, clearInitialURL } from 'expo-linking'
import { useFonts } from 'expo-font'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ArrowRight, Link2, RefreshCw, ScanLine, Keyboard as Keys } from 'lucide-react-native'
import { EmptyState } from './src/EmptyState'
import { Draft } from './src/DraftPreview'
import { Checking } from './src/Checking'
import { Home, Manual, Scan, About } from './src/Start'
import { HistoryPage, PastRow, Report, pruneExports } from './src/Report'
import { Page, T, Panel, Divider, Header, Tap, Fold, Button, useColors, row, grow, fonts } from './src/ui'
import { InputError, EvidenceError, SIGNED_SAMPLE, type Network } from './src/identity'
import { SourceError, PublicationPending, NotFound } from './src/sources'
import * as Haptics from 'expo-haptics'
import { createVerifier } from './src/client'
import { outcome, type Result, type Preview } from './src/verify'
import {
  togglePin,
  sameProduct,
  readHistory,
  mergeHistory,
  historyKey,
  savedFor,
  keepPrevious,
  type HistoryFilter
} from './src/history'

const verifier = catalogue(createVerifier({ trustProviders }))
type Route = 'branch' | 'draft' | 'home' | 'scan' | 'manual' | 'about' | 'history' | 'report' | 'checking' | 'error'
type Request = { text: string; network: Network; exact: boolean; previous?: Result }
function Reader() {
  const [branch, setBranch] = useState<BranchReport>()
  const c = useColors(),
    [loaded, fontError] = useFonts(fonts)
  const [screen, show] = useState<Route>('home'),
    [network, change] = useState<Network>(organisation.network ?? 'main'),
    [history, setHistory] = useState<Result[]>([]),
    [ready, setReady] = useState(false)
  const [entryRevision, resetEntry] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<HistoryFilter>('all')
  const [result, setResult] = useState<Result>(),
    [preview, setPreview] = useState<Preview>(),
    [saved, setSaved] = useState(false),
    [comparison, setComparison] = useState<Result>(),
    [error, setError] = useState<unknown>(),
    [stage, step] = useState({ label: 'Finding the passport', n: 0, retrying: false })
  const scanOrigin = useRef<'history' | 'home'>('home')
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
      if (isQuickScan(url)) {
        active.current?.abort()
        Keyboard.dismiss()
        scanOrigin.current = 'home'
        resetEntry(n => n + 1)
        show('scan')
        return
      }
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
    } else if (screen === 'scan') show(scanOrigin.current)
    else if (screen === 'report') show(from.current)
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
    if (screen !== 'error') cancelTo.current = screen === 'scan' ? scanOrigin.current : screen
    Keyboard.dismiss()
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    request.current = { text, network: net, exact, previous }
    setPreview(undefined)
    step({ label: 'Finding the passport', n: 0, retrying: false })
    show('checking')
    try {
      const response = await verifier.verify(text, {
        network: net,
        signal: controller.signal,
        progress: (label, n, product) => {
          if (controller.signal.aborted) return
          if (product) setPreview(product)
          step({ label, n, retrying: false })
        },
        retrying: retrying => {
          if (!controller.signal.aborted) step(current => ({ ...current, retrying }))
        },
        exact,
        previous
      })
      if (controller.signal.aborted) return
      if (response.kind === 'brc280') {
        setBranch(response.report)
        show('branch')
        return
      }
      const r = response.report
      if (outcome(r) === 'passed' && r.entries.at(-1)?.op !== 'RETIRE') void Haptics.selectionAsync().catch(() => {})
      else
        void Haptics.notificationAsync(
          outcome(r) === 'failed' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Warning
        ).catch(() => {})
      setResult(r)
      setSaved(false)
      const recent = historyRef.current.find(item => sameProduct(item, r))
      const continued =
        recent &&
        recent.entries.length < r.entries.length &&
        recent.entries.every((e, i) => e.id === r.entries[i]?.id && e.out === r.entries[i]?.out)
      setComparison(previous ?? (continued ? recent : undefined))
      if (!previous) from.current = cancelTo.current === 'history' ? 'history' : 'home'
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
      t(r ? 'Delete this report?' : 'Clear all history?'),
      t('This removes the saved results from this device. Public records stay unchanged.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Delete'),
          style: 'destructive',
          onPress: () => {
            verifier.clearCache()
            pruneExports(true)
            void store(r ? historyRef.current.filter(i => !sameProduct(i, r)) : [])
            if (screen === 'report') {
              setResult(undefined)
              back()
            }
          }
        }
      ]
    )
  const manual = (text = '') => {
    if (text.startsWith('PCD1:')) {
      request.current = { text, network: 'test', exact: false }
      show('draft')
      return
    }
    request.current = { text, network, exact: false }
    show('manual')
  }
  const retryManual = () => {
    change(request.current.network)
    show('manual')
  }
  const scan = () => {
    scanOrigin.current = screen === 'history' ? 'history' : 'home'
    show('scan')
  }
  const sample = () => check(SIGNED_SAMPLE, 'main')
  const list = () => {
    setQuery('')
    setFilter('all')
    show('history')
  }
  const args = { back, network, change, check }
  if ((!loaded && !fontError) || !ready)
    return (
      <View style={{ ...grow, justifyContent: 'center' }}>
        <CheckIllustration scene="find" />
      </View>
    )
  const stored =
    result && history.find(item => sameProduct(result, item) && item.report.checkedAt === result.report.checkedAt)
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
            sample
          }}
          network={network}
        >
          {history.length > 0 && (
            <View style={{ gap: 4 }}>
              <View style={row}>
                <T kind="heading" style={grow}>
                  {history.some(item => item.pinned) ? 'Pinned and recent' : 'Recent checks'}
                </T>
                <Tap label="View history" style={{ ...row, gap: 5 }} onPress={list}>
                  <T color={c.brand} kind="small">
                    View all
                  </T>
                  <ArrowRight size={16} color={c.brand} />
                </Tap>
              </View>
              <Panel style={{ paddingVertical: 6 }}>
                {history.slice(0, 2).map((r, i) => (
                  <React.Fragment key={r.network + r.subject}>
                    {i > 0 && <Divider />}
                    <PastRow r={r} open={() => open(r)} />
                  </React.Fragment>
                ))}
              </Panel>
            </View>
          )}
        </Home>
      )
    case 'draft':
      return <Draft code={request.current.text} back={home} scan={scan} />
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
      return <Scan key={entryRevision} {...args} paste={() => manual()} review={manual} />
    case 'about':
      return <About {...args} />
    case 'branch': {
      if (!branch) return null
      const proof = snapshots.find(row => row.enrollment.trust.assetId === branch.assetId)?.proof
      return (
        <Page
          header={<Header title="Check result" back={home} />}
          footer={
            <>
              {proof && (
                <Button
                  secondary
                  icon={Link2}
                  label="Share public proof"
                  onPress={() => shareJson(JSON.stringify(proof))}
                />
              )}
              <Button icon={ScanLine} label="Check another passport" onPress={home} />
            </>
          }
        >
          <BranchView report={branch} />
        </Page>
      )
    }
    case 'history':
      return (
        <HistoryPage {...{ back, items: history, scan, sample, open, remove, query, setQuery, filter, setFilter }} />
      )
    case 'report':
      return result ? (
        <Report
          r={result}
          previous={comparison}
          preserved={!saved && !stored && history.some(r => keepPrevious(r, result))}
          saved={saved}
          stored={!!stored}
          pinned={!!stored?.pinned}
          pin={() => {
            try {
              void store(togglePin(historyRef.current, result))
            } catch {
              Alert.alert(
                'Can’t pin this report',
                'Keep up to five pins. Unpin another report or free up space in History.'
              )
            }
          }}
          back={back}
          recheck={() => check(result.requested, result.network, result.exact, result)}
          remove={() => remove(result)}
          another={home}
        />
      ) : null
    case 'checking': {
      const { text, network: net, exact, previous } = request.current
      return (
        <Checking
          stage={stage}
          text={text}
          network={net}
          preview={preview}
          cached={previous ? history.find(item => sameProduct(item, previous)) : savedFor(history, text, net, exact)}
          openSaved={item => {
            active.current?.abort()
            const origin = cancelTo.current === 'report' ? from.current : cancelTo.current
            open(item)
            from.current = origin
          }}
          cancel={back}
        />
      )
    }
    case 'error': {
      const offline = error instanceof SourceError,
        bad = error instanceof InputError,
        absent = error instanceof NotFound,
        blocked = error instanceof EvidenceError
      const pending = error instanceof PublicationPending
      const title = pending
        ? 'This passport isn’t ready yet'
        : offline
          ? 'Can’t reach the records'
          : bad
            ? 'Link not recognised'
            : absent
              ? 'No passport found'
              : blocked
                ? 'Check blocked'
                : 'Check interrupted'
      const retry = !bad && !absent && !blocked
      const edit = { label: 'Edit link or network', icon: Keys, onPress: retryManual }
      const { network: net, text, exact } = request.current
      const previous = request.current.previous
        ? history.find(r => r.network === net && r.subject === request.current.previous?.subject)
        : savedFor(history, text, net, exact)
      return (
        <Page
          header={<Header title="Check result" back={back} />}
          footer={
            <>
              <Button {...(retry ? { label: 'Try again', onPress: again, icon: RefreshCw } : edit)} />
              {retry && <Button secondary {...edit} />}
              <Button secondary label="Scan another code" icon={ScanLine} onPress={scan} />
            </>
          }
        >
          <EmptyState
            scene={offline ? 'offline' : absent ? 'search' : 'warning'}
            title={title}
            body={
              (net === 'test' ? 'Test mode is on. ' : '') +
              (pending || offline || absent || bad || blocked
                ? error.message
                : 'Passcheck couldn’t read the full history. Try again or ask the seller for the passport link.')
            }
          />
          {previous && (pending || offline || absent || request.current.previous) && (
            <Panel>
              <T kind="label">Open your last saved report</T>
              <PastRow
                r={previous}
                open={() => {
                  const origin = from.current
                  open(previous)
                  from.current = request.current.previous ? origin : 'home'
                }}
              />
            </Panel>
          )}
          {!bad && (
            <Fold icon={Link2} title={exact ? 'Passport ID you checked' : 'Link you checked'}>
              <T kind="mono" selectable>
                {text}
              </T>
            </Fold>
          )}
        </Page>
      )
    }
  }
}
export default function App() {
  refreshLanguage(useLocales()[0]?.languageCode)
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
