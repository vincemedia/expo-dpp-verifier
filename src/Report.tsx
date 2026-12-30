import { ProductScope, RecordTools, Scope, TamperDemo } from './RecordTools'
import { versions } from './evidence'
import { ClaimSheet, Timeline } from './ClaimViews'
import { organisation, organisationGaps, currentEvidence } from './organisation'
import type { RelatedReport } from './related'
import { shareJson } from './shareJson'
import React, { useState } from 'react'
import { AccessibilityInfo, Animated, View, Alert, Share, Modal, TextInput, Keyboard, Linking } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { Sheet, ActionRow } from './Sheet'
import { File, Paths } from 'expo-file-system'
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
  Ellipsis,
  Check,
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
import type { Comparison } from './assessment'
import { guidance, defaultPurpose, policies, purposes, type Purpose } from './policies'
import { productActions } from './actions'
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
    color = state === 'fail' ? c.danger : c.dim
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
    <View>
      <Scope r={r} />
      {issues.map(check => (
        <CheckRow key={check.name} id={check.name} r={r} />
      ))}
      <View style={{ gap: 4 }}>
        <T kind="small" color={c.dim}>
          {freshness[r.report.observations.latestState]}
        </T>
        {core.map(id => (
          <CheckRow key={id} id={id} r={r} name={simpleNames[id]} />
        ))}
      </View>
      <Divider />
      <Fold icon={Info} title="What can’t this prove?">
        <CheckRow id="issuerAuthority" r={r} />
        {!!r.reusedCopies && (
          <T kind="small" color={c.dim}>
            Reused historical copies · {r.reusedCopies}. The latest record was requested again.
          </T>
        )}
        {r.trustSources?.map(source => (
          <Value
            key={source.id}
            label={source.id}
            value={[
              source.status,
              source.version && 'v' + source.version,
              source.expiresAt && 'Expires ' + source.expiresAt
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
        <CheckRow id="schema" r={r} />
        <T kind="small">Anyone can copy a QR code. Even a matching serial number can appear on a fake item.</T>
        <T kind="small" color={c.dim}>
          Passcheck can’t prove ownership, that product details are true or that the product meets legal standards.
        </T>
      </Fold>
    </View>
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
async function shareReport(
  r: Result,
  saved: boolean,
  portable = false,
  purpose?: Purpose,
  comparison?: Comparison,
  related?: RelatedReport
) {
  try {
    const contents = JSON.stringify(
      portable ? r.bundle : exportReport(r, saved, purpose, comparison, related),
      null,
      portable ? undefined : 2
    )
    await shareJson(contents)
  } catch {
    Alert.alert('Could not share the report', 'Try again or check your device’s sharing settings.')
  }
}
function verdict(state: ReturnType<typeof outcome>, c: ReturnType<typeof useColors>) {
  return {
    Icon: state === 'passed' ? CircleCheck : state === 'failed' ? CircleX : OctagonAlert,
    color: state === 'passed' ? c.success : state === 'failed' ? c.danger : c.warning,
    bg: state === 'passed' ? c.mint : state === 'failed' ? c.rose : c.cream
  }
}
export function PastRow({ r, open, remove }: { r: Result; open: () => void; remove?: () => void }) {
  const c = useColors(),
    { title, severity } = guidance(r, defaultPurpose(), 'unchecked', true),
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
            {id.serial ?? id.lot ?? id.gtin ?? r.subject}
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
        {!remove && severity === 'failed' && <Icon size={20} color={color} />}
        {!remove && <ChevronRight color={c.dim} size={18} />}
      </Tap>
      {remove && (
        <Tap label={'Delete ' + r.name} onPress={remove} style={{ width: 44, alignItems: 'center' }}>
          <Trash2 color={c.dim} size={19} />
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
  group
}: {
  icon: LucideIcon
  label: string
  count: number
  active: boolean
  onPress: () => void
  group: 'reports' | 'findings'
}) {
  const c = useColors()
  const ink = active ? c.brand : c.dim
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
        backgroundColor: active ? c.ice : c.card,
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
            {(counts.all > 0 || filter !== 'all') && (
              <View style={{ ...row, flexWrap: 'wrap', gap: 8 }}>
                {(['all', 'failed', 'review', 'partial', 'passed'] as const).map(key => {
                  if (!counts[key] && key !== filter && key !== 'all') return null
                  const Icon = key === 'all' ? ListFilter : verdict(key, c).Icon
                  return (
                    <FilterChip
                      key={key}
                      group="reports"
                      active={filter === key}
                      label={historyLabels[key]}
                      count={counts[key]}
                      icon={Icon}
                      onPress={() => setFilter(filter === key ? 'all' : key)}
                    />
                  )
                })}
              </View>
            )}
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
              <Trash2 color={c.dim} size={19} />
              <T color={c.dim}>Clear history</T>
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
  batch,
  serial,
  sample,
  close,
  confirmed,
  onConfirm
}: {
  batch: boolean
  serial: string
  sample: boolean
  close: () => void
  confirmed?: string
  onConfirm: (value: string) => void
}) {
  const c = useColors()
  const [entered, setEntered] = useState(confirmed ?? '')
  const [focused, focus] = useState(false)
  const compared = confirmed !== undefined && entered === confirmed
  const difference = compared ? labelDifference(serial, entered) : undefined
  const matches = !difference
  const color = matches ? c.success : c.danger
  const Status = matches ? CircleCheck : CircleX
  const compare = (value: string) => {
    Keyboard.dismiss()
    if (!value.trim()) return
    setEntered(value)
    onConfirm(value)
  }
  return (
    <Sheet
      title={batch ? 'Compare batch numbers' : 'Compare serial numbers'}
      close={close}
      footer={
        compared ? (
          <Button label="Done" icon={Check} onPress={close} />
        ) : (
          <Button
            label="Check for a match"
            icon={Barcode}
            disabled={!entered.trim()}
            onPress={() => compare(entered)}
          />
        )
      }
    >
      <View style={{ gap: 2 }}>
        <T kind="caption" color={c.dim}>
          From the passport
        </T>
        <T kind="mono" selectable>
          {serial}
        </T>
      </View>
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
                  compare(index === 0 ? serial : serial.slice(0, -1) + (serial.endsWith('0') ? '1' : '0'))
                }}
                style={{ backgroundColor: c.page, paddingHorizontal: 12, alignItems: 'center', flexGrow: 1 }}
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
          {batch ? (
            'Look for “Lot” or “Batch” on the label. Enter it exactly as printed.'
          ) : (
            <>
              Find “Serial” or “S/N” on the item. Type it exactly, including capital letters, spaces and any zeros at
              the start. It stays on this phone.
            </>
          )}
        </T>
      )}
      {!batch && <SerialReader fill={setEntered} />}
      <TextInput
        testID="label-serial"
        accessibilityLabel={t(batch ? 'Batch on the product' : 'Serial on the product')}
        placeholder={t(batch ? 'Batch on the product' : 'Serial on the product')}
        placeholderTextColor={c.dim}
        autoComplete="off"
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        value={entered}
        onChangeText={setEntered}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        returnKeyType="done"
        onSubmitEditing={() => compare(entered)}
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
          <View style={{ ...grow, gap: 3 }}>
            <T kind="label" color={color}>
              {batch
                ? matches
                  ? 'Batch numbers match'
                  : 'Batch numbers differ'
                : matches
                  ? 'Serial numbers match'
                  : 'Serial numbers differ'}
            </T>
            <T kind="small">
              {matches
                ? 'The numbers match. A copied label could also match.'
                : difference +
                  (sample
                    ? ' Try again with the sample number.'
                    : ' Check for typos. If it still differs, ask the seller before trusting this passport.')}
            </T>
          </View>
        </View>
      ) : null}
    </Sheet>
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
  saved,
  purpose,
  setPurpose,
  related,
  setRelated,
  showEvidence
}: {
  r: Result
  previous?: Result
  comparison: Comparison
  saved: boolean
  purpose: Purpose
  related?: RelatedReport
  setRelated: (result?: RelatedReport) => void
  setPurpose: (purpose: Purpose) => void
  showEvidence: () => void
}) {
  const c = useColors()
  const id = identify(r.subject)
  const notes = productNotes(r, language(), comparison, saved)
  const warranty = notes?.warranty
  const links = saved ? [] : productActions(r, comparison)
  const [active, setActive] = useState<
    'purpose' | 'links' | 'warranty' | 'service' | 'journey' | 'product' | 'productHelp' | 'claims' | null
  >(null)
  const close = () => setActive(null)
  const count = r.entries.length
  const gaps = organisationGaps(r, comparison === 'match', related)
  return (
    <>
      <Panel style={{ gap: 0, paddingVertical: 4 }}>
        {warranty && (
          <>
            <ActionRow
              icon={CalendarDays}
              title={warranty.label}
              value={warranty.value}
              onPress={() => setActive('warranty')}
            />
            <Divider />
          </>
        )}
        <ActionRow
          icon={History}
          title="Product journey"
          value={t(count + (count === 1 ? ' entry' : ' entries'))}
          onPress={() => setActive('journey')}
        />
        <Divider />
        <ActionRow icon={PackageOpen} title="Product details" onPress={() => setActive('product')} />
        {(r.bundle || organisation.policy) && (
          <>
            <Divider />
            <ActionRow
              icon={ShieldCheck}
              title="Product claims"
              value={gaps.length ? gaps.length + ' to review' : undefined}
              onPress={() => setActive('claims')}
            />
          </>
        )}
        {notes && (
          <>
            <Divider />
            <ActionRow icon={Wrench} title="Repair & resale" onPress={() => setActive('service')} />
          </>
        )}
        <Divider />
        {links.length > 0 && (
          <>
            <ActionRow icon={ExternalLink} title="Product support" onPress={() => setActive('links')} />
            <Divider />
          </>
        )}
        <ActionRow
          icon={ListFilter}
          title="Checking for"
          value={policies[purpose].label}
          onPress={() => setActive('purpose')}
        />
        <Divider />
        <ActionRow icon={FileText} title="Full evidence report" onPress={showEvidence} />
      </Panel>
      {active === 'claims' && (
        <ClaimSheet
          r={r}
          close={close}
          saved={saved}
          match={comparison === 'match'}
          report={related}
          update={setRelated}
        />
      )}
      {active === 'purpose' && (
        <Sheet title="What are you checking?" close={close}>
          <T kind="small" color={c.dim}>
            Choose the guidance you need. The evidence stays the same.
          </T>
          <View>
            {purposes.map(choice => (
              <React.Fragment key={choice}>
                <ActionRow
                  icon={
                    choice === purpose
                      ? CircleCheck
                      : choice === 'repair'
                        ? Wrench
                        : choice === 'receiving'
                          ? Box
                          : choice === 'compliance'
                            ? FileText
                            : choice === 'recycling'
                              ? RefreshCw
                              : Handshake
                  }
                  title={policies[choice].label}
                  value={choice === purpose ? 'Selected' : undefined}
                  onPress={() => {
                    setPurpose(choice)
                    close()
                  }}
                />
                <Divider />
              </React.Fragment>
            ))}
          </View>
        </Sheet>
      )}
      {active === 'links' && (
        <Sheet title="Product support" close={close}>
          <T kind="small">
            These services open a website chosen by this verifier. Check coverage and recall status there.
          </T>
          {links.map((link, index) => (
            <ActionRow
              key={index}
              icon={ExternalLink}
              title={link.label}
              value={link.host}
              onPress={() =>
                Linking.openURL(link.url).catch(() => Alert.alert('Could not open the website', link.host))
              }
            />
          ))}
        </Sheet>
      )}
      {active === 'warranty' && warranty && (
        <Sheet
          title={warranty.label}
          close={close}
          footer={
            <CopyButton label="Copy question for seller" confirmation="Question copied" value={warranty.question} />
          }
        >
          <T kind="heading" raw>
            {warranty.value}
          </T>
          <T kind="small" color={c.dim}>
            Ask the seller to confirm coverage before you buy or book a repair.
          </T>
          <MessagePreview message={warranty.question} />
        </Sheet>
      )}
      {active === 'journey' && (
        <Sheet expanded title="Product journey" close={close}>
          <Journey r={r} previous={previous} />
        </Sheet>
      )}
      {(active === 'product' || active === 'productHelp') && (
        <Sheet
          title={active === 'product' ? 'Product details' : 'About these details'}
          close={close}
          back={active === 'productHelp' ? () => setActive('product') : undefined}
          info={
            active === 'product'
              ? { label: 'Where do these details come from?', open: () => setActive('productHelp') }
              : undefined
          }
        >
          {active === 'productHelp' ? (
            <>
              <Scope r={r} />
              <T>These details come from the passport. Passcheck can’t inspect the item itself.</T>
              <T>The product code identifies the model. The serial number identifies one item.</T>
              <Value label="Passport ID" value={r.subject} copy />
              {r.requested !== r.subject && <Value label="Link you checked" value={r.requested} copy />}
            </>
          ) : (
            <>
              <ProductHeading product={r} tag={r.network === 'main' ? 'PRODUCT' : 'TEST PASSPORT'} />
              {id.validDigit === false && (
                <T color={c.warning}>The product code looks wrong. Check it against the label.</T>
              )}
              {outcome(r) === 'failed' && <T color={c.danger}>A check failed. Don’t rely on these details.</T>}
              <Divider />
              {r.facts.slice(0, 3).map(([key, v]) => (
                <Value label={key} value={v} key={key} />
              ))}
              <View>
                <ProductScope r={r} />
                <Fold icon={Barcode} title="Product codes">
                  {id.gtin && <Value label="Product code (GTIN)" value={id.gtin} copy />}
                  {id.lot && <Value label="Batch" value={id.lot} copy />}
                  {id.serial && <Value label="Serial number" value={id.serial} copy />}
                  <Value label="Passport ID" value={r.subject} copy />
                </Fold>
                {r.facts.length > 3 && (
                  <Fold title="More details" icon={PackageOpen}>
                    {r.facts.slice(3).map(([key, v]) => (
                      <Value key={key} label={key} value={v} />
                    ))}
                  </Fold>
                )}
              </View>
            </>
          )}
        </Sheet>
      )}
      {active === 'service' && notes && (
        <Sheet title="Repair & resale" close={close}>
          <View>
            <Fold icon={Wrench} title="Ask about a repair">
              <T kind="small" color={c.dim}>
                Check the details before sharing them with a repair shop. Add a description of the problem.
              </T>
              <MessagePreview message={notes.repair} />
            </Fold>
            <Divider />
            <Fold icon={Handshake} title="Buying or selling used">
              <T kind="small" color={c.dim}>
                Compare the label in person and check the product journey for repairs. The passport can’t prove
                ownership.
              </T>
              <MessagePreview message={notes.resale} />
            </Fold>
          </View>
        </Sheet>
      )}
    </>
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
  const rows = React.useMemo(() => versions(r), [r])
  const [shown, show] = useState(5)
  const c = useColors()
  return (
    <View>
      <Timeline r={r} rows={rows} />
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
            <View style={{ position: 'absolute', left: 15, top: 35, height: 24, width: 2, backgroundColor: c.ice }} />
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
            <RecordTools r={r} rows={rows} index={i} />
            <Fold icon={Database} title="Record and author">
              <Value label="Time the author gave" value={stamp(e.time)} />
              <Value
                label="Time on the blockchain"
                value={e.blockTime ? stamp(e.blockTime) : 'Couldn’t confirm the time'}
              />
              <Value label="Checked on this device" value={stamp(r.report.checkedAt)} />
              <T kind="small" color={c.dim}>
                The block time is approximate. It doesn’t tell us when the event happened.
              </T>
              <Fold icon={Database} title="Technical details">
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
            </Fold>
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
    [confirmed, setConfirmed] = useState<string>()
  const identity = identify(r.subject)
  const batch = !identity.serial && !!identity.lot
  const serial = identity.serial ?? identity.lot
  const comparison: Comparison = confirmed === undefined ? 'unchecked' : confirmed === serial ? 'match' : 'mismatch'
  const [purpose, setPurpose] = useState<Purpose>(defaultPurpose)
  const [external, setRelated] = useState<RelatedReport>()
  const related = saved ? undefined : currentEvidence(r, external)
  React.useEffect(() => {
    setRelated(undefined)
  }, [r])
  React.useEffect(() => {
    if (!related) return
    const end = Math.min(
      related.checkedAt + Math.min(5, organisation.policy?.maxMinutes ?? 5) * 60000,
      ...related.checks.map(v => v.expires ?? Infinity)
    )
    const timer = setTimeout(() => setRelated(undefined), Math.max(1, end - Date.now()))
    return () => clearTimeout(timer)
  }, [related])
  const { title, severity, advice } = guidance(r, purpose, comparison, saved, related),
    { Icon, color, bg } = verdict(severity, c),
    [detail, setDetail] = useState<'evidence' | 'sharing' | 'label' | 'options' | 'checks' | 'file' | 'help' | null>(
      null
    )
  const close = () => setDetail(null)
  const full = detail !== null
  const passed = core.filter(id => statusOf(r, id) === 'pass').length
  const changes = previous ? differences(previous, r) : []
  const state = r.report.observations.latestState
  const retired = r.entries.at(-1)?.op === 'RETIRE'
  const passedHistory = outcome(r) === 'passed'
  const showScore = !r.pending && (passed !== core.length || passedHistory)
  const share = () => shareReport(r, saved, false, purpose, comparison, related)
  const summaryText = shareSummary(r, saved, comparison, purpose, related)
  const summary = async () => {
    try {
      await Share.share({ message: summaryText })
    } catch {
      Alert.alert('Could not share the summary', 'Try again or check your device’s sharing settings.')
    }
  }
  const sharing = (
    <View>
      <Fold icon={Eye} title="Preview text summary">
        <View style={{ backgroundColor: c.page, borderRadius: 12, padding: 14 }}>
          <T selectable kind="small">
            {summaryText}
          </T>
        </View>
        <CopyButton label="Copy summary" confirmation="Summary copied" value={summaryText} />
      </Fold>
      <Divider />
      <ShareCard purpose={purpose} r={r} saved={saved} comparison={comparison} />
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
    </View>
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
          footer={<Button secondary icon={ScanLine} label="Check another passport" onPress={another} />}
          header={
            <Header
              title="Check result"
              back={back}
              right={
                <>
                  <IconButton label="Share report" icon={Share2} onPress={() => setDetail('sharing')} />
                  {(stored || r.bundle) && (
                    <IconButton label="Report options" icon={Ellipsis} onPress={() => setDetail('options')} />
                  )}
                </>
              }
            />
          }
        >
          {saved && (
            <View style={{ ...row, gap: 8, flexWrap: 'wrap' }}>
              <View style={{ flexGrow: 1, flexShrink: 1, gap: 1 }}>
                <T kind="small" color={c.dim}>
                  {t('Saved report')} · {stamp(r.report.checkedAt)}
                </T>
                <T kind="caption" color={c.dim}>
                  {Date.now() - Date.parse(r.report.checkedAt) > 86400000
                    ? 'Over a day old · Updates may be missing'
                    : 'New updates may be missing.'}
                </T>
              </View>
              <Tap label="Check again" onPress={recheck} style={{ ...row, gap: 6 }}>
                <RefreshCw size={16} color={c.brand} />
                <T kind="small" color={c.brand} style={{ fontFamily: 'Strong' }}>
                  Check again
                </T>
              </Tap>
            </View>
          )}
          <Panel style={{ gap: 15, paddingBottom: 4, paddingTop: 19 }}>
            <ProductHeading product={r} tag={r.network === 'main' ? 'PRODUCT' : 'TEST PASSPORT'} />
            <Divider />
            <View style={row}>
              <ResultMark active={!saved && severity === 'passed'}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: bg,
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Icon color={color} size={23} />
                </View>
              </ResultMark>
              <View style={{ ...grow, gap: 3 }} accessibilityLiveRegion="polite">
                {purpose !== 'purchase' && (
                  <T kind="tag" color={c.dim}>
                    {policies[purpose].label}
                  </T>
                )}
                <T kind="heading" color={severity === 'failed' ? c.danger : c.ink}>
                  {title}
                </T>
                <T kind="small" color={c.dim}>
                  {advice}
                </T>
              </View>
              <IconButton icon={Info} label="Explain this result" onPress={() => setDetail('help')} />
            </View>
            {statusOf(r, 'issuerAuthority') === 'pass' && r.issuer && (
              <T raw kind="small">
                {t('Verified issuer')} · {r.issuer}
              </T>
            )}
            {state !== 'observed' && !retired && (
              <T kind="small" color={c.warning}>
                {recency(r)}
              </T>
            )}
            {identity.gtin && !identity.serial && (
              <T kind="small">
                {batch
                  ? 'This history covers the whole batch.'
                  : 'This history covers the whole model. Check the product code on the label.'}
              </T>
            )}
            {r.pending && !saved && <Button icon={RefreshCw} label="Check again" onPress={recheck} />}
            {serial && (
              <Button
                icon={comparison === 'unchecked' ? Barcode : comparison === 'match' ? CircleCheck : CircleX}
                secondary={comparison !== 'unchecked' || !!r.pending || severity === 'failed'}
                label={
                  comparison === 'unchecked'
                    ? batch
                      ? 'Compare batch numbers'
                      : 'Compare serial numbers'
                    : comparison === 'match'
                      ? batch
                        ? 'Batch numbers match'
                        : 'Serial numbers match'
                      : batch
                        ? 'Batch numbers differ'
                        : 'Serial numbers differ'
                }
                onPress={() => setDetail('label')}
              />
            )}
            {!r.pending && (
              <T kind="small" color={c.dim}>
                A copied QR code can still match.
              </T>
            )}
            <Divider />
            <ActionRow
              icon={ShieldCheck}
              title={r.pending || title === titles[outcome(r)] ? 'What did we check?' : titles[outcome(r)]}
              value={showScore ? passed + ' / ' + core.length : undefined}
              spokenValue={showScore ? t(passed + ' of ' + core.length + ' passed') : undefined}
              onPress={() => setDetail('checks')}
            />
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
          {!!r.bundle && !!r.pending?.lastPublishedVersion && r.pending.lastPublishedVersion <= r.entries.length && (
            <Panel>
              <Fold icon={Database} title={'Earlier version · ' + r.pending.lastPublishedVersion}>
                <T kind="small">This older copy may be missing updates.</T>
                <RecordTools r={r} rows={versions(r)} index={r.pending.lastPublishedVersion - 1} />
              </Fold>
            </Panel>
          )}
          {!saved && !r.pending && outcome(r) === 'partial' && (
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
          <PassportActions
            related={related}
            setRelated={setRelated}
            purpose={purpose}
            setPurpose={setPurpose}
            r={r}
            previous={previous}
            comparison={comparison}
            saved={saved}
            showEvidence={() => setDetail('evidence')}
          />
          {!saved && (
            <T kind="caption" color={c.dim} style={{ textAlign: 'center' }}>
              {t('Checked on this device')} · {stamp(r.report.checkedAt)}
            </T>
          )}
        </Page>
      </View>
      {detail === 'label' && serial && (
        <LabelCheck
          batch={batch}
          serial={serial}
          sample={r.sample}
          close={close}
          confirmed={confirmed}
          onConfirm={setConfirmed}
        />
      )}
      {detail === 'help' && (
        <Sheet title="About this result" close={close}>
          <T kind="label">{title}</T>
          <T>{explanation(r)}</T>
          <T kind="label">Who made the passport?</T>
          <T>
            We check who signed the first record against a list of trusted issuers. If we can’t confirm the signer, ask
            the maker directly.
          </T>
          <T kind="label">Is the item genuine?</T>
          <T>A copied label can lead to a real passport. Check the serial number on the item and ask for a receipt.</T>
        </Sheet>
      )}
      {detail === 'checks' && (
        <Sheet title="What did we check?" close={close}>
          <CheckOverview r={r} />
          {r.sample && <TamperDemo />}
        </Sheet>
      )}
      {detail === 'sharing' && (
        <Sheet
          title="Sharing options"
          close={close}
          footer={<Button icon={Share2} label="Share text summary" onPress={summary} />}
        >
          <T kind="small" color={c.dim}>
            The summary includes the product name, time and results. Check the preview before sharing.
          </T>
          {sharing}
        </Sheet>
      )}
      {detail === 'file' && r.bundle && <Offline bundle={r.bundle} close={close} />}
      {detail === 'options' && (
        <Sheet title="Report options" close={close}>
          <View>
            {stored && (
              <>
                <ActionRow
                  icon={pinned ? PinOff : Pin}
                  title={pinned ? 'Unpin from history' : 'Pin to history'}
                  onPress={pin}
                />
                <Divider />
              </>
            )}
            {r.bundle && (
              <ActionRow icon={FileText} title="Check saved evidence offline" onPress={() => setDetail('file')} />
            )}
            {stored && (
              <>
                <Divider />
                <ActionRow destructive icon={Trash2} title="Delete saved report" onPress={remove} />
              </>
            )}
          </View>
        </Sheet>
      )}
      {detail === 'evidence' && (
        <Modal
          visible
          presentationStyle="fullScreen"
          onRequestClose={close}
          statusBarTranslucent
          navigationBarTranslucent
        >
          <SafeAreaProvider style={{ backgroundColor: c.page }}>
            <SafeAreaView style={grow} accessibilityViewIsModal>
              <Evidence r={r} saved={saved} back={close} share={share} />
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
        {filter === 'unknown' && (
          <T kind="small" color={c.dim}>
            “Not checked” means there wasn’t enough information for a result.
          </T>
        )}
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
