import React, { useEffect, useRef, useState } from 'react'
import { View, ScrollView, TextInput, Keyboard } from 'react-native'
import { ArrowLeft, ArrowRight, Globe, ShieldCheck, FileText, History, X } from 'lucide-react-native'
import { Button, Divider, Fold, IconButton, T, Tap, Value, row, stamp, useColors } from './ui'
import { Sheet } from './Sheet'
import { versions, type Version } from './evidence'
import { checkFields, claims, signerLevel, snapshot } from './claims'
import { checkRelated, relatedWords, type RelatedReport } from './related'
import { currentEvidence, organisation, organisationGaps } from './organisation'
import { journeyTitle } from './findings'
import type { Result } from './verify'
import { CheckIllustration } from './CheckIllustration'

export function Timeline({ r, rows }: { r: Result; rows: Version[] }) {
  const [index, select] = useState(rows.length - 1)
  const scroll = useRef<ScrollView>(null)
  const [width, measure] = useState(0)
  const c = useColors()
  const data = React.useMemo(() => snapshot(rows, index), [rows, index])
  if (!data || rows.length < 2) return null
  const entry = r.entries[index]!
  const jump = (i: number) => {
    select(i)
    scroll.current?.scrollTo({ x: i * 68, animated: false })
  }
  const first = data.fields.filter(f =>
    ['name', 'productName', 'modelName', 'manufacturerName', 'manufacturer', 'brandName'].includes(f.field)
  )
  return (
    <View style={{ gap: 10, marginBottom: 12 }}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <IconButton icon={ArrowLeft} disabled={!index} label="Previous version" onPress={() => jump(index - 1)} />
        <View accessibilityLiveRegion="polite">
          <T kind="label">
            Version {index + 1} of {rows.length}
          </T>
        </View>
        <IconButton
          icon={ArrowRight}
          disabled={index === rows.length - 1}
          label="Next version"
          onPress={() => jump(index + 1)}
        />
      </View>
      <ScrollView
        horizontal
        ref={scroll}
        showsHorizontalScrollIndicator={false}
        onLayout={e => measure(e.nativeEvent.layout.width)}
        contentContainerStyle={{ paddingHorizontal: Math.max(0, (width - 68) / 2) }}
        snapToInterval={68}
        decelerationRate="fast"
        onContentSizeChange={() => scroll.current?.scrollTo({ x: index * 68, animated: false })}
        onMomentumScrollEnd={e =>
          select(Math.max(0, Math.min(rows.length - 1, Math.round(e.nativeEvent.contentOffset.x / 68))))
        }
        onScrollEndDrag={e =>
          select(Math.max(0, Math.min(rows.length - 1, Math.round(e.nativeEvent.contentOffset.x / 68))))
        }
      >
        {rows.map((item, i) => (
          <Tap
            key={item.entry}
            selected={i === index}
            label={'Show version ' + (i + 1)}
            onPress={() => jump(i)}
            style={{ width: 68, alignItems: 'center' }}
          >
            <View style={{ height: 2, backgroundColor: c.line, position: 'absolute', left: 0, right: 0 }} />
            <View
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: i === index ? c.brand : c.ice,
                borderRadius: 18
              }}
            >
              <T kind="label" color={i === index ? c.card : c.brand}>
                {i + 1}
              </T>
            </View>
          </Tap>
        ))}
      </ScrollView>
      <View key={index} style={{ padding: 14, backgroundColor: c.ice, gap: 8, borderRadius: 18 }}>
        <T kind="tag" color={c.dim}>
          {index === rows.length - 1 ? 'LAST IN THIS REPORT' : 'EARLIER VERSION'}
        </T>
        <T raw kind="label">
          {journeyTitle(entry)}
        </T>
        <T kind="small">{stamp(entry.time)}</T>
        {index === 0 ? (
          first.slice(0, 2).map(f => <Value key={f.field} label={f.label} value={f.value} />)
        ) : !data.changes.length ? (
          <T kind="small">No public details changed.</T>
        ) : (
          <>
            {data.changes.slice(0, 2).map(f => (
              <View key={f.field} style={{ gap: 2 }}>
                <T kind="small">{f.label}</T>
                <T raw kind="small" color={c.dim}>
                  Before · {f.from}
                </T>
                <T raw kind="label">
                  Now · {f.to}
                </T>
              </View>
            ))}
            {data.changes.length > 2 && (
              <Fold icon={FileText} title={'More changes · ' + (data.changes.length - 2)}>
                {data.changes.slice(2).map(f => (
                  <Value key={f.field} label={f.label} value={f.from + ' → ' + f.to} />
                ))}
              </Fold>
            )}
          </>
        )}
        <Fold icon={History} title={'All details · Version ' + (index + 1)}>
          {data.fields.map(f => (
            <Value key={f.field} label={f.label} value={f.value} />
          ))}
        </Fold>
      </View>
      <T kind="label">Check an entry</T>
    </View>
  )
}

