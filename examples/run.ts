import { createVerifier, SAMPLE, SIGNED_SAMPLE } from '../packages/verifier-core'
import { verificationLink } from './product-page'
import { inspectDelivery } from './receiving'
import { draftBatch, stageDrafts } from './catalogue'
async function main() {
  const example = process.argv[2]
  if (example === 'product') {
    console.log(verificationLink('https://vincemedia.github.io/expo-dpp-verifier/', SAMPLE, 'main'))
  } else if (example === 'receiving') {
    const client = createVerifier()
    const { result, ...decision } = await inspectDelivery(client, {
      network: 'main',
      scannedLink: SAMPLE,
      expectedSubject: SIGNED_SAMPLE,
      printedCode: '792B7797E3D9'
    })
    console.log(decision)
  } else if (example === 'catalogue') {
    const stock = ['0001', '0002'].map(serial => ({
      serial,
      reference: '223456789',
      name: 'Field jacket',
      category: 'Clothing',
      material: 'Cotton',
      careNote: 'Wash cold',
      internalBin: 'R14',
      cost: 'private'
    }))
    if (process.argv[3] !== '--stage') return console.log(draftBatch(stock))
    const token = process.env.DPP_INTEGRATION_TOKEN
    if (!token) throw Error('Set the local Studio connector token first.')
    await stageDrafts(token, 'jacket-demo-1', stock)
    console.log('Open jacket-demo-1 in Studio to review both rows.')
  } else throw Error('Choose product, receiving or catalogue.')
}
main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
