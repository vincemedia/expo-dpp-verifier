import { View, Text, Pressable, useColorScheme } from 'react-native'
import { guidance, type Comparison, type Purpose, type Result } from '@passcheck/verifier-core'
export function VerificationSummary({
  result,
  purpose = 'purchase',
  comparison,
  saved = false,
  onEvidence
}: {
  result: Result
  purpose?: Purpose
  comparison?: Comparison
  saved?: boolean
  onEvidence?: () => void
}) {
  const dark = useColorScheme() === 'dark'
  const color = dark ? '#f4f7ff' : '#14213b'
  const decision = guidance(result, purpose, comparison, saved)
  return (
    <View style={{ backgroundColor: dark ? '#162234' : '#f1f5fb', padding: 20, borderRadius: 18, gap: 8 }}>
      <Text style={{ color }}>
        {[result.sample ? 'Sample' : '', result.network === 'test' ? 'Testnet' : '', saved ? 'Saved' : '', result.name]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Text
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={{ color, fontSize: 21, fontWeight: '700' }}
      >
        {decision.title}
      </Text>
      <Text style={{ color, fontSize: 16 }}>{decision.advice}</Text>
      <Text style={{ color }}>Checked {result.report.checkedAt} · A copied label can also match.</Text>
      {onEvidence && (
        <Pressable accessibilityRole="button" onPress={onEvidence} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color, fontWeight: '700' }}>View evidence →</Text>
        </Pressable>
      )}
    </View>
  )
}
