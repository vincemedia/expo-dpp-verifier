import React from 'react'
import Svg, { G, Path, Rect, Circle, Ellipse } from 'react-native-svg'
import { View, useWindowDimensions } from 'react-native'
import { useColors, ProductImage, row, grow, T } from './ui'
import { t } from './locale'
import { identify } from './identity'
import type { Result } from './verify'
type Product = Pick<Result, 'name' | 'facts' | 'sample' | 'subject'>
export function ProductFields({ facts, compact }: { facts: Product['facts']; compact?: boolean }) {
  const c = useColors()
  const { fontScale, width } = useWindowDimensions()
  const stack = fontScale > 1.3 || width < 360
  return (
    <>
      {facts.map(([key, value]) => (
        <View key={key} style={stack ? { gap: 2 } : { ...row, alignItems: 'flex-start' }}>
          <T color={c.dim} kind="small" style={stack ? undefined : { width: '38%' }}>
            {key}
          </T>
          <T raw kind="small" lines={compact ? 3 : undefined} style={{ ...(!stack && grow), fontFamily: 'Strong' }}>
            {value}
          </T>
        </View>
      ))}
    </>
  )
}
export function ProductHeading({ product, tag }: { product: Product; tag: string }) {
  const c = useColors()
  const { fontScale, width } = useWindowDimensions()
  const serial = identify(product.subject).serial
  const size = width < 365 || fontScale > 1.15 ? 58 : 76
  return (
    <View style={row}>
      {product.sample ? <ProductImage size={size} /> : <ProductArt r={product} size={size} />}
      <View style={{ ...grow, gap: 3 }}>
        <T kind="tag" color={product.sample ? c.sample : c.brand}>
          {product.sample ? 'FICTIONAL SAMPLE' : tag}
        </T>
        <T kind="heading" raw lines={3}>
          {product.name}
        </T>
        {!!serial && (
          <T kind="mono" color={c.dim}>
            {t('Serial')} · {serial}
          </T>
        )}
      </View>
    </View>
  )
}
export function ProductArt({ r, size = 72 }: { r: Pick<Result, 'name' | 'facts'>; size?: number }) {
  const c = useColors()
  const category = r.facts.find(([k]) => k === 'Category')?.[1] ?? ''
  const kind = category + ' ' + r.name
  return (
    <Svg width={size} height={size} viewBox="0 0 84 84" accessible={false}>
      <Circle cx={42} cy={42} r={41} fill={c.ice} />
      <Ellipse cx={42} cy={69} rx={25} ry={4} fill="#447ab0" opacity={0.19} />
      <G stroke="#254b74" strokeLinejoin="round" strokeWidth={2} fill="#deedff">
        {/battery|batteries|accu|energy storage/i.test(kind) ? (
          <>
            <Rect x={34} y={11} width={16} height={9} rx={3} fill="#669bdd" />
            <Rect x={23} y={17} width={38} height={51} rx={9} />
            <Rect x={28} y={28} width={28} height={35} rx={6} fill="#5edabb" stroke="none" />
            <Path d="M45 31L33 47H41L39 57L52 41H43Z" fill="#fff" />
          </>
        ) : /bag|luggage|satchel|suitcase|backpack/i.test(kind) ? (
          <>
            <Path d="M31 29V21Q31 15 37 15H47Q53 15 53 21V29" fill="none" strokeWidth={4} />
            <Rect x={14} y={26} width={56} height={38} rx={7} fill="#7fb2f8" />
            <Path d="M14 34Q14 25 21 25H63Q70 25 70 34V41L42 49L14 41Z" fill="#e7f2ff" />
            <Path d="M22 44V63M62 44V63" />
            <Rect x={36} y={40} width={12} height={13} rx={3} fill="#63d6ba" />
            <Path d="M40 46H44" />
          </>
        ) : /textile|shirt|apparel|clothes|clothing|garment|fashion/i.test(kind) ? (
          <>
            <Path d="M32 17Q42 29 52 17L65 23L73 37L61 44L57 38V65H27V38L23 44L11 37L19 23Z" fill="#83b9fc" />
            <Path d="M29 19Q42 37 55 19M28 59H56" fill="none" />
            <Path d="M43 35H54V45L49 48L43 45Z" fill="#fff" />
          </>
        ) : /phone|device|electronic|laptop|tablet|computer/i.test(kind) ? (
          <>
            <Rect x={24} y={13} width={36} height={56} rx={7} fill="#77acf8" />
            <Rect x={28} y={18} width={28} height={41} rx={4} />
            <Path d="M36 34L44 26M36 43L49 30M39 64H45" />
          </>
        ) : (
          <>
            <Path d="M15 28L42 15L69 28V55L42 69L15 55Z" fill="#aad2ff" />
            <Path d="M15 28L42 41L69 28L42 15Z" fill="#fff" />
            <Path d="M42 41V69M28 22L55 35V46L61 43V32L34 19Z" fill="#65d2be" />
          </>
        )}
      </G>
    </Svg>
  )
}
