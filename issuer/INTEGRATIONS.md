# Connect Studio to your catalogue or POS

Studio can run entirely on its own. For a first integration, keep your private system in charge of stock and orders. Map only public product facts and lifecycle events into Studio. The [Node adapter](adapter.mts) has no third-party imports and can live alongside your existing connector.

## Run a batch in draft mode

1. Follow [local setup](README.md#try-it-locally). Open **Import & review batches → Use sample data → Validate & review**.
2. Expand **Public details** and compare each serial. Choose **Create 3 new drafts** and confirm. Refreshing or restarting is safe. Open the saved batch to continue with the remaining rows.
3. Choose **Check this batch**. Check all visible items or tick a subset. Open one and choose **Add update → Repair**. Enter a public description and review the signed draft. A longer history may need an evidence file instead of a QR.
4. Return to **Checks & labels**. Check times belong to a particular journal tip. A different tip needs a new check. The filters can overlap. A passing history can still have an unconfirmed issuer.

Live workspaces require **Review → Prepare transaction → Approve and publish** for each item. Check the exact identity, network, outputs and fee. Preparing a new product saves its template in the catalogue even if publication is cancelled. An interrupted write must be reconciled in the passport view. Never issue a replacement to resolve a timeout.

### CSV and JSON rows

Batch IDs use 1–64 letters, digits, underscores or hyphens. Use a stable, opaque ID per submission. Repeating an identical submission under the same ID returns the stored batch. Changing its contents requires a new ID. Validation stops before staging if any row fails. Writes after review are individual operations, so completed rows survive a later failure.

Use UTF-8 CSV with a header or an array of objects. Send **all values as strings**, including identifiers with leading zeros. Each request allows 1–100 different GTIN and serial pairs and up to 256 KiB of JSON. Split large imports and preserve serials as text in spreadsheets.

| Purpose | Fields |
| --- | --- |
| New product and serial | `reference,serial,name,category,material,careNote` plus `manufacturer,manufacturerContact` in drafts. Optional `modelIdentifier,guarantee` with guarantee in whole months. Live mode supplies the configured maker and contact. |
| Another serial of a saved product | `gtin,serial` with the full 14-digit GTIN |
| Event on an existing passport | `gtin,serial,kind,note,tip` with the current transaction ID and a public note of up to 240 characters |

Repeat the same product fields for each new serial. Use nine reference digits for draft and Testnet products. Use your allocation for Mainnet. Serial numbers allow 1–20 ASCII letters, digits, dots, underscores or hyphens, excluding `.` and `..`.

```csv
reference,serial,name,category,material,careNote,manufacturer,manufacturerContact
123456789,0001,"Coat, winter",Clothing,Wool,Hand wash,Workshop,hello@example.org
123456789,0002,"Coat, winter",Clothing,Wool,Hand wash,Workshop,hello@example.org
```

Studio records `sale`, `repair`, `refurbishment` and `recycling` as signed BSVA `UPDATE` entries. The optional [event kind](../src/lifecycle.ts) is a Studio convention. A sale leaves control with the issuer. Recycling keeps the record open. Only `retirement` creates a final `RETIRE` entry. Event rows always require individual review. If the tip changes, compare the intervening event before creating a new proposal.

## Server-to-server access

Set `DPP_INTEGRATION_TOKEN` in the Studio process and your connector using a separate random secret of at least 32 characters. Restart Studio. Keep this route on loopback or a private tunnel. Browser requests with an Origin are rejected. Never expose the integration routes through the product page proxy. Live operator authentication uses a different token. Draft mode assumes a trusted local machine.

| Route under `http://127.0.0.1:4178/integrations/v1` | Contract |
| --- | --- |
| `POST /batches` | JSON with `batchId` and either `rows` or `csv`. Returns HTTP 202 with the receipt, never signs or spends. |
| `GET /events` | Full JSON feed of local drafts or accepted publications, ordered within each passport. A publication receipt does not establish block inclusion or label readiness. |

Both routes require `Authorization: Bearer <DPP_INTEGRATION_TOKEN>`. Invalid rows return 400, conflicting IDs and stale events return 409. This draft example assumes the sample batch above has been created.

```sh
curl --fail-with-body http://127.0.0.1:4178/integrations/v1/batches \
  -H "Authorization: Bearer $DPP_INTEGRATION_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"batchId":"stock-42","rows":[{"gtin":"09523217654329","serial":"WK-004"}]}'
```

Alternatively, run this from a Node 24 module next to [adapter.mts](adapter.mts). The example maps a sale of the first sample item in a draft workspace. In production, bind the expected host, network, item and mode to your own inventory record. Persist the original proposal and its tip when retrying.

```ts
import { activity, connector } from './adapter.mts'

const studio = connector(process.env.DPP_INTEGRATION_TOKEN!)
const history = await studio.events()
const last = history.filter((e: any) =>
  e.mode === 'draft' && e.network === 'test' &&
  e.passportId === 'https://draft.passcheck.invalid/01/09523217654329/21/WK-001'
).at(-1)
if (!last || last.op === 'RETIRE') throw Error('Check the current passport first')
await studio.stage('sale-42', [activity({
  productCode: last.gtin, serialNumber: last.serial, previousTxid: last.txid,
  action: 'sale', publicNote: 'Sold in store'
})])
```

Keep customer names, addresses, prices, order references and internal notes in your own system. For new serials, adapt `inventory()`. For lifecycle events, adapt `activity()`. Review batches in Studio before signing anything.

## Optional outbound webhook

Set `DPP_WEBHOOK_URL` to an HTTPS endpoint you control and `DPP_WEBHOOK_SECRET` to a separate high-entropy secret of at least 32 characters. Restart Studio and choose **Import & review batches → Sync events**. The first sync includes earlier events. Changing the destination starts a separate delivery history. No automatic external calls are added to the signing path.

- Each POST contains one event with `version`, `id`, `mode`, `network`, `passportId`, `gtin`, `serial`, `op`, optional `kind`, `txid` and `timestamp`. Product details and event notes stay out of the feed.
- Pass the original bytes, request headers and shared secret to `readWebhook()` in the adapter before processing. It checks `X-Passcheck-Signature` against HMAC-SHA256 of the Unix timestamp, a dot and the raw body. The timestamp comes from `X-Passcheck-Timestamp` and must be within five minutes.
- Check the expected mode, network and host. Use a unique constraint on `event.id` (also `Idempotency-Key`) and store each event durably before responding with 2xx. Acknowledge duplicates. Delivery is at least once when retried.
- One manual sync sends up to 20 events. Redirects, a two-second timeout or a non-2xx response stop delivery. Resolve the cause and run sync again. Studio skips acknowledged events for that destination.

## Printing and operating limits

**Checks & labels → Check & print** runs fresh checks for every selected Mainnet item and compares the journal again before printing. Any blocked item stops the entire sheet. Resolve it or select a smaller set. Print at actual size, check the QR and serial on paper, and test the public page and the phone app. Draft previews and Testnet records are never customer labels.

This starter assumes one writer and a modest catalogue. Batch proposals, last checks and webhook receipts live in the Studio SQLite database or the live MongoDB `passcheck_studio` collection. Include them in backups and define retention before production use. The workspace and event feed currently load full lists. For higher volume, add pagination and a durable delivery worker with your own retry policy. Keep operator approval and the publication budget independent of any integration.
