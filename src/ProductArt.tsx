import React from 'react'
import Svg, { G, Path, Rect, Circle, Ellipse } from 'react-native-svg'
import { useColors } from './ui'
import type { Result } from './verify'
export function ProductArt({ r, size = 72 }: { r: Result; size?: number }) {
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
