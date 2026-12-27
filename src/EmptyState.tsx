import React from 'react'
import { View, useWindowDimensions } from 'react-native'
import { EmptyArt, type Scene } from './EmptyArt'
import { T, useColors } from './ui'

export function EmptyState({
  scene,
  title,
  body,
  compact
}: {
  scene: Scene
  title: string
  body: string
  compact?: boolean
}) {
  const c = useColors()
  const { height, fontScale } = useWindowDimensions()
  const small = height < 720 || fontScale > 1.2
  return (
    <View
      style={{
        flexGrow: 1,
        justifyContent: 'center',
        width: '100%',
        maxWidth: 400,
        alignSelf: 'center',
        gap: compact ? 8 : 13
      }}
    >
      <EmptyArt scene={scene} height={compact ? 82 : small ? 124 : 178} />
      <View style={{ gap: 6, alignItems: 'center' }} accessibilityLiveRegion="polite">
        <T kind="heading" style={{ textAlign: 'center' }}>
          {title}
        </T>
        <T kind={compact ? 'small' : 'body'} color={c.dim} style={{ textAlign: 'center', maxWidth: 330 }}>
          {body}
        </T>
      </View>
    </View>
  )
}
