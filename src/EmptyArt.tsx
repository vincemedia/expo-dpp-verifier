import React, { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, View, useColorScheme } from 'react-native'
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { Clock3, CloudOff, Image, Package, QrCode, ShieldAlert, Sparkle, type LucideIcon } from 'lucide-react-native'
import { useColors } from './ui'

export type Scene = 'history' | 'search' | 'scan' | 'photo' | 'offline' | 'warning'
const center = { alignItems: 'center', justifyContent: 'center' } as const
const absolute = { position: 'absolute' } as const

// The same two beats as bsv-desktop. Only native opacity and transforms change per frame.
export function useMotion(stillFrame = 0.5) {
  const [motion] = useState(() => ({ beat: new Animated.Value(stillFrame), drift: new Animated.Value(stillFrame) }))
  useEffect(() => {
    let active = AppState.currentState === 'active'
    let reduced = true
    let disposed = false
    let preferenceChanged = false
    const { beat, drift } = motion
    const loop = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.timing(value, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
          isInteraction: false
        })
      )
    const sync = () => {
      beat.stopAnimation()
      drift.stopAnimation()
      const animate = active && !reduced
      beat.setValue(animate ? 0 : stillFrame)
      drift.setValue(animate ? 0 : stillFrame)
      if (animate) {
        loop(beat, 4800).start()
        loop(drift, 6400).start()
      }
    }
    const app = AppState.addEventListener('change', state => {
      active = state === 'active'
      sync()
    })
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      preferenceChanged = true
      reduced = value
      sync()
    })
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {
        if (disposed || preferenceChanged) return
        reduced = value
        sync()
      })
      .catch(() => {}) // Leave the still frame in place if the setting is unavailable.
    return () => {
      disposed = true
      app.remove()
      preference.remove()
      beat.stopAnimation()
      drift.stopAnimation()
    }
  }, [motion, stillFrame])
  return motion
}

type Motion = ReturnType<typeof useMotion>
// A smooth out-and-back arc, including a gentle turn at each end.
export function sway(value: Animated.Value, from: number, to: number) {
  const inputRange = Array.from({ length: 33 }, (_, i) => i / 32)
  return value.interpolate({
    inputRange,
    outputRange: inputRange.map(t => from + (to - from) * Math.sin(t * Math.PI) ** 2)
  })
}

function Glow() {
  const c = useColors()
  return (
    <Svg width={260} height={180} style={absolute}>
      <Defs>
        <RadialGradient id="aura">
          <Stop offset="0" stopColor="#648DFF" stopOpacity={0.38} />
          <Stop offset="1" stopColor="#648DFF" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="ground">
          <Stop offset="0" stopColor="#19306B" stopOpacity={0.24} />
          <Stop offset="1" stopColor="#19306B" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="130" cy="90" rx="130" ry="89" fill="url(#aura)" />
      <Ellipse cx="130" cy="161" rx="92" ry="9" fill="url(#ground)" />
      <Ellipse
        cx="130"
        cy="89"
        rx="112"
        ry="56"
        fill="none"
        stroke={c.brand}
        strokeOpacity={0.14}
        rotation={-18}
        origin="130,89"
      />
      <Circle cx="28" cy="116" r="3" fill={c.brand} opacity={0.48} />
      <Circle cx="228" cy="50" r="2" fill={c.brand} opacity={0.7} />
    </Svg>
  )
}

function Glass({
  children,
  drift,
  width = 146,
  height = 102
}: {
  children: React.ReactNode
  drift: Animated.Value
  width?: number
  height?: number
}) {
  const dark = useColorScheme() === 'dark'
  return (
    <View
      style={{
        width,
        height,
        borderRadius: 19,
        backgroundColor: dark ? '#293557F2' : '#F3F7FFEB',
        boxShadow: dark ? '0 10px 24px -6px #00000075' : '0 10px 24px -6px #17399138'
      }}
    >
      <View style={{ ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 19 }}>
        <Svg width="100%" height="100%" style={absolute}>
          <Defs>
            <LinearGradient id="sheen" x2="0%" y2="100%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.14 : 1} />
              <Stop offset="1" stopColor="#8AACFF" stopOpacity={0.13} />
            </LinearGradient>
          </Defs>
          <Rect
            x={0.5}
            y={0.5}
            width={width - 1}
            height={height - 1}
            rx={18.5}
            fill="url(#sheen)"
            stroke="#FFFFFF"
            strokeOpacity={dark ? 0.24 : 1}
          />
        </Svg>
        {children}
        <Animated.View
          style={{
            ...absolute,
            backgroundColor: '#FFFFFF',
            opacity: dark ? 0.07 : 0.32,
            width: 23,
            height: height * 2,
            top: -height / 2,
            transform: [
              { translateX: drift.interpolate({ inputRange: [0, 0.68, 1], outputRange: [-70, -70, width + 55] }) },
              { rotate: '20deg' }
            ]
          }}
        />
      </View>
    </View>
  )
}

