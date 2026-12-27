import type { DatabaseSync } from 'node:sqlite'
import type { Db } from 'mongodb'

// Auxiliary data never goes in the wallet or a signed passport.
export function records(local?: DatabaseSync, mongo?: Db) {
  local?.exec('CREATE TABLE IF NOT EXISTS studio (id TEXT PRIMARY KEY, value TEXT NOT NULL)')
  const collection = mongo?.collection<{ _id: string; value: string }>('passcheck_studio')
  return {
    async get<T>(id: string): Promise<T | undefined> {
      const row = local
        ? local.prepare('SELECT value FROM studio WHERE id=?').get(id)
        : await collection!.findOne({ _id: id })
      if (row) return JSON.parse(String(row.value))
    },
    async save(id: string, data: unknown, once = false) {
      const value = JSON.stringify(data)
      if (local) {
        const insert = once ? 'INSERT OR IGNORE' : 'INSERT OR REPLACE'
        local.prepare(insert + ' INTO studio VALUES (?,?)').run(id, value)
      } else {
        await collection!.updateOne({ _id: id }, once ? { $setOnInsert: { value } } : { $set: { value } }, {
          upsert: true
        })
      }
    },
    async list<T>(group: 'batch' | 'check'): Promise<T[]> {
      const prefix = group + ':'
      const rows = local
        ? local.prepare('SELECT value FROM studio WHERE id LIKE ?').all(prefix + '%')
        : await collection!.find({ _id: { $regex: '^' + prefix } }).toArray()
      return rows.map(row => JSON.parse(String(row.value)))
    }
  }
}
