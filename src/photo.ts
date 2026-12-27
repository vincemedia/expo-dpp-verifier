import { scanFromURLAsync } from 'expo-camera'
import { File, Paths } from 'expo-file-system'
import { launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker'
import { InputError, photoPassport } from './identity'

export async function choosePassportPhoto() {
  const selection = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
  if (selection.canceled) return
  return readPickerCopy(selection.assets[0]!, async uri => photoPassport(await scanFromURLAsync(uri, ['qr'])))
}

export async function readPickerCopy<T>({ uri, width, height }: ImagePickerAsset, read: (uri: string) => Promise<T>) {
  const file = new File(uri)
  // Only process a local copy made by the picker. Never fetch a remote image or delete the original.
  if (!file.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/'))
    throw new InputError('Choose an image saved on this device.')
  try {
    if (width * height > 25000000)
      throw new InputError('This image is too large. Crop it around the QR code and try again.')
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new InputError('Reading took too long. Crop the photo around the code or paste the link.')),
          15000
        )
      })
      return await Promise.race([read(file.uri), timeout])
    } finally {
      clearTimeout(timer)
    }
  } finally {
    try {
      if (file.exists) file.delete()
    } catch {
      /* The system can also evict this temporary file. */
    }
  }
}