function RecordLines() {
  const c = useColors()
  return (
    <View style={{ padding: 15, gap: 12 }}>
      {[72, 89, 58].map((width, i) => (
        <View key={width} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', opacity: 0.36 - i * 0.09 }}>
          <View style={{ width: 16, height: 16, borderRadius: 6, backgroundColor: c.brand }} />
          <View style={{ width, height: 6, borderRadius: 3, backgroundColor: c.brand }} />
        </View>
      ))}
    </View>
  )
}

function Badge({ icon: Icon, beat, warning = false }: { icon: LucideIcon; beat: Animated.Value; warning?: boolean }) {
  const c = useColors()
  return (
    <Animated.View
      style={{
        ...absolute,
        ...center,
        bottom: 23,
        right: 33,
        width: 55,
        height: 55,
        borderRadius: 28,
        backgroundColor: warning ? c.cream : c.button,
        borderColor: c.card,
        borderWidth: 3,
        boxShadow: '0 6px 12px -3px #162C7545',
        transform: [
          {
            scale: beat.interpolate({
              inputRange: [0, 0.21, 0.3, 0.37, 0.82, 1],
              outputRange: [0.84, 0.84, 1.08, 1, 1, 0.84]
            })
          }
        ]
      }}
    >
      <Icon color={warning ? c.warning : '#FFFFFF'} size={27} strokeWidth={2.2} />
    </Animated.View>
  )
}

function Archive({ beat, drift }: Motion) {
  const c = useColors()
  return (
    <>
      <View style={{ transform: [{ rotate: '-6deg' }] }}>
        <Glass drift={drift}>
          <RecordLines />
        </Glass>
        <Animated.View
          style={{
            ...absolute,
            top: -9,
            left: -12,
            transform: [
              {
                translateY: beat.interpolate({
                  inputRange: [0, 0.12, 0.2, 0.78, 0.94, 1],
                  outputRange: [-18, -3, 0, 0, 9, 9]
                })
              },
              { rotate: '3deg' }
            ],
            opacity: beat.interpolate({ inputRange: [0, 0.14, 0.8, 0.94, 1], outputRange: [0, 1, 1, 0, 0] })
          }}
        >
          <View
            style={{
              ...center,
              flexDirection: 'row',
              gap: 12,
              width: 165,
              height: 53,
              borderRadius: 15,
              backgroundColor: c.card,
              borderColor: c.ice,
              borderWidth: 1,
              boxShadow: '0 6px 12px -4px #092BB145'
            }}
          >
            <View style={{ ...center, backgroundColor: c.ice, width: 35, height: 35, borderRadius: 11 }}>
              <Package color={c.brand} size={22} />
            </View>
            <View style={{ gap: 7 }}>
              <View style={{ width: 88, height: 7, borderRadius: 4, backgroundColor: c.brand, opacity: 0.8 }} />
              <View style={{ width: 54, height: 5, borderRadius: 3, backgroundColor: c.dim, opacity: 0.35 }} />
            </View>
          </View>
        </Animated.View>
      </View>
      <Badge icon={Clock3} beat={beat} />
    </>
  )
}

