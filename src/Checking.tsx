import React, { useEffect, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { Clock3, ScanLine, X, Info, History, QrCode } from 'lucide-react-native'
import { t } from './locale'
import { useMotion } from './EmptyArt'
import { parseInput, SIGNED_SAMPLE, type Network } from './identity'
import { type Preview, type Result } from './verify'
import { Button, IconButton, Header, Page, Panel, T, useColors, grow, row, stamp, Divider } from './ui'
import { ProductHeading, ProductFields } from './ProductArt'

const steps = ['Finding the passport', 'Checking the history', 'Looking for newer updates', 'Comparing public records']

function ReaderMark() {
  const { beat } = useMotion()
  const c = useColors()
  return (
    <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ rotate: beat.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1080deg'] }) }] }
        ]}
      >
        <Svg width={56} height={56} accessible={false}>
          <Circle cx={28} cy={28} r={24} stroke={c.brand} opacity={0.15} strokeWidth={4} fill="none" />
          <Circle
            cx={28}
            cy={28}
            r={24}
            stroke={c.brand}
            strokeLinecap="round"
            strokeWidth={4}
            strokeDasharray={[46, 110]}
            fill="none"
          />
        </Svg>
      </Animated.View>
      <ScanLine size={25} color={c.brand} />
    </View>
  )
}

function Details({ text, network, preview, cached }: Pick<Props, 'text' | 'network' | 'preview' | 'cached'>) {
  const c = useColors()
  let serial: string | undefined
  try {
    serial = parseInput(text).serial
  } catch {
    /* An opaque exact ID may not have a serial. */
  }
  const sample = network === 'main' && text === SIGNED_SAMPLE
  const product =
    preview ?? cached ?? (sample ? { subject: text, sample: true, name: 'Hearth 10', facts: [] } : undefined)
  const facts = product?.facts
    .filter(([k]) => ['Manufacturer', 'Category', 'Brand', 'Model', 'Materials', 'Chemistry', 'Guarantee'].includes(k))
    .slice(0, 3)
  return (
    <Panel style={{ gap: 14 }}>
      {product ? (
        <ProductHeading product={product} tag={preview ? 'AS REPORTED' : 'PRODUCT'} />
      ) : (
        <View style={row}>
          <View
            style={{
              width: 64,
              height: 64,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.ice,
              borderRadius: 18
            }}
          >
            <QrCode size={34} color={c.brand} />
          </View>
          <View style={{ ...grow, gap: 4 }}>
            <T kind="label">{serial ? 'Serial number in this link' : 'Product passport'}</T>
            {serial && <T kind="mono">{serial}</T>}
          </View>
        </View>
      )}
      {cached && !preview && (
        <View style={{ ...row, gap: 7, alignItems: 'flex-start' }}>
          <Clock3 size={16} color={c.warning} />
          <T kind="small" color={c.warning} style={grow}>
            {t('Saved details')} · {stamp(cached.report.checkedAt)}
          </T>
        </View>
      )}
      {!!facts?.length && (
        <>
          <Divider />
          <ProductFields facts={facts} compact />
        </>
      )}
      {preview && (
        <View style={{ ...row, gap: 7 }}>
          <History color={c.dim} size={16} />
          <T kind="small" color={c.dim} style={grow}>
            {t('Product journey')} · {t(preview.count + (preview.count === 1 ? ' entry' : ' entries'))}
          </T>
        </View>
      )}
      <Divider />
      <View style={{ ...row, gap: 8, alignItems: 'flex-start' }}>
        <Info color={c.dim} size={17} />
        <T kind="small" style={grow} color={c.dim}>
          {cached && !preview
            ? 'These details may have changed. We’re checking again.'
            : serial
              ? 'The check is still running. Compare the serial with the item.'
              : 'The check is still running. These details come from the passport.'}
        </T>
      </View>
    </Panel>
  )
}

type Props = {
  stage: { label: string; n: number; retrying: boolean }
  network: Network
  text: string
  preview?: Preview
  cached?: Result
  openSaved: (item: Result) => void
  cancel: () => void
}
export function Checking({ stage, cancel, openSaved, ...props }: Props) {
  const c = useColors()
  const [delayed, setDelayed] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(true), props.cached ? 3000 : 8000)
    return () => clearTimeout(timer)
  }, [props.cached])
  return (
    <Page
      footer={
        props.cached &&
        (delayed || stage.retrying) &&
        (!props.preview || props.preview.subject === props.cached.subject) && (
          <Button secondary icon={Clock3} label="Open saved report" onPress={() => openSaved(props.cached!)} />
        )
      }
      header={
        <Header title="Checking passport" leading={<IconButton icon={X} label="Cancel check" onPress={cancel} />} />
      }
    >
      <Panel style={{ backgroundColor: c.ice, gap: 16, paddingVertical: 20 }}>
        <View style={row}>
          <ReaderMark />
          <View style={{ ...grow, gap: 3 }} accessible accessibilityLiveRegion="polite">
            <T kind="tag" color={c.brand}>
              {props.network === 'test' ? t('TEST PASSPORT') + ' · ' : ''}
              {t('STEP')} {stage.n + 1} {t('OF')} {steps.length}
            </T>
            <T kind="heading" color={c.brand}>
              {steps[stage.n]}
            </T>
          </View>
        </View>
        <View style={{ ...row, gap: 5 }} accessible={false}>
          {steps.map((s, i) => (
            <View
              key={s}
              style={{
                flex: 1,
                borderRadius: 6,
                height: 5,
                backgroundColor: c.brand,
                opacity: i < stage.n ? 1 : i === stage.n ? 0.55 : 0.14
              }}
            />
          ))}
        </View>
        {stage.retrying || delayed ? (
          <View accessibilityLiveRegion="polite">
            <T kind="small" color={c.ink}>
              {stage.retrying
                ? 'The public records service is busy. Passcheck will try again automatically.'
                : 'Still waiting for public records. You can cancel and try again later.'}
            </T>
            {stage.n === 3 && (
              <T kind="caption" color={c.dim}>
                {stage.label}
              </T>
            )}
          </View>
        ) : null}
      </Panel>
      <Details {...props} />
    </Page>
  )
}
