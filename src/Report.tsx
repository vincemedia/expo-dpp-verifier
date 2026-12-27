import React, { useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  View,
  Alert,
  Share,
  Modal,
  StyleSheet,
  TextInput,
  Keyboard,
  Linking
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import {
  Wrench,
  Handshake,
  Pin,
  PinOff,
  Stamp,
  ArrowLeftRight,
  Archive,
  FilePenLine,
  CircleCheck,
  CircleX,
  CircleMinus,
  CircleHelp,
  FileText,
  Eye,
  Database,
  ListFilter,
  OctagonAlert,
  Box,
  Info,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Share2,
  RefreshCw,
  ShieldCheck,
  PackageOpen,
  Barcode,
  Search,
  ExternalLink,
  Trash2,
  ScanLine,
  Play,
  type LucideIcon,
  History
} from 'lucide-react-native'
import { t, language } from './locale'
import { assess, type Comparison } from './assessment'
import { productNotes } from './productUse'
import { ProductArt, ProductHeading } from './ProductArt'
import { SerialReader } from './SerialReader'
import { ShareCard } from './ShareCard'
import { Offline } from './Offline'
import { identify } from './identity'
import { EmptyState } from './EmptyState'
import { filterHistory, type HistoryFilter } from './history'
import {
  recency,
  differences,
  labelDifference,
  recheckSummary,
  shareSummary,
  journeyTitle,
  referenceIndex,
  simpleNames,
  extraIssues
} from './findings'
import { transactionUrl } from './sources'
import { core, outcome, statusOf, type Finding, type Result } from './verify'
import { descriptions, labels, freshness, exportReport, titles, explanation } from './findings'
import {
  T,
  Panel,
  Page,
  Header,
  Fold,
  Divider,
  Value,
  ProductImage,
  Button,
  CopyButton,
  Tap,
  IconButton,
  useColors,
  row,
  grow,
  stamp
} from './ui'
const reasons: Record<string, string> = {
  'no-evidence': 'The passport did not include the information needed for this check.',
  'policy-missing': 'We don’t have rules that confirm who can issue this passport.',
  'schema-unavailable': 'Passcheck doesn’t have a way to check this product format.',
  'not-selected': 'No trusted policy or source was selected.',
  'publisher-policy-invalid': 'The publisher policy could not be authenticated.',
  'header-source-unavailable': 'The block header service did not answer.',
  'proof-absent': 'The index did not supply every inclusion proof.',
  'not-inspected': 'Inspection stopped at an earlier problem.'
}
const icons = { pass: CircleCheck, fail: CircleX, unknown: CircleHelp, 'not-applicable': CircleMinus }
function EvidenceEntry({ r, index, reference }: { r: Result; index: number; reference?: string }) {
  const c = useColors()
  const entry = r.entries[index]!
  const status = reference ? undefined : entry.copy
  return (
    <Fold
      icon={status ? icons[status] : Box}
      title={index + 1 + ' · ' + journeyTitle(entry)}
      subtitle={[stamp(entry.time), status && labels[status]].filter(Boolean).join(' · ')}
      color={status === 'fail' ? c.danger : status === 'pass' ? c.success : status ? c.warning : undefined}
    >
      <Value label={'Journey entry ' + (index + 1)} value={reference ?? entry.id} copy />
      {entry.block != null && <Value label="Block height" value={String(entry.block)} />}
      <Value label="Passport output" value={String(entry.out)} />
      <TransactionLink network={r.network} id={entry.id} />
    </Fold>
  )
}
function CheckRow({ r, id, name }: { r: Result; id: Finding; name?: string }) {
  const c = useColors(),
    state = statusOf(r, id),
    Icon = icons[state],
    color = state === 'pass' ? c.success : state === 'fail' ? c.danger : c.dim
  const [title, description] = descriptions[id],
    check = r.report.checks.find(k => k.name === id)
  return (
    <Fold inlineStatus icon={Icon} title={name ?? title} subtitle={labels[state]} color={color} open={state === 'fail'}>
      <T kind="small">{description}</T>
      {id === 'issuerAuthority' && r.issuerRevoked ? (
        <T kind="small" color={color}>
          The key that signed the first entry was revoked in this verifier’s directory.
        </T>
      ) : (
        check?.reasonCode && (
          <T kind="small" color={color}>
            {reasons[check.reasonCode] ?? check.reasonCode.replaceAll('-', ' ')}
          </T>
        )
      )}
      {id === 'copies' && r.entries.map((e, i) => <EvidenceEntry key={e.id} r={r} index={i} />)}
      {check?.scope?.stateIndex != null && <T kind="small">Entry {check.scope.stateIndex + 1}</T>}
      {!!check?.evidenceRefs.length && (
        <View>
          <T kind="caption" color={c.dim}>
            Evidence references · {check.evidenceRefs.length}
          </T>
          {check.evidenceRefs.map((ref, index) => {
            const entry = referenceIndex(r.entries, ref)
            return entry < 0 ? (
              <Value key={index} label={'Reference ' + (index + 1)} value={ref} copy />
            ) : (
              <EvidenceEntry key={index} r={r} index={entry} reference={ref} />
            )
          })}
        </View>
      )}
    </Fold>
  )
}
function CheckOverview({ r }: { r: Result }) {
  const c = useColors()
  const issues = extraIssues(r)
  return (
    <Panel style={{ gap: 0, paddingVertical: 5 }}>
      {issues.map(check => (
        <CheckRow key={check.name} id={check.name} r={r} />
      ))}
      <Fold icon={ShieldCheck} title="What did we check?" open={outcome(r) !== 'passed'}>
        <T kind="small" color={c.dim}>
          {freshness[r.report.observations.latestState]}
        </T>
        {core.map(id => (
          <CheckRow key={id} id={id} r={r} name={simpleNames[id]} />
        ))}
      </Fold>
      <Divider />
      <Fold icon={Info} title="What can’t this prove?">
        <CheckRow id="issuerAuthority" r={r} />
        <CheckRow id="schema" r={r} />
        <T kind="small">Anyone can copy a QR code. Even a matching serial number can appear on a fake item.</T>
        <T kind="small" color={c.dim}>
          Passcheck can’t prove ownership, that product details are true or that the product meets legal standards.
        </T>
      </Fold>
    </Panel>
  )
}
function Checks({ r, ids }: { r: Result; ids: readonly Finding[] }) {
  return (
    <Panel style={{ gap: 0, paddingVertical: 5 }}>
      {ids.map((id, i) => (
        <React.Fragment key={id}>
          {i > 0 && <Divider />}
          <CheckRow r={r} id={id} />
        </React.Fragment>
      ))}
    </Panel>
  )
}
// Android can finish the chooser before the recipient has opened its file.
// Keep recent handoffs available, then clean only our exports on startup or deletion.
export function pruneExports(all = false) {
  try {
    for (const file of Paths.cache.list()) {
      if (!(file instanceof File)) continue
      const match = /^Passcheck-(\d+)\.(?:json|png)$/.exec(file.name)
      if (match && (all || Date.now() - Number(match[1]) > 86400000)) file.delete()
    }
  } catch {
    // The OS may already have evicted a temporary file.
  }
}
async function shareReport(r: Result, saved: boolean, portable = false) {
  try {
    const contents = JSON.stringify(portable ? r.bundle : exportReport(r, saved), null, portable ? undefined : 2)
    if (!(await Sharing.isAvailableAsync())) {
      await Share.share({ message: contents })
      return
    }
    const file = new File(Paths.cache, 'Passcheck-' + Date.now() + '.json')
    file.create()
    file.write(contents)
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Share verification report'
    })
  } catch {
    Alert.alert('Could not share the report', 'Try again or check your device’s sharing settings.')
  }
}
function verdict(state: ReturnType<typeof outcome>, c: ReturnType<typeof useColors>) {
  return {
    title: titles[state],
    Icon: state === 'passed' ? CircleCheck : state === 'failed' ? CircleX : OctagonAlert,
    color: state === 'passed' ? c.success : state === 'failed' ? c.danger : c.warning,
    bg: state === 'passed' ? c.mint : state === 'failed' ? c.rose : c.cream
  }
}
export function PastRow({ r, open, remove }: { r: Result; open: () => void; remove?: () => void }) {
  const c = useColors(),
    { title, severity } = assess(r),
    { Icon, color } = verdict(severity, c),
    id = identify(r.subject)
  return (
    <View style={{ ...row, gap: 6 }}>
      <Tap
        style={{ ...row, ...grow, paddingVertical: 7 }}
        onPress={open}
        label={
          'Saved report for ' + r.name + (r.pinned ? ', Pinned' : '') + ', ' + title + ', ' + stamp(r.report.checkedAt)
        }
      >
        {r.sample ? <ProductImage size={54} /> : <ProductArt r={r} size={54} />}
        <View style={grow}>
          <T raw kind="label" lines={1}>
            {r.name}
          </T>
          <T raw kind="caption" lines={1} color={c.dim}>
            {r.network === 'test' ? 'Testnet · ' : ''}
            {id.serial ?? r.subject}
          </T>
          <T kind="caption" color={c.dim}>
            {r.pinned ? '★ ' : ''}
            {stamp(r.report.checkedAt)}
          </T>
          {remove && (
            <View style={{ ...row, gap: 5, marginTop: 4 }}>
              <Icon size={15} color={color} />
              <T kind="small" color={color} style={{ flexShrink: 1 }}>
                {title}
              </T>
            </View>
          )}
        </View>
        {!remove && <Icon size={20} color={color} />}
        {!remove && <ChevronRight color={c.dim} size={18} />}
      </Tap>
      {remove && (
        <Tap label={'Delete ' + r.name} onPress={remove} style={{ width: 44, alignItems: 'center' }}>
          <Trash2 color={c.danger} size={19} />
        </Tap>
      )}
    </View>
  )
}
function FilterChip({
  icon: Icon,
  label,
  count,
  active,
  onPress,
  group,
  color
}: {
  icon: LucideIcon
  label: string
  count: number
  active: boolean
  onPress: () => void
  group: 'reports' | 'findings'
  color?: string
}) {
  const c = useColors()
  const ink = active ? '#FFFFFF' : (color ?? c.ink)
  return (
    <Tap
      label={label + ' ' + group + ', ' + count}
      selected={active}
      onPress={onPress}
      style={{
        ...row,
        gap: 6,
        paddingHorizontal: 13,
        paddingVertical: 8,
        backgroundColor: active ? c.button : c.card,
        borderRadius: 24
      }}
    >
      <Icon color={ink} size={16} />
      <T kind="small" style={{ flexShrink: 1 }} color={ink}>
        {label} · {count}
      </T>
    </Tap>
  )
}
const historyLabels = { all: 'All', passed: 'Passed', failed: 'Failed', partial: 'Incomplete', review: 'Review needed' }
export function HistoryPage({
  items,
  scan,
  sample,
  query,
  setQuery,
  filter,
  setFilter,
  open,
  remove,
  back
}: {
  items: Result[]
  scan: () => void
  sample: () => void
  query: string
  setQuery: (value: string) => void
  filter: HistoryFilter
  setFilter: (filter: HistoryFilter) => void
  open: (r: Result) => void
  remove: (r?: Result) => void
  back: () => void
}) {
  const c = useColors()
  const { visible, counts } = filterHistory(items, query, filter)
  const filtered = !!query.trim() || filter !== 'all'
  const reset = () => {
    Keyboard.dismiss()
    setQuery('')
    setFilter('all')
  }
  const [focused, focus] = useState(false)
  const removeFilter = counts.all > 0 && !!query.trim()
  const actions = !items.length ? (
    <>
      <Button label="Scan QR code" icon={ScanLine} onPress={scan} />
      <Button secondary label="Try the Hearth 10 sample" icon={Play} onPress={sample} />
    </>
  ) : !visible.length ? (
    removeFilter ? (
      <Button
        label="Remove filter"
        icon={ListFilter}
        onPress={() => {
          Keyboard.dismiss()
          setFilter('all')
        }}
      />
    ) : (
      <Button icon={History} label="Show all reports" onPress={reset} />
    )
  ) : null
  return (
    <Page header={<Header title="History" back={back} />} footer={actions}>
      {items.length ? (
        <>
          <View style={{ gap: 10 }}>
            <View
              style={{
                ...row,
                backgroundColor: c.card,
                paddingHorizontal: 14,
                borderRadius: 15,
                borderWidth: 1.5,
                borderColor: focused ? c.brand : c.line
              }}
            >
              <Search size={20} color={focused ? c.brand : c.dim} />
              <TextInput
                testID="history-search"
                accessibilityLabel={t('Search saved reports')}
                placeholder={t('Name, serial or product code')}
                placeholderTextColor={c.dim}
                value={query}
                onChangeText={setQuery}
                onFocus={() => focus(true)}
                onBlur={() => focus(false)}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                style={{ ...grow, color: c.ink, fontFamily: 'Body', fontSize: 16, minHeight: 52 }}
              />
              {!!query && (
                <Tap label="Clear search" onPress={() => setQuery('')} style={{ width: 44, alignItems: 'center' }}>
                  <CircleX size={20} color={c.dim} />
                </Tap>
              )}
            </View>
            <View style={{ ...row, flexWrap: 'wrap', gap: 8 }}>
              {(['all', 'failed', 'review', 'partial', 'passed'] as const).map(key => {
                if (!counts[key] && key !== filter && key !== 'all') return null
                const { Icon, color } = key === 'all' ? { Icon: ListFilter, color: c.ink } : verdict(key, c)
                return (
                  <FilterChip
                    key={key}
                    group="reports"
                    active={filter === key}
                    label={historyLabels[key]}
                    count={counts[key]}
                    icon={Icon}
                    color={color}
                    onPress={() => setFilter(filter === key ? 'all' : key)}
                  />
                )
              })}
            </View>
            <T kind="small" color={c.dim}>
              {filtered ? visible.length + ' of ' : ''}
              {items.length} {items.length === 1 ? 'report' : 'reports'} saved on this device
            </T>
          </View>
          {visible.length ? (
            <Panel style={{ paddingVertical: 6 }}>
              {visible.map((r, i) => (
                <React.Fragment key={r.network + r.subject}>
                  {i > 0 && <Divider />}
                  <PastRow r={r} open={() => open(r)} remove={() => remove(r)} />
                </React.Fragment>
              ))}
            </Panel>
          ) : (
            <EmptyState
              scene="search"
              compact={focused}
              title="No matching reports"
              body={
                counts.all
                  ? 'Your filter is hiding results. Remove it to see the matches.'
                  : 'Try part of the name or the last few digits of the serial number.'
              }
            />
          )}
          {!filtered && (
            <Tap label="Clear history" style={{ ...row, marginTop: 'auto' }} onPress={() => remove()}>
              <Trash2 color={c.danger} size={19} />
              <T color={c.danger}>Clear history</T>
            </Tap>
          )}
        </>
      ) : (
        <EmptyState
          scene="history"
          title="No checks yet"
          body="Scan your first product label. Your last 20 reports stay on this phone so you can read them offline."
        />
      )}
    </Page>
  )
}
function LabelCheck({
  serial,
  sample,
  onCompare
}: {
  serial: string
  sample: boolean
  onCompare: (state: Comparison) => void
}) {
  const c = useColors()
  const [open, setOpen] = useState(false)
  const [entered, setEntered] = useState('')
  const [compared, setCompared] = useState(false)
  const [focused, focus] = useState(false)
  const difference = compared ? labelDifference(serial, entered) : undefined
  const matches = !difference
  const color = matches ? c.success : c.danger
  const Status = matches ? CircleCheck : CircleX
  const edit = (value: string) => {
    setEntered(value)
    setCompared(false)
    onCompare('unchecked')
  }
  const compare = () => {
    Keyboard.dismiss()
    setCompared(Boolean(entered.trim()))
    onCompare(!entered.trim() ? 'unchecked' : serial === entered ? 'match' : 'mismatch')
  }
  const toggle = () => {
    Keyboard.dismiss()
    setOpen(!open)
  }
  const label = compared ? (matches ? 'Serial numbers match' : 'Serial numbers differ') : 'Compare serial numbers'
  const Chevron = open ? ChevronDown : ChevronRight
  const ActionIcon = compared ? Status : Barcode
  return (
    <View style={{ gap: 10 }}>
      <Tap
        label={label}
        onPress={toggle}
        expanded={open}
        style={{
          ...row,
          backgroundColor: compared ? (matches ? c.mint : c.rose) : c.button,
          borderRadius: 14,
          minHeight: 54,
          paddingVertical: 13,
          paddingHorizontal: 16
        }}
      >
        <ActionIcon size={22} color={compared ? color : '#fff'} />
        <T kind="label" style={grow} color={compared ? color : '#fff'}>
          {label}
        </T>
        <Chevron size={20} color={compared ? color : '#fff'} />
      </Tap>
      {open && (
        <>
          {sample ? (
            <>
              <T kind="small" color={c.dim}>
                Try both outcomes or enter a serial below.
              </T>
              <View style={{ ...row, flexWrap: 'wrap', gap: 8 }}>
                {['Try a match', 'Try a mismatch'].map((text, index) => (
                  <Tap
                    key={text}
                    label={text}
                    onPress={() => {
                      Keyboard.dismiss()
                      setEntered(index === 0 ? serial : serial.slice(0, -1) + (serial.endsWith('0') ? '1' : '0'))
                      setCompared(true)
                      onCompare(index === 0 ? 'match' : 'mismatch')
                    }}
                    style={{ backgroundColor: c.ice, paddingHorizontal: 12, alignItems: 'center', flexGrow: 1 }}
                  >
                    <T kind="small" color={c.brand} style={{ fontFamily: 'Strong' }}>
                      {text}
                    </T>
                  </Tap>
                ))}
              </View>
            </>
          ) : (
            <T kind="small" color={c.dim}>
              Find “Serial” or “S/N” on the item. Type it exactly, including capital letters, spaces and any zeros at
              the start. It stays on this phone.
            </T>
          )}
          <SerialReader fill={edit} />
          <TextInput
            testID="label-serial"
            accessibilityLabel={t('Serial on the product')}
            placeholder={t('Serial on the product')}
            placeholderTextColor={c.dim}
            autoComplete="off"
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            value={entered}
            onChangeText={edit}
            onFocus={() => focus(true)}
            onBlur={() => focus(false)}
            returnKeyType="done"
            onSubmitEditing={compare}
            style={{
              fontFamily: 'Mono',
              fontSize: 16,
              color: c.ink,
              borderColor: focused ? c.brand : c.line,
              borderWidth: 1.5,
              borderRadius: 12,
              padding: 14,
              minHeight: 52
            }}
          />
          {compared ? (
            <View
              accessible
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={{ ...row, borderRadius: 12, padding: 12, backgroundColor: matches ? c.mint : c.rose }}
            >
              <Status size={20} color={color} />
              <T kind="small" style={grow} color={color}>
                {matches
                  ? 'The numbers match. A copied label could also match.'
                  : difference +
                    (sample
                      ? ' Try again with the sample number.'
                      : ' Check for typos. If it still differs, ask the seller before trusting this passport.')}
              </T>
            </View>
          ) : (
            <Button icon={Barcode} secondary label="Check for a match" disabled={!entered.trim()} onPress={compare} />
          )}
        </>
      )}
    </View>
  )
}