function SearchArt({ beat, drift }: Motion) {
  const c = useColors()
  return (
    <>
      <View style={{ transform: [{ rotate: '-5deg' }] }}>
        <Glass drift={drift}>
          <RecordLines />
        </Glass>
      </View>
      <Animated.View
        style={{
          ...absolute,
          top: 40,
          left: 83,
          transform: [
            { translateX: sway(beat, -27, 33) },
            { translateY: sway(beat, 5, -5) },
            { rotate: beat.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-9deg', '8deg', '-9deg'] }) }
          ]
        }}
      >
        <Svg width={111} height={114} viewBox="0 0 111 114">
          <Path d="M66 70L98 103" stroke="#132A7F" opacity=".22" strokeWidth={17} strokeLinecap="round" />
          <Path d="M66 67L98 99" stroke={c.button} strokeWidth={16} strokeLinecap="round" />
          <Path d="M78 76L97 95" stroke="#799AFF" strokeWidth={3} strokeLinecap="round" />
          <Circle cx="44" cy="49" r="36" stroke="#142C75" strokeOpacity=".16" strokeWidth={10} fill="none" />
          <Circle cx="44" cy="44" r="36" stroke={c.button} strokeWidth={9} fill={c.card} fillOpacity={0.67} />
          <Circle cx="44" cy="44" r="40" stroke="#8FABFF" strokeWidth={1.5} fill="none" />
          <Path
            d="M20 42Q22 24 40 20"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={5}
            strokeLinecap="round"
            opacity=".82"
          />
          <Path d="M36 45H52" stroke={c.brand} strokeWidth={5} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </>
  )
}

function Scanner({ drift, beat, photo }: Motion & { photo: boolean }) {
  const c = useColors()
  return (
    <>
      <Glass width={116} height={116} drift={drift}>
        <View style={{ ...center, flex: 1 }}>
          <QrCode size={80} strokeWidth={1.8} color={c.ink} />
        </View>
        <Animated.View
          style={{
            ...absolute,
            left: 6,
            top: 19,
            width: 104,
            height: 3,
            borderRadius: 2,
            backgroundColor: c.brand,
            boxShadow: '0 0 9px 2px #517DFF80',
            transform: [{ translateY: sway(beat, 0, 74) }]
          }}
        />
      </Glass>
      <Svg style={absolute} width={150} height={150}>
        <Path
          d="M6 29V19Q6 6 19 6H29 M121 6H131Q144 6 144 19V29 M6 121V131Q6 144 19 144H29 M121 144H131Q144 144 144 131V121"
          stroke={c.brand}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
      {photo && <Badge icon={Image} beat={beat} />}
    </>
  )
}

function Issue({ drift, beat, offline }: Motion & { offline: boolean }) {
  const c = useColors()
  return (
    <>
      <View style={{ transform: [{ rotate: '-6deg' }] }}>
        <Glass drift={drift}>
          <View style={{ flex: 1, ...center, flexDirection: 'row', gap: 10 }}>
            <QrCode size={50} color={c.brand} strokeWidth={1.7} />
            <View style={{ gap: 8 }}>
              {[48, 36, 22].map(width => (
                <View
                  key={width}
                  style={{ width, height: 6, borderRadius: 3, backgroundColor: c.brand, opacity: 0.26 }}
                />
              ))}
            </View>
          </View>
        </Glass>
      </View>
      <Animated.View
        style={{
          ...absolute,
          bottom: 23,
          right: 33,
          width: 55,
          height: 55,
          borderRadius: 28,
          borderWidth: 2,
          borderColor: offline ? c.brand : c.warning,
          opacity: beat.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, 0.5, 0, 0] }),
          transform: [{ scale: beat.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [1, 1, 1.8, 1.8] }) }]
        }}
      />
      <Badge icon={offline ? CloudOff : ShieldAlert} beat={beat} warning={!offline} />
    </>
  )
}

export const EmptyArt = React.memo(function EmptyArt({ scene, height = 180 }: { scene: Scene; height?: number }) {
  const c = useColors()
  const motion = useMotion()
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ ...center, height, alignSelf: 'stretch' }}
    >
      <View style={{ ...center, width: 260, height: 180, transform: [{ scale: height / 180 }] }}>
        <Glow />
        <Animated.View
          style={{
            ...absolute,
            left: 25,
            top: 42,
            opacity: sway(motion.beat, 0.36, 1),
            transform: [{ scale: sway(motion.beat, 0.7, 1.1) }]
          }}
        >
          <Sparkle size={17} color={c.brand} fill={c.brand} />
        </Animated.View>
        <Animated.View
          style={{ ...center, width: 260, height: 180, transform: [{ translateY: sway(motion.drift, 2, -4) }] }}
        >
          {scene === 'history' ? (
            <Archive {...motion} />
          ) : scene === 'search' ? (
            <SearchArt {...motion} />
          ) : scene === 'scan' || scene === 'photo' ? (
            <Scanner {...motion} photo={scene === 'photo'} />
          ) : (
            <Issue {...motion} offline={scene === 'offline'} />
          )}
        </Animated.View>
      </View>
    </View>
  )
})
