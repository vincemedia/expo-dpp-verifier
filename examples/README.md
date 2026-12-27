# Three ways to add verification to an existing business

[All guides](../docs/README.md) · [Integration API](../docs/integration.md) · [Live reader](https://vincemedia.github.io/expo-dpp-verifier/)

Run these examples from the repository root with Node 24 after `npm ci`. The examples import the same TypeScript core as Passcheck. In another project, install the [local npm package](../docs/integration.md#typescript) and change the core import to `@passcheck/verifier-core`.

## 1. Add a check to a product page

**Scenario** · A customer wants to check the history on a manufacturer's product page. Keep the existing page and add a single link.

```sh
npm run example -- product
```

Open the printed URL. The public reader should show the prefilled Hearth 10 passport. Choose **Check history**. Loading the page alone should make no calls to the index. The host can still see the page request.

[verificationLink](product-page.ts) builds the URL for your template. It normalises the public label and removes private query parameters and fragments. The label cannot choose which verifier to open.

```ts
import { verificationLink } from './product-page'

const button = document.createElement('a')
button.href = verificationLink('https://vincemedia.github.io/expo-dpp-verifier/',
  'https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8', 'main')
button.textContent = 'Check this product’s history'
document.body.append(button)
```

Replace the example reader with [your own HTTPS deployment](../docs/integration.md#browser-and-https-labels) and use the issuer's public label and network. Keep the signed ID stable when changing the product page. If a link uses a private session token, ask the issuer for a public identifier first.

## 2. Hold a delivery for review

**Scenario** · The signed ID on a delivery matches the purchase order. The printed serial ends in 9 while the passport serial ends in 8.

```sh
npm run example -- receiving
```

[inspectDelivery](receiving.ts) performs a live check, compares the returned subject with an independently supplied purchase order ID and compares the serial or batch locally. With the reference record available, expect `ordered: true`, `history: 'passed'`, `comparison: 'mismatch'` and `next: 'hold'`.

Change the last digit to 8 in [the example inputs](run.ts). The label should match, but the sample remains on hold. It is a fictional product with unconfirmed issuer authority and an unchecked format. No stock movement is written.

In a warehouse, fetch the expected subject from the order system and capture the printed code separately. Treat rejected requests as a hold. Re-evaluate the [policy](../src/policies.ts) on your own system before any stock change. Even a passing decision still calls for quantity and condition checks. Do not treat a customer's downloaded report as permission to receive goods.

## 3. Stage a catalogue import for an operator

**Scenario** · Two jackets share one model and have different serials. Stock location and cost belong in the ERP. Only selected public attributes belong in a passport.

```sh
npm run example -- catalogue
```

The [mapping](catalogue.ts) prints two fictional public rows. Check that `0001` and `0002` retain their leading zeros and the internal bin and cost are absent. This preview makes no requests.

To stage the rows locally, use an isolated draft workspace with live publishing disabled. Set the same dedicated `DPP_INTEGRATION_TOKEN` of at least 32 characters in both terminals using your local secret manager. Keep it out of the web and mobile builds.

```sh
# Terminal one, from the repository root
npm run issuer:setup
npm run issuer
```

Confirm Studio says **Draft mode**. In the second terminal run the following command.

```sh
npm run example -- catalogue --stage
```

Open **Import & review batches → jacket-demo-1** in Studio. Repeat the command with identical rows to see that there is still one batch. Review the fields before creating drafts. A changed payload requires a new batch ID. The connector can stage rows and read events. It cannot sign or approve publication.

Continue with the [local draft exercise](../issuer/README.md#try-it-locally). For live use, supply licensed product identifiers and the organisation's own business configuration, remove the fictional manufacturer fields, and follow the [integration contract](../issuer/INTEGRATIONS.md). Keep photographs, customer names, receipts and private service notes out of public updates.

## Check the examples

`npm test` exercises [link construction and field selection](../tests/examples.test.ts) and [receiving decisions](../tests/protocol.test.ts) offline. After Studio setup, `npm run issuer:test` exercises [repeated staging](../issuer/tests/batches.test.mts) against an in-memory draft workspace and confirms that no item was issued.