function MessagePreview({ message }: { message: string }) {
  const c = useColors()
  return (
    <>
      <View style={{ backgroundColor: c.page, borderRadius: 12, padding: 12 }}>
        <T raw selectable kind="small">
          {message}
        </T>
      </View>
      <Button
        secondary
        icon={Share2}
        label="Share message"
        onPress={() =>
          Share.share({ message }).catch(() =>
            Alert.alert(t('Could not share the summary'), t('Try again or check your device’s sharing settings.'))
          )
        }
      />
    </>
  )
}
function PassportActions({
  r,
  previous,
  comparison,
  saved
}: {
  r: Result
  previous?: Result
  comparison: Comparison
  saved: boolean
}) {
  const c = useColors(),
    id = identify(r.subject)
  const notes = productNotes(r, language(), comparison, saved)
  const warranty = notes?.warranty
  const facts = new Map(r.facts)
  const latest = r.entries.at(-1)!
  const issuer = statusOf(r, 'issuerAuthority')
  const tile = (Icon: LucideIcon, backgroundColor: string, color: string) => (
    <View
      style={{
        width: 40,
        height: 40,
        backgroundColor,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <Icon size={21} color={color} />
    </View>
  )
  return (
    <View style={{ gap: 10 }}>
      <View style={{ ...row, flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
        <T kind="heading">From the passport</T>
        {issuer === 'pass' && r.issuer ? (
          <T raw kind="small" color={c.success}>
            {t('Verified issuer')} · {r.issuer}
          </T>
        ) : (
          <View style={{ ...row, gap: 5 }}>
            <Info size={15} color={issuer === 'fail' ? c.danger : c.dim} />
            <T kind="caption" style={{ flexShrink: 1 }} color={issuer === 'fail' ? c.danger : c.dim}>
              {r.issuerRevoked
                ? 'Issuer key revoked'
                : issuer === 'fail'
                  ? 'Issuer check failed'
                  : 'Issuer unconfirmed'}
            </T>
          </View>
        )}
      </View>
      <Panel style={{ gap: 0, paddingVertical: 6 }}>
        {warranty && (
          <>
            <Fold
              icon={CalendarDays}
              leading={tile(CalendarDays, c.cream, c.warning)}
              title={warranty.label}
              subtitle={warranty.value}
            >
              <T kind="small" color={c.dim}>
                Ask the seller to confirm coverage before you buy or book a repair.
              </T>
              <MessagePreview message={warranty.question} />
              <CopyButton label="Copy question for seller" confirmation="Question copied" value={warranty.question} />
            </Fold>
            <Divider />
          </>
        )}
        <Fold
          icon={History}
          leading={tile(History, c.ice, c.brand)}
          title="Product journey"
          rawSubtitle
          subtitle={
            t('Latest') + ' · ' + (latest.op === 'UPDATE' && latest.note ? latest.note : t(journeyTitle(latest)))
          }
        >
          <Journey r={r} previous={previous} />
        </Fold>
        <Divider />
        <Fold
          icon={PackageOpen}
          leading={tile(PackageOpen, c.mint, c.success)}
          title="Product details"
          rawSubtitle
          subtitle={facts.get('Manufacturer') || facts.get('Brand') || facts.get('Model') || facts.get('Category')}
        >
          <T kind="small" color={c.dim}>
            {r.sample
              ? 'Hearth 10 is a made-up battery with a real public record. The example uses an older product format.'
              : 'These details come from the passport. Passcheck can’t confirm they are true.'}
          </T>
          {id.gtin && <Value label="Product code (GTIN)" value={id.gtin} copy />}
          {id.gtin && (
            <T color={id.validDigit ? c.dim : c.warning} kind="small">
              {id.validDigit
                ? 'The last digit fits the rest of the code.'
                : 'The last digit doesn’t fit the rest of the code. Check it against the label.'}
            </T>
          )}
          {id.serial && <Value label="Serial number" value={id.serial} copy />}
          {r.facts.map(([key, v]) => (
            <Value label={key} value={v} key={key} />
          ))}
          <Value label="Signed passport ID" value={r.subject} copy />
          {r.requested !== r.subject && <Value label="Requested identifier" value={r.requested} copy />}
        </Fold>
        {notes && (
          <>
            <Divider />
            <Fold icon={Wrench} leading={tile(Wrench, c.ice, c.brand)} title="Ask about a repair">
              <T kind="small" color={c.dim}>
                Check the details before sharing them with a repair shop. Add a description of the problem.
              </T>
              <MessagePreview message={notes.repair} />
            </Fold>
            <Divider />
            <Fold icon={Handshake} leading={tile(Handshake, c.cream, c.warning)} title="Buying or selling used">
              <T kind="small" color={c.dim}>
                Compare the label in person and check the product journey for repairs. The passport can’t prove
                ownership.
              </T>
              <MessagePreview message={notes.resale} />
            </Fold>
          </>
        )}
      </Panel>
    </View>
  )
}
function TransactionLink({ network, id }: { network: Result['network']; id: string }) {
  const url = transactionUrl(network, id)
  if (!url) return null
  const open = async () => {
    try {
      await Linking.openURL(url)
    } catch {
      Alert.alert('Could not open WhatsOnChain', 'Copy the transaction ID above and search for it on WhatsOnChain.')
    }
  }
  return <Button secondary icon={ExternalLink} label="View on WhatsOnChain" onPress={open} />
}
// A short native pulse draws attention to a new result. The content is
// immediately readable even when animations are disabled or interrupted.
function ResultMark({ active, children }: { active: boolean; children: React.ReactNode }) {
  const [scale] = useState(() => new Animated.Value(1))
  React.useEffect(() => {
    if (!active) return
    let disposed = false
    const reset = () => {
      scale.stopAnimation()
      scale.setValue(1)
    }
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      if (reduced) {
        disposed = true
        reset()
      }
    })
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => {
        if (disposed || reduced) return
        Animated.sequence(
          [1.13, 1].map((toValue, i) =>
            Animated.timing(scale, { toValue, duration: i ? 235 : 145, useNativeDriver: true, isInteraction: false })
          )
        ).start()
      })
      .catch(() => {})
    return () => {
      disposed = true
      preference.remove()
      reset()
    }
  }, [active, scale])
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
}
function Journey({ r, previous }: { r: Result; previous?: Result }) {
  const [shown, show] = useState(5)
  const c = useColors()
  return (
    <View>
      {r.entries.slice(0, shown).map((e, i) => (
        <View
          key={e.id}
          style={{
            paddingVertical: 5,
            ...(previous &&
              i >= previous.entries.length && {
                backgroundColor: c.ice,
                borderRadius: 14,
                paddingHorizontal: 8,
                marginVertical: 3
              })
          }}
        >
          {i > 0 && (
            <View style={{ position: 'absolute', left: 15, top: 0, height: 35, width: 2, backgroundColor: c.ice }} />
          )}
          {i < r.entries.length - 1 && (
            <View style={{ position: 'absolute', left: 15, top: 35, bottom: 0, width: 2, backgroundColor: c.ice }} />
          )}
          <Fold
            icon={Box}
            leading={
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: c.ice,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <ResultMark active={!!previous && i >= previous.entries.length}>
                  {React.createElement(
                    e.op === 'ISSUE'
                      ? Stamp
                      : e.op === 'RETIRE'
                        ? Archive
                        : e.op === 'TRANSFER'
                          ? ArrowLeftRight
                          : FilePenLine,
                    { size: 17, color: c.brand }
                  )}
                </ResultMark>
              </View>
            }
            title={journeyTitle(e)}
            rawTitle={!!e.note && e.op === 'UPDATE'}
            subtitle={[
              previous && i >= previous.entries.length ? 'New' : '',
              stamp(e.time),
              e.copy === 'fail' ? 'Copy differs' : e.copy === 'unknown' ? 'Copy unavailable' : ''
            ]
              .filter(Boolean)
              .join(' · ')}
            color={e.copy === 'fail' ? c.danger : e.copy === 'unknown' ? c.warning : undefined}
          >
            <T kind="small">
              {e.op === 'ISSUE'
                ? 'This entry started the passport.'
                : e.op === 'TRANSFER'
                  ? 'Control of the passport changed hands.'
                  : e.op === 'RETIRE'
                    ? 'The passport was taken out of use.'
                    : 'The publisher added information to the passport.'}
            </T>
            <Value label="Operation" value={e.op} />
            {e.note && e.op !== 'UPDATE' && <Value label="Recorded note" value={e.note} />}
            {e.block != null && <Value label="Block height" value={String(e.block)} />}
            <Value label="Transaction ID" value={e.id} copy />
            <Value label="Passport output" value={String(e.out)} />
            <Value label="Author key" value={e.actor} copy />
            <T kind="small" color={c.dim}>
              Transaction copy · {labels[e.copy]}
            </T>
            <TransactionLink network={r.network} id={e.id} />
          </Fold>
        </View>
      ))}
      {shown < r.entries.length && (
        <Button secondary label="Show more entries" icon={History} onPress={() => show(shown + 10)} />
      )}
    </View>
  )
}
export function Report({
  r,
  previous,
  preserved,
  saved,
  stored,
  pinned,
  pin,
  back,
  recheck,
  remove,
  another
}: {
  r: Result
  previous?: Result
  preserved: boolean
  saved: boolean
  stored: boolean
  pinned: boolean
  pin: () => void
  back: () => void
  recheck: () => void
  remove: () => void
  another: () => void
}) {
  const c = useColors(),
    [comparison, setComparison] = useState<Comparison>('unchecked'),
    { title, severity, advice } = assess(r, comparison),
    { Icon, color, bg } = verdict(severity, c),
    [detail, setDetail] = useState<'evidence' | 'sharing' | null>(null)
  const close = () => setDetail(null)
  const full = detail !== null
  const passed = core.filter(id => statusOf(r, id) === 'pass').length
  const changes = previous ? differences(previous, r) : []
  const state = r.report.observations.latestState
  const serial = identify(r.subject).serial
  const retired = r.entries.at(-1)?.op === 'RETIRE'
  const passedHistory = outcome(r) === 'passed'
  const share = () => shareReport(r, saved)
  const summaryText = shareSummary(r, saved, comparison)
  const summary = async () => {
    try {
      await Share.share({ message: summaryText })
    } catch {
      Alert.alert('Could not share the summary', 'Try again or check your device’s sharing settings.')
    }
  }
  const sharing = (
    <Panel style={{ gap: 10 }}>
      <T kind="heading">Share this check</T>
      <T kind="small" color={c.dim}>
        The summary includes the product name, time and results. Check the preview before sharing.
      </T>
      <Fold icon={Eye} title="Preview text summary" open={detail === 'sharing'}>
        <View style={{ backgroundColor: c.page, borderRadius: 12, padding: 14 }}>
          <T selectable kind="small">
            {summaryText}
          </T>
        </View>
        <CopyButton label="Copy summary" confirmation="Summary copied" value={summaryText} />
      </Fold>
      <Divider />
      <ShareCard r={r} saved={saved} comparison={comparison} />
      <Divider />
      <Fold icon={FileText} title="Share the full report">
        <T kind="small" color={c.dim}>
          This file includes product details, public IDs and the full history. Only share it with someone you trust.
        </T>
        <Button secondary icon={FileText} label="Share JSON report" onPress={share} />
        {r.bundle && JSON.stringify(r.bundle).length < 5_900_000 && (
          <>
            <T kind="small">
              Evidence includes raw public transactions, identifiers and signing keys. Anyone with the file can inspect
              them and repeat local checks.
            </T>
            <Button secondary icon={Database} label="Share evidence file" onPress={() => shareReport(r, saved, true)} />
          </>
        )}
      </Fold>
    </Panel>
  )
  return (
    <View style={grow}>
      <View
        style={grow}
        accessibilityElementsHidden={full}
        importantForAccessibility={full ? 'no-hide-descendants' : 'auto'}
        pointerEvents={full ? 'none' : 'auto'}
      >
        <Page
          key="result"
          footer={<Button secondary icon={ShieldCheck} label="Check another passport" onPress={another} />}
          header={
            <Header
              title="Check result"
              back={back}
              right={<IconButton label="Share report" icon={Share2} onPress={() => setDetail('sharing')} />}
            />
          }
        >
          {saved && (
            <Panel style={{ gap: 6, backgroundColor: c.cream }}>
              <T kind="label" color={c.warning}>
                {t('Saved report')} · {stamp(r.report.checkedAt)}
                {Date.now() - Date.parse(r.report.checkedAt) > 86400000 ? ' · Over a day old' : ''}
              </T>
              <T kind="small">You’re viewing an earlier check. New updates may be missing.</T>
              <Button secondary icon={RefreshCw} label="Check again" onPress={recheck} />
            </Panel>
          )}
          <Panel style={{ backgroundColor: bg, paddingVertical: 15, gap: 12 }}>
            <View style={row}>
              <ResultMark active={!saved && severity === 'passed'}>
                <View
                  accessible={false}
                  style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Svg width={56} height={56} style={StyleSheet.absoluteFill} accessible={false}>
                    {core.map((id, i) => (
                      <Circle
                        key={id}
                        cx={28}
                        cy={28}
                        r={24}
                        stroke={color}
                        fill="none"
                        opacity={statusOf(r, id) === 'pass' ? 1 : 0.22}
                        strokeWidth={4}
                        strokeLinecap="round"
                        strokeDasharray={[22, 140]}
                        rotation={-80 + i * 72}
                        origin="28,28"
                      />
                    ))}
                  </Svg>
                  <Icon size={28} color={color} />
                </View>
              </ResultMark>
              <View style={{ ...grow, gap: 3 }} accessibilityLiveRegion="polite">
                <T kind="heading" color={color}>
                  {title}
                </T>
                <T kind="small">{advice}</T>
              </View>
            </View>
            <Divider />
            <View style={{ ...row, gap: 6, flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <T kind="small">{titles[outcome(r)]}</T>
              {(passed !== core.length || passedHistory) && (
                <T kind="small">{passed + ' of ' + core.length + ' passed'}</T>
              )}
            </View>
            {!passedHistory && <T kind="small">{explanation(r)}</T>}
            {state !== 'observed' && !retired && (
              <T kind="small" color={c.warning}>
                {recency(r)}
              </T>
            )}
          </Panel>
          {previous && !saved && (
            <View style={{ ...row, alignItems: 'flex-start' }}>
              <History size={18} color={c.dim} />
              <T kind="small" style={grow} color={c.dim}>
                {recheckSummary(previous, r)}
              </T>
            </View>
          )}
          {!!changes.length && !saved && (
            <Panel>
              <Fold icon={History} title="What changed?" open>
                {changes.map(({ key, from, to }) => (
                  <View key={key} style={{ gap: 4 }}>
                    <T kind="label">{key}</T>
                    <T kind="small" color={c.dim}>
                      {from}
                    </T>
                    <T kind="small" color={c.brand}>
                      → {to}
                    </T>
                  </View>
                ))}
              </Fold>
            </Panel>
          )}
          {preserved && (
            <T kind="small" color={c.warning}>
              This incomplete check is shown here only. Your earlier report is still in History.
            </T>
          )}
          {!saved && outcome(r) === 'partial' && (
            <Button secondary icon={RefreshCw} label="Check again" onPress={recheck} />
          )}
          {retired && title !== 'Passport retired' && (
            <Panel style={{ backgroundColor: c.cream, gap: 6 }}>
              <T color={c.warning} kind="label">
                Passport retired
              </T>
              <T kind="small">
                The last entry says this passport is no longer in use. Ask the seller for a current one.
              </T>
            </Panel>
          )}
          <Panel style={{ gap: 14 }}>
            <ProductHeading product={r} tag={r.network === 'main' ? 'PRODUCT' : 'TEST PASSPORT'} />
            <T kind="small" color={c.dim}>
              A QR code can be copied. This check can’t prove the item is genuine.
            </T>
            {serial && <LabelCheck key={r.subject} serial={serial} sample={r.sample} onCompare={setComparison} />}
          </Panel>
          <PassportActions r={r} previous={previous} comparison={comparison} saved={saved} />
          <CheckOverview r={r} />
          {!saved && (
            <T kind="caption" color={c.dim}>
              {t('Checked on this device')} · {stamp(r.report.checkedAt)}
            </T>
          )}
          {stored && (
            <Button
              secondary
              icon={pinned ? PinOff : Pin}
              label={pinned ? 'Unpin from history' : 'Pin to history'}
              onPress={pin}
            />
          )}
          <Button secondary label="Full evidence report" icon={FileText} onPress={() => setDetail('evidence')} />
          {r.bundle && (
            <Panel>
              <Offline bundle={r.bundle} />
            </Panel>
          )}
          <Button secondary icon={Share2} label="Share this check" onPress={() => setDetail('sharing')} />
          {stored && (
            <Tap label="Delete saved report" onPress={remove} style={row}>
              <Trash2 color={c.danger} size={17} />
              <T color={c.danger} kind="small">
                Delete saved report
              </T>
            </Tap>
          )}
        </Page>
      </View>
      {full && (
        <Modal
          visible
          presentationStyle="fullScreen"
          onRequestClose={close}
          statusBarTranslucent
          navigationBarTranslucent
        >
          <SafeAreaProvider style={{ backgroundColor: c.page }}>
            <SafeAreaView style={grow} accessibilityViewIsModal>
              {detail === 'sharing' ? (
                <Page
                  header={<Header title="Sharing options" back={close} />}
                  footer={<Button icon={Share2} label="Share text summary" onPress={summary} />}
                >
                  {sharing}
                </Page>
              ) : (
                <Evidence r={r} saved={saved} back={close} share={share} />
              )}
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
    </View>
  )
}

function Evidence({ r, saved, back, share }: { r: Result; saved: boolean; back: () => void; share: () => void }) {
  const c = useColors()
  const [filter, select] = useState<keyof typeof labels | 'all'>('all')
  const checks = r.report.checks
  const visible = filter === 'all' ? checks : checks.filter(k => k.status === filter)
  return (
    <Page
      header={<Header title="Evidence report" back={back} />}
      footer={<Button icon={Share2} label="Share full JSON report" onPress={share} />}
    >
      <View style={{ gap: 4 }}>
        <T raw kind="heading">
          {r.name}
        </T>
        <T kind="small" color={c.dim}>
          {saved ? 'Saved · ' : ''}
          {stamp(r.report.checkedAt)} · {r.network === 'main' ? 'Mainnet' : 'Testnet'}
        </T>
      </View>
      <Panel style={{ paddingVertical: 3 }}>
        <Fold icon={Database} title="Sources and identifiers">
          <Value label="Requested identifier" value={r.requested} copy />
          <Value label="Signed passport ID" value={r.subject} copy />
          <Value label="Public index" value={r.source} copy />
          {r.policySource && r.policySource !== r.source && (
            <Value label="Publisher policy" value={r.policySource} copy />
          )}
          <Value
            label="Publisher policy supplied"
            value={r.policyVersion ? 'Version ' + r.policyVersion : 'Unavailable'}
          />
          <Value
            label={r.headers ? 'Spend status and copies' : 'Headers, spend status and copies'}
            value="WhatsOnChain"
          />
          {Object.entries(r.headers ?? {}).map(([height, source]) => (
            <Value
              key={height}
              label={'Block ' + height}
              value={
                source === 'both' ? 'WhatsOnChain + Chaintracks' : source === 'conflict' ? 'Records disagree' : source
              }
            />
          ))}
          {statusOf(r, 'issuerAuthority') === 'pass' && r.issuer && <Value label="Verified issuer" value={r.issuer} />}
          <Value label="Latest status at check time" value={freshness[r.report.observations.latestState]} />
          {r.report.suppliedTip && (
            <Value
              label="Last inspected output"
              value={r.report.suppliedTip.txid + ':' + r.report.suppliedTip.outputIndex}
              copy
            />
          )}
          <Value label="Protocol" value="@bsv/dpp-protocol 0.3.0-beta.14" />
        </Fold>
      </Panel>
      <View style={{ gap: 6 }}>
        <T kind="heading">{checks.length} evidence findings</T>
        <T kind="small" color={c.dim}>
          “Not checked” means there wasn’t enough information for a result. Tap a status to filter or a check to learn
          more.
        </T>
      </View>
      <View style={{ ...row, flexWrap: 'wrap', gap: 8 }}>
        {(['all', 'fail', 'pass', 'unknown', 'not-applicable'] as const).map(key => {
          const count = key === 'all' ? checks.length : checks.filter(k => k.status === key).length
          if (!count) return null
          const active = filter === key
          const label = key === 'all' ? 'All' : labels[key]
          const Mark = key === 'all' ? ListFilter : icons[key]
          return (
            <FilterChip
              key={key}
              group="findings"
              icon={Mark}
              label={label}
              count={count}
              active={active}
              color={key === 'pass' ? c.success : key === 'fail' ? c.danger : c.ink}
              onPress={() => select(active ? 'all' : key)}
            />
          )
        })}
      </View>
      <Checks r={r} ids={visible.map(k => k.name)} />
      {filter === 'all' && (
        <>
          <T kind="heading">Additional comparison</T>
          <T kind="small" color={c.dim}>
            The transaction copy check is separate from the {checks.length} standard findings.
          </T>
          <Checks r={r} ids={['copies']} />
        </>
      )}
      <T kind="small" color={c.dim}>
        The full file includes product details, public IDs and every check, even when you filter the list.
      </T>
    </Page>
  )
}
