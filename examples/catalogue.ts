import { connector } from '../issuer/adapter.mts'

type StockRow = {
  reference: string
  serial: string
  name: string
  category: string
  material: string
  careNote: string
}

// Explicit public fields only. Never copy a whole internal row into the passport.
export function draftBatch(stock: StockRow[]) {
  return stock.map(({ reference, serial, name, category, material, careNote }) => ({
    reference,
    serial,
    name,
    category,
    material,
    careNote,
    manufacturer: 'Example workshop',
    manufacturerContact: 'demo@example.org'
  }))
}

export async function stageDrafts(token: string, batchId: string, stock: StockRow[], port = 4178) {
  return connector(token, port).stage(batchId, draftBatch(stock))
}
