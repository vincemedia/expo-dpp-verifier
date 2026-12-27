import React, { useState } from 'react'
import { View, Keyboard } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker'
import { Camera, Image as Photo } from 'lucide-react-native'
import { Button, T, Tap, useColors, row } from './ui'
import { readPickerCopy } from './photo'
import { serialCandidates } from './serial'

const reader = requireOptionalNativeModule<{ lines(uri: string): Promise<string[]> }>('LabelReader')
export function SerialReader({ fill }: { fill: (value: string) => void }) {
  const c = useColors()
  const [busy, setBusy] = useState(false)
  const [choices, setChoices] = useState<string[]>([])
  const [message, setMessage] = useState('')
  if (!reader) return null
  const choose = (value: string) => {
    fill(value)
    setChoices([])
    setMessage('Check the text against the label before comparing.')
  }
  const read = async (camera: boolean) => {
    if (busy) return
    Keyboard.dismiss()
    setBusy(true)
    setChoices([])
    setMessage('')
    try {
      if (camera && !(await requestCameraPermissionsAsync()).granted) {
        setMessage('Camera unavailable. Choose a photo or type the serial.')
        return
      }
      const pick = camera ? launchCameraAsync : launchImageLibraryAsync
      const result = await pick({ mediaTypes: ['images'], quality: 1 })
      if (result.canceled) return
      const lines = await readPickerCopy(result.assets[0]!, uri => reader.lines(uri))
      const candidates = serialCandidates(lines)
      if (!candidates.length) setMessage('Try a closer photo of the serial or type it below.')
      else if (candidates.length === 1) choose(candidates[0]!)
      else {
        setChoices(candidates)
        setMessage('Which number is on the label?')
      }
    } catch {
      setMessage(
        camera
          ? 'Camera unavailable. Choose a photo or type the serial.'
          : 'Try a closer photo of the serial or type it below.'
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <View style={{ ...row, flexWrap: 'wrap', gap: 8 }}>
        <View style={{ flexGrow: 1, flexBasis: 120 }}>
          <Button
            secondary
            disabled={busy}
            icon={Camera}
            label={busy ? 'Reading…' : 'Scan serial'}
            onPress={() => read(true)}
          />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 110 }}>
          <Button secondary disabled={busy} icon={Photo} label="Use photo" onPress={() => read(false)} />
        </View>
      </View>
      {message && (
        <View accessibilityLiveRegion="polite">
          <T kind="small" color={c.dim}>
            {message}
          </T>
        </View>
      )}
      {choices.map(value => (
        <Tap key={value} label={value} onPress={() => choose(value)} style={{ backgroundColor: c.ice, padding: 12 }}>
          <T kind="mono" color={c.brand}>
            {value}
          </T>
        </Tap>
      ))}
    </>
  )
}
