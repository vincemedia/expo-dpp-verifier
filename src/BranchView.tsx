import { TamperDemo } from './RecordTools'
import { trialId } from './brc280/ids'
import React from 'react'
import { Shield, Clock3, Users, FileCheck2, Hand, ClipboardCheck } from 'lucide-react-native'
import { T, Button, Panel, Value, Fold, Divider, useColors } from './ui'
import { adviceFor, type BranchReport } from './brc280/passport'
import { shareJson } from './shareJson'
import { sections, historySummary } from './brc280/details'

const icons: Record<string, typeof Shield> = {
  Restrictions: Hand,
  'Product journey': Clock3,
  'Who’s involved': Users,
  'Separate observations': ClipboardCheck,
  'Observed spends': FileCheck2
}
export function BranchView({ report: r }: { report: BranchReport }) {
  const c = useColors()
  const [title, advice] = adviceFor(r)
  return (
    <>
      <Panel style={{ gap: 10 }}>
        <T kind="tag" color={c.warning}>
          BRC-280 · Testnet · Offline snapshot
        </T>
        <T kind="heading" raw>
          {String(r.product?.name ?? 'Product passport')}
        </T>
        {typeof r.product?.serialNumber === 'string' && <Value label="Serial number" value={r.product.serialNumber} />}
        <Divider />
        <T kind="heading">{title}</T>
        <T>{advice}</T>
        <T kind="small" raw color={c.dim}>
          {historySummary(r)}
        </T>
      </Panel>
      <Panel>
        {r.passportId === trialId && <TamperDemo />}
        {sections(r).map(group => (
          <Fold key={group.title} icon={icons[group.title] ?? Shield} title={group.title}>
            {group.rows.map(([key, value], i) => (
              <Value key={i} label={key} value={value} />
            ))}
            {group.title === 'Evidence and limits' && (
              <Button secondary icon={FileCheck2} label="Share report" onPress={() => shareJson(JSON.stringify(r))} />
            )}
          </Fold>
        ))}
      </Panel>
    </>
  )
}
