import { scanFromURLAsync } from 'expo-camera'
import { File, Paths } from 'expo-file-system'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { InputError, photoPassport } from './identity'

export async function choosePassportPhoto() {
  const selection = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
  if (selection.canceled) return
  const { uri, width, height } = selection.assets[0]!
  const file = new File(uri)
  // Only process a local copy made by the picker. Never fetch a remote image or delete the original.
  if (!file.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/'))
    throw new InputError('Choose an image saved on this device.')
  try {
    if (width * height > 25000000)
      throw new InputError('This image is too large. Crop it around the QR code and try again.')
    return photoPassport(await scanFromURLAsync(file.uri, ['qr']))
  } finally {
    try {
      if (file.exists) file.delete()
    } catch {
      /* The system can also evict this temporary file. */
    }
  }
}
