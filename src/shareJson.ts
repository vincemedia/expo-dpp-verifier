import { Alert, Share } from 'react-native'
import * as Sharing from 'expo-sharing'
import { File, Paths } from 'expo-file-system'
export async function shareJson(contents: string) {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      await Share.share({ message: contents })
      return
    }
    const file = new File(Paths.cache, 'Passcheck-' + Date.now() + '.json')
    file.create()
    file.write(contents)
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Share verification report'
    })
  } catch {
    Alert.alert('Could not share the report', 'Try again or check your device’s sharing settings.')
  }
}
