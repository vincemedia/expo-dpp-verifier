# Check a claim, a file or an earlier version

A manufacturer says a bag is made of canvas. Passcheck can show when that value appeared, which key signed the record and whether it changed later. Establishing what the bag is actually made of requires separate evidence.

## Try it on a phone

1. Check Hearth 10. Open **Product details** and expand **Public fields**. A value marked **v1** has stayed the same since the first record in the supplied history. Its source is the corresponding entry in **Product journey**.
2. Open **Product journey → Passport issued → Verify version 1**. Passcheck checks the signed history up to that entry on this device. The result warns about later entries. The main report still covers the full history.
3. Expand a later entry. The arrows let you compare it against any earlier entry. A repair can add a new event without changing any public product fields.
4. Choose **Record and author → Technical details** for the public key and transaction reference. **Share history up to this version** exports that part of the history. Tell the recipient which version you sent. A file alone cannot establish that it is the newest version.

<img src="screenshots/verify-version.png" width="270" alt="The first record’s signatures and links match, and Passcheck warns that later entries exist.">

## Try it in a browser

Open the [demo](https://vincemedia.github.io/expo-dpp-verifier/), check the sample and choose **View full report**. **What was verified?** separates the recorded values, issuer status and block evidence. **Product journey** includes a link for each live version. The link carries the exact transaction ID and output in a URL fragment. The recipient chooses **Check history**. If the requested output is missing, the check stops. When later entries exist the link opens the requested entry and labels the full report.

## Check a shared file

Use the [four example files, expected results and integration guide](proofs/README.md) to test an import. The phone compares an imported file with recent history for the same passport and network. A matching QR, a matching file and a current public record answer separate questions.

In **Product journey → Record and author**, the author supplies the event time. Passcheck displays the approximate block timestamp only when inclusion passes and both header sources agree on height, root, block hash and timestamp. The device supplies the check time. A block timestamp cannot establish when a physical event took place.

## Choose which product details matter

Expand **Product information** in Product details on a phone or under What was verified on the web. Edit [product-information.json](../src/product-information.json) in a fork, or pass your own profile map to the core helper. The default list uses `*`. An exact profile and version replace that list.

```ts
const checklist = productInformation(versions(result).at(-1), {
  'general@2': [
    { label: 'Maker', fields: ['manufacturer', 'manufacturerName'] },
    { label: 'Repair guide', fields: ['repairInstructions'] }
  ]
})
```

Fields in a row are alternatives. Empty values count as missing, while zero and false count as supplied. A restricted file fingerprint says nothing about its contents. This checklist has no effect on issuer trust, schema validation or the verification decision.

## See what tampering looks like

On a phone open **Enter link**. On web open **Check your own passport**. Choose **Try a BRC-280 transfer hold → Try changing the evidence**. Both experiments operate on a copy of the bundled Testnet bicycle.

- **Change the frame material** edits a signed record. The reader detects that its signature no longer matches.
- **Hide the transfer hold** removes an entry. The shorter branch could look plausible, but its inventory differs from the independently approved one. Detecting an omitted final entry requires an independent reference.
- For a physical mismatch, go back to Hearth 10 and try the example with a different printed serial. A copied QR can still point to a valid record.

## Check an encrypted file

The BSVA v1/v2 **Restricted file** control appears only for records with an owner-file fingerprint. Select the original encrypted bytes, up to 6 MB, provided through your organisation’s authorised channel. Passcheck compares the file with the fingerprint in the selected record using the BSVA SDK. An exported PDF, a decrypted document or a newly encrypted copy can have a different fingerprint. A match does not establish access rights, prove the file contents or overrule a failed history check. The comparison stays local and is excluded from reports.

[BRC-280 snapshots](brc-280.md) use a separate protocol. Their public fields show the last accepted version and the first record in which the current value appeared. Their protected digest and recipient receipts have their own rules. The owner-file picker and historical prefix exports apply to the v1/v2 reader.

## Integrate the TypeScript core

The [core package](integration.md) exports these helpers. Use a reader result with its public evidence bundle. Older saved reports can lose their bundle when device storage is limited. Recheck the label if the original bytes are unavailable.

```ts
import {
  createVerifier, versions, fieldEvidence, versionChanges,
  replayVersion, versionProof, ownerFileMatch
} from '@passcheck/verifier-core'

const reader = createVerifier()
const result = await reader.verify(label)
const rows = versions(result)
const latest = rows.length - 1
if (latest < 0) throw new Error('Public evidence unavailable')

const values = fieldEvidence(rows, latest)
const changes = latest > 0 ? versionChanges(rows[0]!, rows[latest]!) : []
const first = await replayVersion(result, 0, new AbortController().signal)
const portable = versionProof(result, 0)
```

Indices start at zero in code. The UI starts at version 1. Each field includes its source outpoint and the version when its current value last changed. Display values are abbreviated. Compare or archive original evidence bytes for exact values. If an authorised user provides a ciphertext as a Uint8Array, call `ownerFileMatch(result, latest, ciphertext)` only when the selected row has an `ownerHash`.

## Read Studio’s public endpoints

For live v1/v2 items, replace `$ITEM` with the full Studio label URL ending in `/01/{gtin}/21/{serial}`. Keep the public host separate from the local operator API. Do not send an operator token to these routes.

| Request | Response |
| --- | --- |
| `GET $ITEM` | Manufacturer’s HTML page and links to previous versions |
| `GET $ITEM` with `Accept: application/ld+json` | A Schema.org Product description with a versioned DigitalDocument reference |
| `GET $ITEM/history` | Version numbers, signed output references, dates, operations and proof publication status |
| `GET $ITEM/proof` | A downloadable passcheck-1 evidence bundle when the entire prefix has published block proofs |

Append `?version=1` to select the first version. Without a version the service uses the latest journal entry. Historical pages keep the current retirement warning. The issuer page and JSON-LD are discovery aids. Recheck the signed bytes in a verifier before making a decision.

Drafts do not get public pages. An unfinished write or pending proof returns HTTP 409 for the proof request. Malformed versions return 400, unknown versions 404, oversized downloads 413. The reader accepts up to 100 entries and 6 MB by default. Offline checks cannot refresh publisher permissions, network confirmation, public transaction copies or spend status. See the [trust model](verification.md#trust-model).

### Distinguish pending publication from a failed check

Set `EXPO_PUBLIC_STUDIO_ORIGIN=https://passports.example.com` at build time to enable issuer notices for matching Studio item URLs. For a separate web host, configure Studio’s `PUBLIC_VERIFIER_ORIGIN` to the reader’s HTTPS origin. Leave the first variable unset for independent public verification without any issuer requests.

An unfinished write returns `PUBLICATION_PENDING`. An accepted record awaiting its complete proof returns `BLOCK_PROOF_PENDING` from history. Both pending proof downloads return 409 with a 60-second retry hint. When the prefix is ready, history reports `PROOF_AVAILABLE`. The reader exposes the earlier published version only if its transaction and output match the checked history. A publication notice can lower confidence. The reader still requires independent checks for a positive result. An outage alone never means an update is pending.

## Repeat the checks

After `npm ci`, run `npm test` and [Studio’s tests](../issuer/README.md#try-it-locally). CI runs the browser tests before publishing the demo and on pull requests. To repeat them locally, install Python, Playwright 1.58.0, Chromium and WebKit. They intercept requests locally and fail on unexpected network access.

```sh
npm run build:web -- --pages
python3 tests/browser-evidence.py
```

With a built app installed and Maestro available, run the following against an English device. The second flow uses the live Hearth 10 services.

```sh
maestro test tests/mobile/changed-evidence.yaml
maestro test tests/mobile/check-version.yaml
```
