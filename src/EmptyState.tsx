import React from 'react'
import { View, useWindowDimensions } from 'react-native'
import { EmptyArt, type Scene } from './EmptyArt'
import { Button, T, useColors } from './ui'

export function EmptyState({
  scene,
  title,
  body,
  primary,
  compact,
  children
}: {
  scene: Scene
  title: string
  body: string
  primary: React.ComponentProps<typeof Button>
  compact?: boolean
  children?: React.ReactNode
}) {
  const c = useColors()
  const { height, fontScale } = useWindowDimensions()
  const small = height < 720 || fontScale > 1.2
  return (
    <View style={{ width: '100%', maxWidth: 400, alignSelf: 'center', gap: compact ? 8 : 13 }}>
      <EmptyArt scene={scene} height={compact ? 82 : small ? 124 : 178} />
      <View style={{ gap: 6, alignItems: 'center' }} accessibilityLiveRegion="polite">
        <T kind="heading" style={{ textAlign: 'center' }}>
          {title}
        </T>
        <T kind={compact ? 'small' : 'body'} color={c.dim} style={{ textAlign: 'center', maxWidth: 330 }}>
          {body}
        </T>
      </View>
      <View style={{ gap: 10, marginTop: compact ? 3 : 10 }}>
        <Button {...primary} />
        {children}
      </View>
    </View>
  )
}
