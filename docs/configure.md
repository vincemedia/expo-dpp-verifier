# Adapt Passcheck to your organisation

[All guides](README.md) · [Integration examples](../examples/README.md) · [Trust model](verification.md#trust-model)

Start with one independently identified public label. Test your assumptions about the subject, authority and data format before adding a service link or a brand.

## 1. Match your labels to signed passport IDs

First obtain a known item’s **printed URL, exact signed passport ID, network and expected history** from your issuing team. Compare the ID your reader resolves with that expected ID before testing a whole catalogue.

| Input | Reader behaviour |
| --- | --- |
| `https://id.example.org/01/09522156492290` | Model. The same record can cover every unit of a product. |
| `https://id.example.org/01/09522156492290/10/LOT7` | Batch. Compare the lot printed on the label. |
| `https://id.example.org/01/09522156492290/10/LOT7/21/0001` | Item with a batch qualifier. The full signed identifier must match. |
| `https://id.example.org/01/09522156492290/21/792B7797E3D8` | Looks up that exact URL on the selected index. A custom host can work without a code change if this is the signed ID. |
| `01/09522156492290/21/792B7797E3D8` | Looks up the GS1 key. `01` identifies the 14-digit GTIN and `21` the serial. |
| A recognised resolver URL, such as the sample above | Tries the normalised ID first. An empty lookup can fall back to the GS1 key for eligible paths. |
| An opaque public ID, such as `urn:example:passport:42` | Use **Enter link → Advanced options → Use an exact passport ID**. This sends the full ID to the index. |

The model, batch and combined formats use exact lookup after normalisation. A bare code in those formats looks for the bare signed ID. Use the complete URL if that is what the issuer signed. Index and profile coverage varies. Studio currently issues serialised items only.

The printed URL and signed passport ID can use different domains. For example, the [sample label](hearth-10.png) uses `dpp.bsvblockchain.tech`, while the signed subject is `https://dpp.bsvb.net/01/09522156492290/21/792B7797E3D8`. The app queries a configured index without visiting the scanned website.

If your organisation controls a resolver that maps labels to another host, review `parseInput()`, `resolvers` and `bindSubject()` in [identity.ts](../src/identity.ts) together. Allowing a resolver changes which returned subjects the reader accepts. Keep the unique-subject, HTTPS and exact item-key checks for discovery. Add [identity tests](../tests/identity.test.ts) for the intended mapping, a different serial, an unrelated host and two competing matches. Normal entry drops query strings and fragments. Use exact mode when they form part of a public signed ID.

## 2. Configure issuer authority

A publisher can have permission to publish a record while the business behind the issuing key remains unknown. Your organisation supplies the issuer trust decision. The starter includes **no grants**.

**From Studio** open a live passport, run its public checks and save **Request issuer review → Save review request**. From your verifier checkout, preview the proposed grant.

```sh
npm run issuer:review -- Review-SERIAL.json
```

This sends the exact identifier to the configured public services. It checks the network, subject, first transaction, issuing key, history and latest state. The file cannot supply trust rules. Independently verify the business name, key and authority for that item. If approved, run the following command using values from your independent records.

```sh
npm run issuer:review -- Review-SERIAL.json --apply \
  --confirm-name "$VERIFIED_BUSINESS" --confirm-key "$VERIFIED_PUBLIC_KEY"
git diff -- src/issuer-directory.json
```

This adds an exact-item grant to the fork. Review the diff, rebuild, and recheck the label. An incomplete history, revoked key, conflicting issuer or retired passport blocks this workflow. No key is approved by default. For a manually maintained directory or environment-based policy, use the steps below.

1. Independently confirm the issuer’s identity, the network, the exact signed subject and the public key authorised to issue the first record. A key copied from the record under review would allow self-approval.
2. Edit the empty [issuer directory](../src/issuer-directory.json) in your fork or set `EXPO_PUBLIC_ISSUER_DIRECTORY` in the verifier’s Expo build environment. Both JSON arrays are combined. Replace the illustrative fields below before use. The key placeholder is intentionally invalid.
3. Rebuild the app and check **Full evidence report → Issuer authority**. Test a valid grant, a different key and a different network. Remove or rotate grants through an updated build and recheck saved reports.

```dotenv
EXPO_PUBLIC_ISSUER_DIRECTORY='[{"network":"test","subject":"https://id.example.org/01/09522156492290/21/792B7797E3D8","name":"Example Manufacturer","key":"<approved-compressed-public-key>"}]'
```

[`issuerFor()`](../src/trust.ts) matches the network and either an exact signed subject or an exact HTTPS origin and GTIN. A product grant covers only `/01/<GTIN>/21/<serial>` with one Studio-compatible serial. Confirm the whole product allocation before granting this wider scope. For example, a directory can list a new key and revoke a previous key.

```json
[
  { "network": "test", "origin": "https://id.example.org", "gtin": "09522156492290", "name": "Example Manufacturer", "key": "<approved-compressed-public-key>" },
  { "network": "test", "key": "<revoked-compressed-public-key>", "revoked": true }
]
```

Replace the placeholders with public keys of 66 lowercase hexadecimal characters beginning with `02` or `03`. Overlapping grants must name the same issuer. A missing grant leaves authority unknown. A different key from the approved set fails the check. A revocation denies **every** passport issued by that key on the specified network, including earlier passports, even when its grant has been removed. For routine rotation, keep old grants for valid historical records. Distribute the updated directory and rerun checks. Cached reports retain their original results. Node-based checks also read the environment variable from the shell.

**Everything in this setting is public**, including item IDs. Keep private keys, provider credentials and customer data out of the bundle. For a larger catalogue, configure [signed issuer directories](integration.md#signed-issuer-directories) with pinned public keys, version floors and expiry.

## 3. Support your product profiles

The starter pins `@bsv/dpp-protocol` and `@bsv/dpp-profiles` to `0.3.0-beta.14` and `@bsv/sdk` to `4.1.2`. The current public validators cover `general@1` and `general@2`. Inspect the installed profile IDs after an upgrade.

```sh
node --input-type=module -e "import { SUPPORTED_PROFILE_IDS } from '@bsv/dpp-profiles'; console.log(SUPPORTED_PROFILE_IDS)"
```

Review the [profile specification](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/profiles.md), update the pinned dependencies and regenerate the validators. Add valid, invalid and unsupported payload cases to [protocol.test.ts](../tests/protocol.test.ts). An unavailable schema remains unknown. A payload that violates a supported schema fails validation.

Separately, update `product()` in [verify.ts](../src/verify.ts) for fields and units you want to display. Preserve the distinction between an issuer’s reported values and what the reader verified. A schema validates the structure of a claim.

## 4. Choose your evidence sources

The [default adapters](../src/sources.ts) use `dpp-overlay.bsvb.net` on mainnet and `dpp-overlay-testnet.bsvb.net` on testnet. **Enter link → Advanced options** selects the network. The built-in sample always uses mainnet.

To integrate your own services, implement [`Connections`](../src/sources.ts) and pass your adapter factory as `createVerifier({ connect })`. [Protocol tests](../tests/protocol.test.ts) show a fixture-backed adapter. Its stubbed header checks are for tests only.

| Adapter | Contract to preserve |
| --- | --- |
| `lookup` | The default sends `POST /lookup` with service `ls_dpp` and a query containing `passportId` or `gs1Key`. Return `outputs` with transaction evidence in BEEF format (`beef` byte arrays) and the corresponding `outputIndex`. The reader accepts up to 100 distinct entries in one history. |
| `policy` | Fetch the signed publisher policy chain from `GET /publisher-policy`. Pin the correct operator identity keys independently for each network. |
| `chainTracker` | Compare the proof root with a trusted header root at the requested block height. Record source coverage when available. |
| `observer` | Check the exact latest transaction and output for a later spend. Preserve unavailable and conflicting observations. |
| `copy`, optional `copies` | Return independent transaction hex by ID. Batch responses can arrive out of order. Missing bytes must stay unknown. |

For a compatible replica, configure HTTPS origins at build time. Set only the services you operate or explicitly trust. Omit an override to keep the default network index. No backup is enabled by default.

```dotenv
EXPO_PUBLIC_DPP_MAIN_INDEX=https://index.example.org
EXPO_PUBLIC_DPP_MAIN_BACKUP=https://replica.example.org
EXPO_PUBLIC_DPP_TEST_INDEX=https://test-index.example.org
EXPO_PUBLIC_DPP_TEST_BACKUP=https://test-replica.example.org
```

The reader retries a transport failure, HTTP 408, short 429 or server error once per index request. A configured replica handles the retry. An empty successful lookup, malformed evidence or a long retry delay never triggers a second provider. Operator keys remain pinned per network. The report records which service supplied the records and policy. A saved report from a custom origin can be reopened while that origin remains configured. This setting does not replace the header, spend or transaction-copy services.

Update `sources[network]` as well as the adapter when changing providers. The report uses that configuration for the index address and offline replay uses its pinned operator keys. Review explorer links, privacy disclosures and [source tests](../tests/sources.test.ts) at the same time.

## 5. Brand the app and connect your product pages

| Change | Files to update |
| --- | --- |
| App name, slug, scheme, bundle ID, Android package, icons and permission text | [app.json](../app.json), [assets](../assets), [standalone tests](../tests/standalone.test.ts), [Maestro app IDs](../e2e) and the [iOS workspace and scheme in CI](../.github/workflows/check.yml) |
| Colours, typography, illustrations and translated copy | [ui.tsx](../src/ui.tsx), [ProductArt.tsx](../src/ProductArt.tsx), [EmptyArt.tsx](../src/EmptyArt.tsx), [strings.ts](../src/strings.ts) |
| Quick Scan labels, icons, colours and actions | [Shared labels](../plugins/quick-scan/index.js), [iOS widget](../plugins/quick-scan/apple/QuickScan.swift), [iOS action](../plugins/quick-scan/apple/QuickScanIntent.swift), [Android resources](../plugins/quick-scan/droid/res) and [Android actions](../plugins/quick-scan/droid/QuickScan.kt) |
| Entry, progress, evidence and sharing | [Start.tsx](../src/Start.tsx), [Checking.tsx](../src/Checking.tsx), [Report.tsx](../src/Report.tsx), [findings.ts](../src/findings.ts), [ShareCard.tsx](../src/ShareCard.tsx) |
| History retention, deletion and offline replay | [App.tsx](../App.tsx), [history.ts](../src/history.ts), [Offline.tsx](../src/Offline.tsx) |

Use [HTTPS association files](integration.md#browser-and-https-labels) for a branded label domain. A product page can also offer an **Open in Passcheck** link. Build it from a public passport URL.

```ts
const passport = 'https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8'
const href = 'passcheck://check?link=' + encodeURIComponent(passport)
```

This prefills the form for review, keeps the selected network and cannot enable exact mode. The app and Quick Scan use the scheme in [app.json](../app.json). When changing it, update the [Studio handoff](../issuer/server.mts) and the [link](../e2e/links.yaml) and [scanner](../e2e/quick-scan.yaml) flows, then rebuild both apps. Keep a stable HTTPS passport ID on printed labels so other readers can use them.

<details>
<summary>Test the product page handoff on a device</summary>

Use the sample app identifiers below or replace them with your own. Choose the command for your target and confirm that the form opens without starting a lookup.

```sh
LINK='passcheck://check?link=https%3A%2F%2Fdpp.bsvblockchain.tech%2Fpassport%2F01%2F09522156492290%2F21%2F792B7797E3D8'

# Android
adb shell am start -a android.intent.action.VIEW -d "$LINK" com.vincemedia.dppverifier

# iOS with one booted simulator
xcrun simctl openurl booted "$LINK"
```

</details>
