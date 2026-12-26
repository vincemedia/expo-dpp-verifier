import React from 'react'
import Svg, { G, Path, Rect, Circle, Defs, LinearGradient, Stop } from 'react-native-svg'
import { useColors } from './ui'

// A printed label, its digital record and a check seal. Decorative only.
export function PassportArt({ height = 174 }: { height?: number }) {
  const c = useColors()
  return (
    <Svg width="100%" height={height} viewBox="0 0 328 184" accessible={false}>
      <Defs>
        <LinearGradient id="card" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#6389FF" />
          <Stop offset="1" stopColor="#1731D9" />
        </LinearGradient>
        <LinearGradient id="paper" x1="0" y1="0" x2=".8" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#DEE7FF" />
        </LinearGradient>
      </Defs>
      <G stroke={c.brand} fill="none" strokeWidth="1" opacity=".14">
        {[57, 75, 93, 111].map(r => (
          <Circle key={r} cx="164" cy="94" r={r} />
        ))}
      </G>
      <G stroke={c.brand} strokeWidth="2.7" fill="none" strokeLinecap="round">
        <Path d="M66 54V41Q66 31 76 31H90 M238 31H252Q262 31 262 41V54 M66 130V143Q66 153 76 153H90 M238 153H252Q262 153 262 143V130" />
      </G>
      <G rotation={11} origin="169,93">
        <Rect x="117" y="29" width="109" height="132" rx="14" fill="#192BB2" />
        <Rect x="117" y="25" width="109" height="132" rx="14" fill="url(#card)" />
        <Rect x="126" y="34" width="91" height="114" rx="8" fill="none" stroke="#fff" opacity=".45" />
      </G>
      <G rotation={-10} origin="152,92">
        <Rect x="99" y="28" width="105" height="132" rx="14" fill="#11206F" opacity=".15" />
        <Rect x="99" y="24" width="105" height="132" rx="14" fill="#AEBFF9" />
        <Rect x="99" y="21" width="105" height="132" rx="14" fill="url(#paper)" stroke="#fff" strokeWidth="2" />
        <Rect x="115" y="38" width="38" height="6" rx="3" fill="#2446EF" />
        <Rect x="159" y="38" width="28" height="6" rx="3" fill="#B4C4FA" />
        <G fill="#253C9F">
          {[
            [115, 58],
            [145, 58],
            [115, 88]
          ].map(([x, y]) => (
            <G key={String(x) + y} x={x} y={y}>
              <Rect width="23" height="23" rx="4" />
              <Rect x="4" y="4" width="15" height="15" rx="2" fill="#FFF" />
              <Rect x="8" y="8" width="7" height="7" rx="1" />
            </G>
          ))}
          <Path d="M145 88h6v6h-6zM156 88h12v6h-6v6h-6zM145 99h6v6h6v6h-12zM162 105h6v6h-6z" />
        </G>
        <Path d="M117 125H174 M117 135H153" stroke="#A3B4EA" strokeLinecap="round" strokeWidth="5" />
      </G>
      <Circle cx="207" cy="124" r="32" fill="#132079" opacity=".18" />
      <Circle cx="207" cy="120" r="32" fill="url(#card)" stroke="#FFF" strokeWidth="4" />
      <Path
        d="M194 120l9 9 17-19"
        stroke="#FFF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  )
}
