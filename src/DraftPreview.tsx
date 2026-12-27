import React, { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { FileCheck2, ScanLine, History } from 'lucide-react-native'
import { inspectDraft } from './draft'
import { type Result } from './verify'
import { Button, Header, T, Page, Panel, useColors, Value, Fold, row, grow, stamp } from './ui'
import { ProductArt } from './ProductArt'
import { identify } from './identity'
import { journeyTitle } from './findings'
import { LocalChecks } from './Offline'

export function Draft({ code, back, scan }: { code: string; back: () => void; scan: () => void }) {
  const c = useColors()
  const [item, setItem] = useState<Result | null>()
  useEffect(() => {
    const ac = new AbortController()
    inspectDraft(code, ac.signal)
      .then(result => {
        if (!ac.signal.aborted) setItem(result)
      })
      .catch(() => {
        if (!ac.signal.aborted) setItem(null)
      })
    return () => ac.abort()
  }, [code])
  return (
    <Page header={<Header back={back} title="Draft preview" />}>
      <Panel style={{ backgroundColor: c.cream, gap: 6 }}>
        <T color={c.warning} kind="label">
          Practice only · Unpublished
        </T>
        <T>
          Anyone can make a draft. This code uses test keys. It can’t prove who made an item or that the passport is
          public.
        </T>
      </Panel>
      {item === undefined ? (
        <ActivityIndicator />
      ) : !item ? (
        <Panel>
          <T kind="heading">Couldn’t read this draft</T>
          <T>Scan the whole preview code or ask for an evidence file.</T>
        </Panel>
      ) : (
        <>
          <Panel style={{ gap: 12 }}>
            <View style={row}>
              <ProductArt r={item} />
              <View style={grow}>
                <T raw kind="heading">
                  {item.name}
                </T>
                <T kind="mono">{identify(item.subject).serial}</T>
              </View>
            </View>
            {item.entries.at(-1)?.op === 'RETIRE' && (
              <T kind="label" color={c.warning}>
                Passport retired
              </T>
            )}
            {item.report.checks.some(c => c.status === 'fail') && (
              <T color={c.danger} kind="label">
                Checks failed
              </T>
            )}
            <T kind="tag" color={c.dim}>
              AS REPORTED
            </T>
            {item.facts.map(([key, v]) => (
              <Value label={key} value={v} key={key} />
            ))}
          </Panel>
          <Panel>
            <Fold icon={History} title="Product journey" open>
              {item.entries.map(entry => (
                <Value key={entry.id} label={stamp(entry.time)} value={journeyTitle(entry)} />
              ))}
            </Fold>
            <Fold icon={FileCheck2} title="Local checks" open>
              <LocalChecks result={item} />
            </Fold>
          </Panel>
        </>
      )}
      <T kind="small" color={c.dim}>
        This preview stays on your phone. It won’t appear in History.
      </T>
      <Button icon={ScanLine} label="Scan another code" onPress={scan} />
    </Page>
  )
}
