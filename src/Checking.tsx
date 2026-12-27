import React, { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { Check, Circle, X } from 'lucide-react-native'
import { type Network } from './identity'
import { Button, Header, Page, Panel, T, useColors, grow, row } from './ui'
import { PassportArt } from './PassportArt'

const steps = [
  'Find the passport',
  'Read publisher permissions',
  'Check signatures and block proofs',
  'Compare transaction copies'
]

export function Checking({
  stage,
  network,
  cancel
}: {
  stage: { label: string; n: number; retrying: boolean }
  network: Network
  cancel: () => void
}) {
  const c = useColors()
  const [delayed, setDelayed] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(true), 12000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Page header={<Header title="Checking passport" back={cancel} />}>
      <View style={{ flexGrow: 1, justifyContent: 'center', gap: 20 }}>
        <PassportArt height={124} />
        <View style={{ alignItems: 'center', gap: 6 }}>
          <T kind="tag" color={c.brand}>
            {network === 'main' ? 'MAINNET' : 'TESTNET'} · STEP {stage.n + 1} OF {steps.length}
          </T>
          <T kind="heading" style={{ textAlign: 'center' }}>
            Checking on this device
          </T>
        </View>
        <Panel style={{ gap: 0 }}>
          {steps.map((label, i) => {
            const active = i === stage.n
            const done = i < stage.n
            return (
              <View
                key={label}
                accessible
                accessibilityLiveRegion={active ? 'polite' : 'none'}
                accessibilityLabel={
                  (done ? 'Completed step. ' : active ? 'In progress. ' : 'Next. ') + (active ? stage.label : label)
                }
                style={{ ...row, paddingVertical: 11 }}
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 13,
                    backgroundColor: done ? c.ice : 'transparent'
                  }}
                >
                  {active ? (
                    <ActivityIndicator color={c.brand} />
                  ) : done ? (
                    <Check size={16} color={c.brand} />
                  ) : (
                    <Circle size={16} color={c.dim} />
                  )}
                </View>
                <T kind={active ? 'label' : 'body'} style={grow} color={active ? c.brand : done ? c.ink : c.dim}>
                  {active ? stage.label : label}
                </T>
              </View>
            )
          })}
        </Panel>
        <View accessible accessibilityLiveRegion="polite">
          <T kind="small" color={stage.retrying ? c.warning : c.dim} style={{ textAlign: 'center' }}>
            {stage.retrying
              ? 'WhatsOnChain is busy. Passcheck will retry automatically.'
              : delayed
                ? 'Still waiting for public records. You can cancel and try again later.'
                : 'The result will appear once the checks finish.'}
          </T>
        </View>
      </View>
      <Button secondary icon={X} label="Cancel check" onPress={cancel} />
    </Page>
  )
}
