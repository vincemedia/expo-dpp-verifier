import qr from 'qrcode-generator'
import { SAMPLE, SIGNED_SAMPLE, parseInput } from './identity'
import type { Result } from './verify'
export function passportCode(r: Pick<Result, 'network' | 'subject'>) {
  if (r.network !== 'main' || !/^https:\/\/[!-~]{1,300}$/.test(r.subject)) return
  try {
    if (parseInput(r.subject).exact !== r.subject) return
    const url = r.subject === SIGNED_SAMPLE ? SAMPLE : r.subject
    const code = qr(0, 'M')
    code.addData(url, 'Byte')
    code.make()
    const n = code.getModuleCount()
    let path = ''
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) if (code.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'
    return { url, path, size: n + 8 }
  } catch {
    return
  }
}
