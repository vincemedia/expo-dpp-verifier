import React, { useMemo, useRef } from 'react'
import { Alert, Platform, View } from 'react-native'
import Svg, { G, Path, Rect, Text } from 'react-native-svg'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { QrCode, Share2 } from 'lucide-react-native'
import { Button, Fold, T, Value } from './ui'
import { passportCode } from './card'
import type { Comparison } from './assessment'
import { guidance, type Purpose } from './policies'
import { scopeOf } from './identity'
import { titles } from './findings'
import { outcome, type Result } from './verify'
export function ShareCard({
  r,
  saved,
  comparison,
  purpose
}: {
  purpose: Purpose
  r: Result
  saved: boolean
  comparison: Comparison
}) {
  const ref = useRef<Svg>(null)
  const code = useMemo(() => passportCode(r), [r])
  const { severity, title } = guidance(r, purpose, comparison, saved)
  const status =
    comparison === 'mismatch'
      ? scopeOf(r.subject) === 'batch'
        ? 'Batch numbers differ'
        : 'Serial numbers differ'
      : title
  const color = severity === 'failed' ? '#ffaba3' : severity === 'passed' ? '#75f0d1' : '#ffce87'
  const height = code ? 425 : 246
  const share = async () => {
    try {
      if (!ref.current || !(await Sharing.isAvailableAsync())) throw Error()
      const base64 = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error()), 8000)
        ref.current!.toDataURL(
          data => {
            clearTimeout(timer)
            resolve(data)
          },
          // iOS draws in the on-screen view's bounds at native display scale.
          Platform.OS === 'ios' ? undefined : { width: 1080, height: height * 3 }
        )
      })
      const file = new File(Paths.cache, 'Passcheck-' + Date.now() + '.png')
      file.create()
      file.write(base64, { encoding: 'base64' })
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' })
    } catch {
      Alert.alert('Could not share the card', 'Try sharing the text summary instead.')
    }
  }
  const name = Array.from(r.name).slice(0, 21).join('') + (Array.from(r.name).length > 21 ? '…' : '')
  return (
    <Fold title={code ? 'Share card and QR code' : 'Share result card'} icon={QrCode}>
      <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', aspectRatio: 360 / height }}>
        <Svg
          ref={ref}
          width="100%"
          height="100%"
          viewBox={'0 0 360 ' + height}
          accessibilityLabel={r.name + ', ' + status + ', ' + titles[outcome(r)]}
          accessible
        >
          <Rect width={360} height={height} rx={24} fill="#122842" />
          <Text x={24} y={38} fill="#94d5ff" fontSize={16} fontWeight="bold">
            Passcheck
          </Text>
          <Text x={336} y={38} textAnchor="end" fill="#fff" fontSize={12}>
            {(saved ? 'SAVED · ' : '') + (r.sample ? 'SAMPLE' : r.network === 'test' ? 'TESTNET' : 'MAINNET')}
          </Text>
          <Text x={24} y={85} fill="#fff" fontSize={21} fontWeight="bold">
            {name}
          </Text>
          <Text x={24} y={117} fill={color} fontSize={18} fontWeight="bold">
            {status}
          </Text>
          <Text x={24} y={142} fill="#fff" fontSize={14}>
            {titles[outcome(r)]}
          </Text>
          <Text x={24} y={165} fill="#cee2f5" fontSize={13}>
            {r.report.checkedAt.replace('T', ' ').slice(0, 16) + ' UTC'}
          </Text>
          {code && (
            <G transform={'translate(92 181) scale(' + 176 / code.size + ')'}>
              <Rect width={code.size} height={code.size} fill="white" />
              <Path d={code.path} fill="black" />
            </G>
          )}
          <Text x={180} y={height - 42} textAnchor="middle" fill="#cee2f5" fontSize={13}>
            A QR code can be copied.
          </Text>
          <Text x={180} y={height - 22} textAnchor="middle" fill="#cee2f5" fontSize={13}>
            This doesn’t prove the item is genuine.
          </Text>
        </Svg>
      </View>
      {code ? (
        <>
          <T kind="small">
            The QR includes the passport ID. Other scanners may open this site. Check the address before sharing.
          </T>
          <Value label="QR destination" value={code.url} />
        </>
      ) : (
        <T kind="small">QR sharing needs a supported Mainnet link.</T>
      )}
      <Button secondary icon={Share2} label="Share image" onPress={share} />
    </Fold>
  )
}
