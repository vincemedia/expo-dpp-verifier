import React, { type ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowLeft, Info, X, ChevronRight, type LucideIcon } from 'lucide-react-native'
import { grow, IconButton, row, T, Tap, useColors } from './ui'
import { t } from './locale'

// A short, self-contained task. Long documents such as the evidence report
// keep their own full-screen view.
export function Sheet({
  title,
  close,
  children,
  back,
  info,
  expanded = false,
  footer
}: {
  title: string
  close: () => void
  children: ReactNode
  expanded?: boolean
  info?: { label: string; open: () => void }
  back?: () => void
  footer?: ReactNode
}) {
  const c = useColors()
  const insets = useSafeAreaInsets()
  const { height, fontScale } = useWindowDimensions()
  const inline = height < 510 || fontScale > 1.45
  return (
    <Modal
      transparent
      animationType="fade"
      visible
      onRequestClose={back ?? close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: 'rgba(8,12,24,0.42)' }}>
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            paddingTop: insets.top + 12,
            paddingLeft: insets.left,
            paddingRight: insets.right
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessible={false}
            importantForAccessibility="no"
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={back ?? close}
            style={{
              width: '100%',
              maxWidth: 620,
              height: expanded ? '96%' : undefined,
              alignSelf: 'center',
              flexShrink: 1,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              backgroundColor: c.card,
              paddingBottom: Math.max(16, insets.bottom)
            }}
          >
            <View style={{ ...row, paddingTop: 12, paddingBottom: 6, paddingLeft: 22, paddingRight: 14 }}>
              {back && <IconButton icon={ArrowLeft} label="Go back" onPress={back} />}
              <T kind="heading" style={grow} maxFontSizeMultiplier={1.5}>
                {title}
              </T>
              {info && <IconButton icon={Info} label={info.label} onPress={info.open} />}
              <IconButton icon={X} label={back ? 'Close' : 'Back'} onPress={close} />
            </View>
            <ScrollView
              key={title}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentInsetAdjustmentBehavior="never"
              style={{ flexGrow: expanded ? 1 : 0, flexShrink: 1 }}
              contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 4, paddingBottom: 12, gap: 12 }}
            >
              {children}
              {inline && footer}
            </ScrollView>
            {!inline && footer && <View style={{ paddingHorizontal: 22, paddingTop: 6 }}>{footer}</View>}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export function ActionRow({
  title,
  icon: Icon,
  onPress,
  value,
  spokenValue = value,
  destructive = false
}: {
  title: string
  icon: LucideIcon
  onPress: () => void
  value?: string
  spokenValue?: string
  destructive?: boolean
}) {
  const c = useColors()
  const { width, fontScale } = useWindowDimensions()
  const stack = fontScale > 1.15 || width < 375
  return (
    <Tap
      label={t(title) + (spokenValue ? ', ' + spokenValue : '')}
      onPress={onPress}
      style={{ ...row, minHeight: 55, paddingVertical: 9 }}
    >
      <Icon size={21} color={destructive ? c.danger : c.dim} strokeWidth={1.85} />
      <View style={grow}>
        <T kind="label" color={destructive ? c.danger : c.ink}>
          {title}
        </T>
        {stack && value && (
          <T raw kind="small" color={c.dim}>
            {value}
          </T>
        )}
      </View>
      {!stack && value && (
        <T raw kind="small" color={c.dim} style={{ maxWidth: '44%' }}>
          {value}
        </T>
      )}
      {!destructive && <ChevronRight color={c.dim} size={18} />}
    </Tap>
  )
}