export function ClaimSheet({
  r,
  close,
  saved,
  match,
  report,
  update
}: {
  r: Result
  close: () => void
  saved: boolean
  match: boolean
  report?: RelatedReport
  update: (value?: RelatedReport) => void
}) {
  const c = useColors()
  const rows = React.useMemo(() => versions(r), [r])
  const all = React.useMemo(() => claims(r, rows), [rows, r])
  const [query, search] = useState(''),
    [limit, more] = useState(6)
  const fields = checkFields(rows.at(-1), r.subject, organisation.profiles ?? {})
  const gaps = organisationGaps(r, match, report)
  const service = organisation.evidence
  const checked = currentEvidence(r, report)
  const controller = useRef<AbortController | null>(null)
  const [showEvidence, expand] = useState(!!gaps.length)
  const [busy, work] = useState(false),
    [error, fail] = useState(false)
  useEffect(() => () => controller.current?.abort(), [])
  const run = async () => {
    if (!service || controller.current) return
    const request = (controller.current = new AbortController())
    update(undefined)
    fail(false)
    work(true)
    try {
      const result = await checkRelated(r, service, request.signal)
      if (!request.signal.aborted) update(result)
    } catch {
      if (!request.signal.aborted) fail(true)
    } finally {
      if (controller.current === request) {
        controller.current = null
        work(false)
      }
    }
  }
  const filtered = all.filter(f => f.label.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Sheet
      expanded
      title="Product claims"
      close={close}
      footer={
        busy ? (
          <Button icon={X} secondary label="Cancel check" onPress={() => controller.current?.abort()} />
        ) : undefined
      }
    >
      {busy ? (
        <>
          <CheckIllustration scene="lookup" />
          <T kind="label">Checking related credentials…</T>
        </>
      ) : (
        <>
          <View style={{ gap: 5, padding: 14, backgroundColor: c.ice, borderRadius: 16 }}>
            <T kind="label">{signerLevel(r, checked)}</T>
            {r.issuer && signerLevel(r) === 'Approved issuer' && <T raw>{r.issuer}</T>}
            <T kind="small">A signature links a record to a key. It can’t prove a claim is true.</T>
          </View>
          {!!gaps.length && (
            <View style={{ gap: 6 }}>
              <T kind="label" color={c.warning}>
                Still needed
              </T>
              {gaps.map((gap, i) => (
                <T raw kind="small" key={i}>
                  {gap}
                </T>
              ))}
            </View>
          )}
          {!!fields.length && (
            <Fold icon={FileText} title="Product rules" subtitle={organisation.name ?? 'Your organisation'}>
              {fields.map((f, i) => (
                <Value key={i} label={f.label} value={f.message} />
              ))}
            </Fold>
          )}
          {service && (
            <Fold
              icon={Globe}
              title="Related evidence"
              open={showEvidence}
              onToggle={expand}
              subtitle={checked ? checked.checks.length + ' found' : 'Check other records'}
            >
              {saved || r.offline ? (
                <T>Run a new online check first.</T>
              ) : (
                <>
                  <T raw kind="small">
                    We send the passport ID to {new URL(service.resolver).host} and public credentials to{' '}
                    {new URL(service.verifier).host}.
                  </T>
                  {error && <T color={c.warning}>Couldn’t load the records. Try again later.</T>}
                  {report && !checked && <T>Check again for a current result.</T>}
                  {checked && (
                    <>
                      <T kind="small">Checked {stamp(new Date(checked.checkedAt).toISOString())}</T>
                      {!checked.checks.length && <T>No supported links found.</T>}
                      {checked.checks.map((check, i) => (
                        <View key={i} style={{ gap: 6 }}>
                          <Divider />
                          <T kind="label">{relatedWords[check.state]}</T>
                          {check.issuer && <Value label="Issuer ID" value={check.issuer} />}
                          {check.domain && <Value label="Signing domain" value={check.domain} />}
                          {check.gs1 && <T kind="small">GS1 licence checked for this product code.</T>}
                          {check.status === 'active' && <T kind="small">Status check passed.</T>}
                          {check.id && <Value label="Credential ID" value={check.id} copy />}
                        </View>
                      ))}
                    </>
                  )}
                  <Button icon={Globe} secondary label="Check related evidence" onPress={run} />
                </>
              )}
            </Fold>
          )}
          <Divider />
          <T kind="label">What does the passport say?</T>
          <TextInput
            value={query}
            onChangeText={v => {
              search(v)
              more(6)
            }}
            accessibilityLabel="Find a claim"
            placeholder="Find a claim"
            autoCorrect={false}
            placeholderTextColor={c.dim}
            underlineColorAndroid="transparent"
            style={{
              minHeight: 50,
              paddingHorizontal: 14,
              borderRadius: 14,
              borderColor: c.line,
              borderWidth: 1,
              color: c.ink,
              fontSize: 16
            }}
          />
          {!filtered.length && (
            <T>{all.length ? 'No matching claims. Try another word.' : 'No public details available.'}</T>
          )}
          <View>
            {filtered.slice(0, limit).map(f => {
              const matches = checked?.checks.filter(item => item.fields.includes(f.field)) ?? []
              return (
                <Fold
                  key={f.field}
                  icon={f.signed ? ShieldCheck : FileText}
                  title={f.label}
                  onToggle={open => {
                    if (open) Keyboard.dismiss()
                  }}
                  rawTitle
                  subtitle={'Version ' + f.since + (matches.length ? ' · Also in a credential' : '')}
                >
                  <T raw>{f.value}</T>
                  <T kind="small">
                    {f.signed ? 'Signed entry' : 'Signature not confirmed'} · {stamp(f.time)}
                  </T>
                  {matches.map((m, i) => (
                    <Value key={i} label="Same value in credential" value={m.id!} />
                  ))}
                  <Fold icon={FileText} title="Technical details">
                    <Value label={f.signed ? 'Signed with this key' : 'Recorded key'} value={f.actor} copy />
                    <Value label="Record ID" value={f.source} copy />
                  </Fold>
                </Fold>
              )
            })}
          </View>
          {limit < filtered.length && (
            <Button secondary icon={ArrowRight} label="Show more claims" onPress={() => more(limit + 10)} />
          )}
        </>
      )}
    </Sheet>
  )
}
