import React, { useEffect, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  Alert,
  Pressable,
  Text,
  View,
  ScrollView,
  useColorScheme,
  useWindowDimensions,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  TextInput,
  type TextStyle,
  type StyleProp,
  type ViewStyle
} from 'react-native'
import { t, language } from './locale'
import { Image } from 'expo-image'
import { ArrowLeft, ChevronDown, ChevronRight, Check, Copy, type LucideIcon } from 'lucide-react-native'
import * as Clipboard from 'expo-clipboard'
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold'
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular'
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold'
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular'
export const fonts = {
  Display: Outfit_600SemiBold,
  Body: Geist_400Regular,
  Strong: Geist_600SemiBold,
  Mono: GeistMono_400Regular
}
export const useColors = () =>
  useColorScheme() === 'dark'
    ? {
        page: '#0F1222',
        card: '#1B2034',
        ink: '#F4F4F5',
        dim: '#A7AEC5',
        line: '#343A51',
        ice: '#232E52',
        brand: '#A3BDFF',
        button: '#3458EF',
        success: '#64DBB0',
        mint: '#11382F',
        danger: '#FFA5A5',
        rose: '#432334',
        warning: '#FFCB79',
        cream: '#392F20',
        bright: '#2F49D6'
      }
    : {
        page: '#F5F4F2',
        card: '#FFFFFF',
        ink: '#25252A',
        dim: '#62636C',
        line: '#E0E0E3',
        ice: '#E4EAFF',
        brand: '#193ED7',
        button: '#2446EF',
        success: '#097054',
        mint: '#DEF5EB',
        danger: '#AF2941',
        rose: '#FDE5E9',
        warning: '#925009',
        cream: '#FFF0D5',
        bright: '#2144ED'
      }
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12 }
export const grow: ViewStyle = { flex: 1, minWidth: 0 }
// Native text can keep its old line measurements after a live Dynamic Type
// change. Remeasure the text without resetting page state or focused fields.
const PageFontScale = React.createContext(1)
const sizes = {
  body: [16, 23],
  title: [32, 38],
  heading: [22, 28],
  label: [16, 22],
  small: [14, 20],
  caption: [12, 17],
  mono: [13, 20],
  tag: [11, 16]
} as const
export function T({
  children,
  kind = 'body',
  raw = false,
  color,
  style,
  selectable = false,
  maxFontSizeMultiplier,
  lines
}: {
  children: ReactNode
  raw?: boolean
  kind?: keyof typeof sizes
  color?: string
  style?: TextStyle
  selectable?: boolean
  maxFontSizeMultiplier?: number
  lines?: number
}) {
  const c = useColors(),
    [fontSize, lineHeight] = sizes[kind],
    display = kind === 'title' || kind === 'heading'
  return (
    <Text
      key={React.useContext(PageFontScale)}
      selectable={selectable}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      numberOfLines={lines}
      accessibilityRole={display ? 'header' : undefined}
      style={{
        fontFamily: display
          ? 'Display'
          : kind === 'label' || kind === 'tag'
            ? 'Strong'
            : kind === 'mono'
              ? 'Mono'
              : 'Body',
        color: color ?? c.ink,
        fontSize,
        lineHeight,
        letterSpacing: kind === 'tag' ? 1 : display ? -0.55 : -0.12,
        ...style
      }}
    >
      {raw || kind === 'mono'
        ? children
        : React.Children.map(children, child => (typeof child === 'string' ? t(child) : child))}
    </Text>
  )
}
type Action = { onPress: () => void; label: string; disabled?: boolean }
export function Tap({
  onPress,
  label,
  children,
  style,
  disabled,
  selected,
  expanded
}: { children: ReactNode; style?: StyleProp<ViewStyle>; selected?: boolean; expanded?: boolean } & Action) {
  const c = useColors(),
    [focused, focus] = useState(false)
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={t(label)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected, expanded }}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
      style={({ pressed }) => [
        { minHeight: 46, justifyContent: 'center', borderRadius: 12 },
        style,
        focused && { outlineColor: c.brand, outlineWidth: 2 },
        { opacity: disabled ? 0.42 : pressed ? 0.66 : 1 }
      ]}
    >
      {children}
    </Pressable>
  )
}
export function Button({
  icon: Icon,
  label,
  accessibilityLabel,
  onPress,
  disabled,
  secondary = false
}: { icon: LucideIcon; secondary?: boolean; accessibilityLabel?: string } & Action) {
  const c = useColors(),
    color = secondary ? c.ink : '#FFF'
  return (
    <Tap
      {...{ onPress, disabled }}
      label={accessibilityLabel ?? label}
      style={{
        ...row,
        minHeight: 55,
        paddingHorizontal: 13,
        paddingVertical: 13,
        backgroundColor: secondary ? c.card : c.button,
        borderWidth: secondary ? 1 : 0,
        borderColor: c.line,
        borderRadius: 13,
        gap: 9
      }}
    >
      <Icon size={22} color={color} />
      <T kind="label" color={color} style={{ flexShrink: 1, textAlign: 'center' }}>
        {label}
      </T>
    </Tap>
  )
}
export function IconButton({ icon: Icon, label, onPress, disabled }: { icon: LucideIcon } & Action) {
  const c = useColors()
  return (
    <Tap
      label={label}
      onPress={onPress}
      disabled={disabled}
      style={{ width: 46, alignItems: 'center', backgroundColor: c.card, borderRadius: 23 }}
    >
      <Icon color={c.ink} size={21} strokeWidth={1.85} />
    </Tap>
  )
}
export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors()
  return (
    <View
      style={{
        backgroundColor: c.card,
        borderRadius: 20,
        paddingHorizontal: 18,
        paddingVertical: 16,
        gap: 10,
        ...style
      }}
    >
      {children}
    </View>
  )
}
export function Divider() {
  const c = useColors()
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />
}
export function Header({
  title,
  back,
  right,
  leading
}: {
  title: string
  back?: () => void
  right?: ReactNode
  leading?: ReactNode
}) {
  return (
    <View
      style={{
        ...row,
        gap: 10,
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 8,
        width: '100%',
        maxWidth: 620,
        alignSelf: 'center'
      }}
    >
      {leading ??
        (back ? (
          <IconButton icon={ArrowLeft} label="Back" onPress={back} />
        ) : (
          <Image source={require('../assets/passcheck.png')} style={{ height: 37, width: 37, borderRadius: 8 }} />
        ))}
      <T kind="heading" maxFontSizeMultiplier={back ? 1.8 : 1.45} style={{ ...grow, fontSize: 21 }}>
        {title}
      </T>
      {right}
    </View>
  )
}
export function Page({ header, children, footer }: { header: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const c = useColors()
  const { fontScale } = useWindowDimensions()
  const [available, setAvailable] = useState(0)
  const [actionsHeight, setActionsHeight] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  // The keyboard, landscape and large text can leave too little room for a
  // separate action area. Let the buttons scroll after the content in that case.
  const inline = !!footer && available > 0 && (available - actionsHeight < 190 || actionsHeight > available / 2)
  const actions = footer ? (
    <View
      onLayout={e => setActionsHeight(e.nativeEvent.layout.height)}
      style={{
        gap: 10,
        paddingTop: 12,
        paddingBottom: 16,
        marginTop: inline ? 'auto' : 0,
        paddingHorizontal: inline ? 0 : 20,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: !inline && contentHeight > available - actionsHeight + 1 ? c.line : 'transparent'
      }}
    >
      {footer}
    </View>
  ) : null
  const scroll = React.useRef<ScrollView>(null)
  React.useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      const input = TextInput.State.currentlyFocusedInput()
      input?.measureInWindow((_x, y, _w, height) => {
        // Reserve room for the bottom bar and for an inline submit button.
        scroll.current?.getNativeScrollRef()?.measureInWindow((_, top, _width, viewport) => {
          const covered = Math.max(0, endCoordinates.screenY - top - viewport)
          const space = Math.max(covered, footer && !inline ? actionsHeight : 0) + 84
          if (y + height + space <= endCoordinates.screenY) return
          if (input === TextInput.State.currentlyFocusedInput())
            scroll.current?.getScrollResponder()?.scrollResponderScrollNativeHandleToKeyboard(input, top + space, true)
        })
      })
    })
    return () => subscription.remove()
  }, [inline, actionsHeight, !!footer])
  return (
    <PageFontScale.Provider value={fontScale}>
      <KeyboardAvoidingView style={grow} behavior="padding">
        {header}
        <View
          style={{ ...grow, width: '100%', maxWidth: 620, alignSelf: 'center' }}
          onLayout={e => setAvailable(e.nativeEvent.layout.height)}
        >
          <ScrollView
            ref={scroll}
            style={grow}
            contentInsetAdjustmentBehavior="never"
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, height) => setContentHeight(height)}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: inline ? 0 : footer ? 12 : 24,
              gap: 16,
              flexGrow: 1
            }}
          >
            {children}
            {inline && actions}
          </ScrollView>
          {!inline && actions}
        </View>
      </KeyboardAvoidingView>
    </PageFontScale.Provider>
  )
}
export function Fold({
  icon: Icon,
  title,
  rawTitle = false,
  rawSubtitle = false,
  subtitle,
  inlineStatus,
  leading,
  children,
  open = false,
  onToggle,
  color
}: {
  icon: LucideIcon
  title: string
  rawTitle?: boolean
  rawSubtitle?: boolean
  subtitle?: string
  inlineStatus?: boolean
  leading?: ReactNode
  children: ReactNode
  open?: boolean
  onToggle?: (expanded: boolean) => void
  color?: string
}) {
  const c = useColors(),
    { width, fontScale } = useWindowDimensions(),
    compact = inlineStatus && fontScale <= 1.15 && width >= 374,
    [show, set] = useState(open),
    Chevron = show ? ChevronDown : ChevronRight
  return (
    <View>
      <Tap
        label={(rawTitle ? title : t(title)) + (subtitle ? ', ' + (rawSubtitle ? subtitle : t(subtitle)) : '')}
        expanded={show}
        onPress={() => {
          set(!show)
          onToggle?.(!show)
        }}
        style={{ ...row, minHeight: 53, paddingVertical: 8 }}
      >
        {leading ?? <Icon size={21} color={color ?? c.dim} strokeWidth={1.85} />}
        <View style={grow}>
          <T raw={rawTitle} kind="label">
            {title}
          </T>
          {subtitle && !compact && (
            <T raw={rawSubtitle} kind="small" color={color ?? c.dim}>
              {subtitle}
            </T>
          )}
        </View>
        {compact && subtitle && (
          <T raw={rawSubtitle} kind="small" color={color ?? c.dim}>
            {subtitle}
          </T>
        )}
        <Chevron size={19} color={c.dim} />
      </Tap>
      {show && <View style={{ gap: 10, paddingBottom: 14, paddingTop: 5 }}>{children}</View>}
    </View>
  )
}
export function CopyButton({
  label,
  value,
  confirmation = 'Copied',
  compact = false
}: {
  label: string
  value: string
  confirmation?: string
  compact?: boolean
}) {
  const c = useColors()
  const [copied, setCopied] = useState(false)
  const Icon = copied ? Check : Copy
  useEffect(() => {
    if (!copied) return
    const reset = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(reset)
  }, [copied])
  const copy = async () => {
    try {
      if (!(await Clipboard.setStringAsync(value))) throw Error()
      setCopied(true)
      AccessibilityInfo.announceForAccessibility(confirmation)
    } catch {
      Alert.alert('Could not copy', 'Select the text to copy it manually.')
    }
  }
  if (!compact) return <Button secondary icon={Icon} label={copied ? confirmation : label} onPress={copy} />
  return (
    <Tap label={label} style={{ width: 46, alignItems: 'center' }} onPress={copy}>
      <Icon size={18} color={copied ? c.success : c.dim} />
    </Tap>
  )
}
export function Value({ label, value, copy = false }: { label: string; value: string; copy?: boolean }) {
  const c = useColors()
  return (
    <View style={{ ...row, justifyContent: 'space-between' }}>
      <View style={grow}>
        <T kind="caption" color={c.dim}>
          {label}
        </T>
        <T raw selectable kind={copy ? 'mono' : 'body'}>
          {value}
        </T>
      </View>
      {copy && <CopyButton compact label={'Copy ' + label} value={value} />}
    </View>
  )
}
export function stamp(iso: string, dateOnly = false) {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return 'Date unavailable'
  return d.toLocaleString(language() === 'en' ? 'en-GB' : language(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(!dateOnly ? { hour: '2-digit', minute: '2-digit' } : {})
  })
}
export function ProductImage({ size = 72 }: { size?: number }) {
  return (
    <Image
      source={require('../assets/hearth.webp')}
      style={{ width: size, height: size, borderRadius: 14, backgroundColor: '#F3F3F7' }}
    />
  )
}
