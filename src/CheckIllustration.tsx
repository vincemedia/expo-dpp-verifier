import React from 'react'
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { sway, useMotion } from './EmptyArt'
import { checkScenes, type CheckScene } from './checkArt'

export const CheckIllustration = React.memo(function CheckIllustration({ scene }: { scene: CheckScene }) {
  const { beat, drift } = useMotion(0.25)
  const { width: screen, height } = useWindowDimensions()
  const width = Math.max(1, Math.min(240, screen - 88, height * 0.32))
  const scale = width / 320
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width, height: width * 0.75, alignSelf: 'center' }}
    >
      {checkScenes[scene].map(({ xml, dx, dy, tilt, slow }, i) => {
        const art = <SvgXml xml={xml} width={width} height={width * 0.75} />
        if (!dx && !dy && !tilt)
          return (
            <View key={i} style={StyleSheet.absoluteFill}>
              {art}
            </View>
          )
        const clock = slow ? drift : beat
        return (
          <Animated.View
            key={i}
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  { translateX: sway(clock, -dx * scale, dx * scale) },
                  { translateY: sway(clock, -dy * scale, dy * scale) },
                  {
                    rotate: sway(clock, -1, 1).interpolate({
                      inputRange: [-1, 1],
                      outputRange: [-tilt + 'deg', tilt + 'deg']
                    })
                  }
                ]
              }
            ]}
          >
            {art}
          </Animated.View>
        )
      })}
    </View>
  )
})
