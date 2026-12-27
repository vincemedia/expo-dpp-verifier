// One instance per verifier and evidence adapter. Only raw, previously
// corroborated historical bytes are reusable. Never cache a verdict or tip.
export class CopyCache {
  private entries = new Map<string, { hex: string; until: number }>()
  constructor(private ttl = 300000) {
    if (!Number.isSafeInteger(ttl) || ttl < 0 || ttl > 3600000) throw RangeError('Invalid copy cache lifetime')
  }
  get(key: string) {
    const row = this.entries.get(key)
    if (!row) return
    this.entries.delete(key)
    if (row.until <= Date.now()) return
    this.entries.set(key, row)
    return row.hex
  }
  remember(key: string, hex: string) {
    if (!this.ttl || hex.length > 64000) return
    this.entries.delete(key)
    if (this.entries.size >= 128) this.entries.delete(this.entries.keys().next().value!)
    this.entries.set(key, { hex, until: Date.now() + this.ttl })
  }
  clear() {
    this.entries.clear()
  }
}
