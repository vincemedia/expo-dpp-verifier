<div align="center">

<img src="assets/passcheck.png" width="72" alt="">

# BSVA Digital Product Passport verifier starter

**Verify in a browser, embed the TypeScript verifier or build your own iOS and Android app with Expo.**

[Apache-2.0 code](LICENSE) · [BSVA verification draft](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md) · [Example app](docs/reader-guide.md)

[Quickstart](#quickstart) · [Quick Scan](#quick-scan) · [Integrate the verifier](#integrate-the-verifier) · [Adapt it to your organisation](#adapt-it-to-your-organisation) · [Trust model](#trust-model) · [Release checklist](#release-checklist)

</div>

**Why** — A QR code links to a product’s history. How do you know the records haven’t changed since they were signed?

**What** — Passcheck verifies the records in a Digital Product Passport (DPP) and shows which checks passed, failed or lacked evidence.

**Who it’s for** — Developers implementing the BSV Association (BSVA) working draft can fork this open-source app or reuse the [TypeScript verifier](src/verify.ts) to help customers and staff check products across a catalogue.

**How** — Open a product link in the browser, scan a QR code, choose a photo or paste a link. The reader [checks signed records](#how-verification-works) against public blockchain data. Compare the batch or serial with the label when available. No account or wallet required.

**Limitations** — Live checks need internet access. A copied QR code can lead to a valid record. Passing checks don’t prove authenticity, ownership, the truth of product claims or regulatory compliance. Your organisation decides [which issuers to trust](#2-configure-issuer-authority).

<table>
<tr>
<td width="33%" align="center"><a href="docs/media/passcheck.mp4"><img src="docs/media/passcheck.gif" width="230" alt="Animated preview of the Passcheck explainer"></a></td>
<td width="33%" align="center"><img src="docs/screenshots/verified.png" width="230" alt="Example passport with five passing history checks, an unconfirmed issuer and a serial comparison button"></td>
<td width="33%" align="center"><img src="docs/screenshots/unchecked.png" width="230" alt="Evidence report explaining why issuer authority is unknown"></td>
</tr>
<tr><td align="center"><a href="docs/media/passcheck.mp4">Watch the 64-second demo</a></td><td align="center">Compare the serial on the item</td><td align="center">See what remains unchecked</td></tr>
</table>

[Reader guide and screenshots](docs/reader-guide.md) · [English captions](docs/media/passcheck.vtt) · [Silent tour](docs/media/passcheck-quick.mp4) · [Film source](film/README.md)

| If you want to… | Start here |
| --- | --- |
| Let a customer verify without installing an app | [Build the browser reader and configure HTTPS links](docs/integration.md#browser-and-https-labels) |
| Use an existing site, POS or service app | [Install core, React or native components](docs/integration.md#choose-a-surface) |
| Try a workflow with customers or staff | [Run a small adoption pilot](docs/adoption.md) |
| Evaluate the verifier without a phone | [Run the offline tests and one live check](#quickstart) |
| Try a real label on iOS or Android | [Run the mobile app](#run-the-mobile-app) |
| Open the scanner in one tap | [Set up Quick Scan](#quick-scan) |
| Check a label from your own catalogue | [Match the label to the signed ID](#1-match-your-labels-to-signed-passport-ids) |
| Decide which issuers your organisation recognises | [Configure issuer authority](#2-configure-issuer-authority) |
| Build a branded app | [Change the app identity and interface](#5-brand-the-app-and-connect-your-product-pages) |
| Create test records or issue passports | [Explore the separate Studio project](#optional-issuer-studio) |

## Quickstart

Install **Node.js 24** and npm. The reader needs no API key or backend of your own. The first two checks run without a mobile SDK or public blockchain service.

```sh
git clone https://github.com/vincemedia/expo-dpp-verifier.git
cd expo-dpp-verifier
npm ci
npm run check
npm test
```

`npm ci` runs [the profile compiler](scripts/profiles.mjs). If you disabled install scripts, run `node scripts/profiles.mjs` before starting the reader. The generated `src/validators.js` is intentionally excluded from Git.

### Try the browser reader

Run `npm run build:web` and serve the contents of `dist/web` at the root of your static host. Choose **Try Hearth 10 sample**. The browser checks the history directly and can download a report. A product link can [prefill the reader](docs/integration.md#browser-and-https-labels) without installing Passcheck. Studio draft QR codes still need the mobile app.

### Verify the reference passport

```sh
npm run test:live
```

This runs the phone’s [verification function](src/verify.ts) against a [sample passport](https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8) for a fictional product with three public records on BSV mainnet. The test checks the signed identifier, product name, entry count and five required history checks. No transaction is submitted.

| Expected diagnostic | How to interpret it |
| --- | --- |
| `3 entries` | The sample contains the original passport record and two updates. Other products can have different histories. |
| `overall passed` | The history meets the reader’s [default policy](#how-verification-works) |
| `issuerAuthority unknown` | The starter ships without an approved issuer directory |
| `schema unknown` | The installed validators cannot establish schema coverage for this history |

**Try your own product.** Set `PUBLIC_MAINNET_URL` to a public mainnet passport URL from your catalogue, then run the same check.

```sh
npm run test:live -- "$PUBLIC_MAINNET_URL"
```

With a custom URL, the command prints findings and skips the sample-specific assertions. Inspect `overall` and the individual findings even if the command exits successfully. See [label matching](#1-match-your-labels-to-signed-passport-ids) if the lookup returns no record.

### Run the mobile app

Choose one target after the [root install](#quickstart). The first build generates native projects from [app.json](app.json). Quick Scan and serial recognition require a native build.

| Target | Local requirements | Command |
| --- | --- | --- |
| Android | JDK 17, Android Studio, Android SDK 36, a running emulator or connected phone | `npm run android` |
| iOS | macOS, Xcode, CocoaPods, a simulator or signed device | `npm run ios` |

Append `-- --device` to choose a target. Use `npm start` for subsequent JavaScript changes with the development build installed.

Tap **Try the Hearth 10 sample** to check the reference passport using its signed ID. To test how the reader resolves a printed label, choose **Use photo** with the [sample QR](docs/hearth-10.png) or paste this URL under **Enter link**.

```text
https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8
```

Expect **History checks passed · 5 / 5** alongside **Issuer unconfirmed**. The starter has no approved issuer for this item. Tap the score to [inspect the five checks](docs/screenshots/history-checks.png). Choose **Compare serial numbers → Try a mismatch** to see how the advice changes while the evidence stays the same.

<details>
<summary>Updating an existing checkout or maintaining native projects</summary>

If your checkout already has generated native projects, run `npx expo prebuild` after pulling changes to native dependencies, plugins or app configuration. Rebuild the app for your target. Keep customisations in the configuration and plugins so future prebuilds can reproduce them.

If you maintain the native projects by hand, review the [permissions](app.json), [Quick Scan plugin](plugins/quick-scan) and [label reader](modules/label-reader) before regenerating anything. The label reader uses Apple Vision and bundled Android ML Kit. Manual serial comparison works without it.

</details>

## Quick Scan

Quick Scan opens the passport scanner in one tap. The shortcuts display no product data and schedule no background lookups. If the camera is unavailable, tap **Choose a photo or screenshot** or **Paste or type a link**.

Open the installed app once, then add **Passcheck → Quick Scan** from the system widget picker.

<table>
<tr>
<th width="50%">iPhone · 2 × 2</th>
<th width="50%">Android · 1 × 1</th>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/quick-scan-ios.png" width="210" alt="Small blue Quick Scan widget in the iPhone widget picker"></td>
<td align="center"><img src="docs/screenshots/quick-scan-android.png" width="210" alt="Single-cell Quick Scan widget in the Android widget picker"></td>
</tr>
<tr>
<td valign="top">Add the small Home Screen widget or the circular Lock Screen widget. On iOS 18 and later, you can also add a control to Control Center or the Lock Screen.</td>
<td valign="top">Add the Home Screen widget or the Quick Settings tile. The same widget works on devices that support lock screen widgets.</td>
</tr>
</table>

[How to add the shortcuts](docs/reader-guide.md#scan-from-your-phones-home-screen) · [Native implementation](plugins/quick-scan) · [Device QA](docs/qa.md#quick-scan)

<details>
<summary>Configure Quick Scan in a fork</summary>

The [Expo plugin](plugins/quick-scan/index.js) reads the URL scheme, Android package and iOS bundle ID from [app.json](app.json). It generates the Android widget and tile, creates the iOS WidgetKit extension and declares the extension for EAS. After changing identifiers or the scheme, regenerate the native projects and rebuild.

- **iOS devices** — Provision the app and its extension. For example, `org.example.verifier` needs a second identifier, `org.example.verifier.QuickScan`.
- **iOS Simulator** — Keep Xcode signing enabled. The [CI build](.github/workflows/check.yml) uses `CODE_SIGN_IDENTITY="-"` so Control Center can identify the extension.
- **Android** — The [widget and tile](plugins/quick-scan/droid/QuickScan.kt) launch the app’s main activity. The widget requests one launcher cell and no scheduled updates.

</details>

<details>
<summary>Test the scanner shortcut on a simulator or device</summary>

With one target connected, run the command for its platform. Substitute your fork’s scheme and Android package if you changed them.

```sh
# iOS Simulator
xcrun simctl openurl booted passcheck://scan

# Android
adb shell am start -a android.intent.action.VIEW -d passcheck://scan com.vincemedia.dppverifier
```

The scanner should open directly. Back should return home. The [Maestro flow](e2e/quick-scan.yaml) exercises a cold start and a second launch from manual entry. Also tap the installed widget to test the native integration.

The [route handler](src/links.ts) accepts only the exact `passcheck://scan` URL. Query strings, fragments and extra paths are rejected. To prefill a passport for review, use the [product page handoff](#5-brand-the-app-and-connect-your-product-pages).

</details>

## Integrate the verifier

Run `npm run test:packages` to build three local npm packages and test core from a clean TypeScript project. [Installation examples](docs/integration.md) cover Node, React, React Native and browser deployment. The same [client](src/client.ts) drives the Expo reader. Run this example from the checkout to try warehouse receiving.

```sh
npx tsx -e "import { createVerifier, receivingPolicy, SAMPLE, outcome } from './packages/verifier-core'
createVerifier().verify(SAMPLE).then(result => console.log({
  history: outcome(result),
  receiving: receivingPolicy.evaluate(result)
}))"
```

Expect a passing history and a receiving decision of `review`. The fictional sample cannot authorise a delivery. Your organisation still needs to match the delivery to its order and decide what physical inspection is required.

- **Choose a workflow.** [Six policies](docs/integration.md#configure-the-decision) cover purchasing, second-hand sales, receiving, repair, recycling and evidence review. **Checking for** changes the advice on an open report. Use [product actions](docs/integration.md#connect-product-services) to offer manuals, warranty, recall, repair, parts, care and recycling services on approved domains.
- **Control a request.** Pass `{ network, signal, progress }` to `client.verify(link, options)`. Cancel on navigation. Treat provisional product details as unverified. Only a resolved report contains findings.
- **Handle errors.** [InputError and EvidenceError](src/identity.ts) cover unsupported input and unusable evidence. [NotFound and SourceError](src/sources.ts) cover empty lookups and service errors. An unavailable source can also leave a finding unknown.
- **Recheck.** Use `client.verify(previous.requested, { network: previous.network, exact: previous.exact, previous })`. It rejects changed or missing earlier outpoints. New scans start independently. A client keeps up to 128 previously corroborated historical copies in memory for five minutes. It always requests the latest copy and reruns the protocol, policy, header and spend checks. Use `cacheMs: 0` to disable reuse or `client.clearCache()` to clear it. The mobile limit stays at 100 entries. The standalone client accepts 1–500 entries and a configurable timeout up to five minutes. Public source limits still apply.
- **Measure before rollout.** Run `npm run benchmark` for cold and repeat preview and completion timings. [Pilot checklist](docs/adoption.md) includes catalogue matching, device timing and customer comprehension.

## Adapt it to your organisation

### 1. Match your labels to signed passport IDs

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

The printed URL and signed passport ID can use different domains. For example, the [sample label](docs/hearth-10.png) uses `dpp.bsvblockchain.tech`, while the signed subject is `https://dpp.bsvb.net/01/09522156492290/21/792B7797E3D8`. The app queries a configured index without visiting the scanned website.

If your organisation controls a resolver that maps labels to another host, review `parseInput()`, `resolvers` and `bindSubject()` in [identity.ts](src/identity.ts) together. Allowing a resolver changes which returned subjects the reader accepts. Keep the unique-subject, HTTPS and exact item-key checks for discovery. Add [identity tests](tests/identity.test.ts) for the intended mapping, a different serial, an unrelated host and two competing matches. Normal entry drops query strings and fragments. Use exact mode when they form part of a public signed ID.

### 2. Configure issuer authority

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
2. Edit the empty [issuer directory](src/issuer-directory.json) in your fork or set `EXPO_PUBLIC_ISSUER_DIRECTORY` in the verifier’s Expo build environment. Both JSON arrays are combined. Replace the illustrative fields below before use. The key placeholder is intentionally invalid.
3. Rebuild the app and check **Full evidence report → Issuer authority**. Test a valid grant, a different key and a different network. Remove or rotate grants through an updated build and recheck saved reports.

```dotenv
EXPO_PUBLIC_ISSUER_DIRECTORY='[{"network":"test","subject":"https://id.example.org/01/09522156492290/21/792B7797E3D8","name":"Example Manufacturer","key":"<approved-compressed-public-key>"}]'
```

[`issuerFor()`](src/trust.ts) matches the network and either an exact signed subject or an exact HTTPS origin and GTIN. A product grant covers only `/01/<GTIN>/21/<serial>` with one Studio-compatible serial. Confirm the whole product allocation before granting this wider scope. For example, a directory can list a new key and revoke a previous key.

```json
[
  { "network": "test", "origin": "https://id.example.org", "gtin": "09522156492290", "name": "Example Manufacturer", "key": "<approved-compressed-public-key>" },
  { "network": "test", "key": "<revoked-compressed-public-key>", "revoked": true }
]
```

Replace the placeholders with public keys of 66 lowercase hexadecimal characters beginning with `02` or `03`. Overlapping grants must name the same issuer. A missing grant leaves authority unknown. A different key from the approved set fails the check. A revocation denies **every** passport issued by that key on the specified network, including earlier passports, even when its grant has been removed. For routine rotation, keep old grants for valid historical records. Distribute the updated directory and rerun checks. Cached reports retain their original results. Node-based checks also read the environment variable from the shell.

**Everything in this setting is public**, including item IDs. Keep private keys, provider credentials and customer data out of the bundle. For a larger catalogue, configure [signed issuer directories](docs/integration.md#signed-issuer-directories) with pinned public keys, version floors and expiry.

### 3. Support your product profiles

The starter pins `@bsv/dpp-protocol` and `@bsv/dpp-profiles` to `0.3.0-beta.14` and `@bsv/sdk` to `4.1.2`. The current public validators cover `general@1` and `general@2`. Inspect the installed profile IDs after an upgrade.

```sh
node --input-type=module -e "import { SUPPORTED_PROFILE_IDS } from '@bsv/dpp-profiles'; console.log(SUPPORTED_PROFILE_IDS)"
```

Review the [profile specification](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/profiles.md), update the pinned dependencies and regenerate the validators. Add valid, invalid and unsupported payload cases to [protocol.test.ts](tests/protocol.test.ts). An unavailable schema remains unknown. A payload that violates a supported schema fails validation.

Separately, update `product()` in [verify.ts](src/verify.ts) for fields and units you want to display. Preserve the distinction between an issuer’s reported values and what the reader verified. A schema validates the structure of a claim.

### 4. Choose your evidence sources

The [default adapters](src/sources.ts) use `dpp-overlay.bsvb.net` on mainnet and `dpp-overlay-testnet.bsvb.net` on testnet. **Enter link → Advanced options** selects the network. The built-in sample always uses mainnet.

To integrate your own services, implement [`Connections`](src/sources.ts) and pass it as the fifth argument to `verify()`. [Protocol tests](tests/protocol.test.ts) show a fixture-backed adapter. Its stubbed header checks are for tests only.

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

Update `sources[network]` as well as the adapter when changing providers. The report uses that configuration for the index address and offline replay uses its pinned operator keys. Review explorer links, privacy disclosures and [source tests](tests/sources.test.ts) at the same time.

### 5. Brand the app and connect your product pages

| Change | Files to update |
| --- | --- |
| App name, slug, scheme, bundle ID, Android package, icons and permission text | [app.json](app.json), [assets](assets), [standalone tests](tests/standalone.test.ts), [Maestro app IDs](e2e) and the [iOS workspace and scheme in CI](.github/workflows/check.yml) |
| Colours, typography, illustrations and translated copy | [ui.tsx](src/ui.tsx), [ProductArt.tsx](src/ProductArt.tsx), [EmptyArt.tsx](src/EmptyArt.tsx), [strings.ts](src/strings.ts) |
| Quick Scan labels, icons, colours and actions | [Shared labels](plugins/quick-scan/index.js), [iOS widget](plugins/quick-scan/apple/QuickScan.swift), [iOS action](plugins/quick-scan/apple/QuickScanIntent.swift), [Android resources](plugins/quick-scan/droid/res) and [Android actions](plugins/quick-scan/droid/QuickScan.kt) |
| Entry, progress, evidence and sharing | [Start.tsx](src/Start.tsx), [Checking.tsx](src/Checking.tsx), [Report.tsx](src/Report.tsx), [findings.ts](src/findings.ts), [ShareCard.tsx](src/ShareCard.tsx) |
| History retention, deletion and offline replay | [App.tsx](App.tsx), [history.ts](src/history.ts), [Offline.tsx](src/Offline.tsx) |

Use [HTTPS association files](docs/integration.md#browser-and-https-labels) for a branded label domain. A product page can also offer an **Open in Passcheck** link. Build it from a public passport URL.

```ts
const passport = 'https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8'
const href = 'passcheck://check?link=' + encodeURIComponent(passport)
```

This prefills the form for review, keeps the selected network and cannot enable exact mode. The app and Quick Scan use the scheme in [app.json](app.json). When changing it, update the [Studio handoff](issuer/server.mts) and the [link](e2e/links.yaml) and [scanner](e2e/quick-scan.yaml) flows, then rebuild both apps. Keep a stable HTTPS passport ID on printed labels so other readers can use them.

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

## How verification works

The reader implements the public token-history path for record versions 1 and 2 of the [BSVA working draft at `515820c`](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md). The starter’s five history checks are an application policy.

The reader decodes the index’s transaction evidence, binds it to the requested item and reconstructs one ordered history. It calls `verifyPassportEvidence()` with the expected subject, policy, validators and public evidence sources. The [BSVA verification contract](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md) reports individual findings. Keep those findings visible when you customise the summary.

| History check | Code | Evidence |
| --- | --- | --- |
| Author signatures | `actorSignatures` | Each entry’s signature and author key |
| Publisher permission | `publisherSignatures` | Publisher countersignatures and the signed policy in force at the recorded time |
| History links | `linkage` | The relationship between consecutive passport transactions |
| Block inclusion | `inclusion` | Merkle proofs checked against block header roots |
| Transaction copies | `copies` | A separate Passcheck comparison of transaction bytes against WhatsOnChain |

Four of these come from the **16 protocol findings**. Use `statusOf(result, 'copies')` for the additional comparison. Preserve all four finding states — `pass`, `fail`, `unknown` and `not-applicable`.

[`outcome()`](src/verify.ts) evaluates these rules in order.

1. **Failed** if any protocol finding or copy comparison fails.
2. **Review** if the latest observation is `superseded` or `conflicting`.
3. **Partial** if any history check, `recordEncoding` or `subjectBinding` has yet to pass.
4. **Passed** otherwise. An unknown latest state or a retired passport can still have a passing history.

The on-screen headline comes from the [selected policy](src/policies.ts) and [consumer assessment](src/assessment.ts). It combines the history outcome with the issuer, lifecycle, latest update, format and a voluntary label comparison. A mismatch changes the advice and sharing preview immediately. It never rewrites the protocol findings or saves the entered number. A match cannot override a revoked issuer or retired passport. History filters refer to the recorded checks. A saved report has no active label comparison.

Adapt [productNotes()](src/productUse.ts) to your service process. A repair enquiry includes a serial when present. The resale note leaves that field out. Review each message before using the system share sheet. Neither flow submits a claim or transfers ownership.

The mobile reader does not retrieve separate credential, claim, anchor or private acceptance packages. [BSVA conformance requirements](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/conformance.md) cover more than this integration. Select and test the requirements applicable to your deployment.

## Trust model

- **Installed app.** Users rely on the distributed code, operator keys and issuer directory. The reader has no signing keys, wallet grants or payment path. It never submits transactions or decides payment finality.
- **Network.** WhatsOnChain supplies transaction copies, spend observations and block headers. Chaintracks supplies a second header source. One valid source can cover an outage. Disagreement fails inclusion. A zero-confirmation entry lacks the required block proof. The phone does not validate the full header chain or model miner collusion.
- **Freshness.** A spend lookup without a match requires a matching tip transaction copy before Passcheck reports no newer entry found. An index can still omit records. A successful check describes what the reader observed at that time.
- **Privacy.** The index sees the public identifier or GS1 key. Other providers receive transaction references or heights. Photos are processed locally. [History](src/history.ts) stores up to 20 reports in unencrypted app storage, subject to size limits. Review [PRIVACY.md](PRIVACY.md) before deployment.
- **Offline use.** A saved report is a dated snapshot. [`replayEvidence()`](src/verify.ts) recomputes local findings from a `passcheck-1` evidence bundle. The file supplies its own subject. Compare it with the original label. Inclusion, independent copies and current spend status require live sources. Use the evidence export for replay. The JSON report export contains the findings for inspection.

## Test your implementation

| Command | What it establishes |
| --- | --- |
| `npm run check` | TypeScript consistency across the app and tests |
| `npm test` | Offline regression tests, including the [20 BSVA evidence vectors](tests/fixtures/evidence-v2.json), identifier binding, damaged records, rechecks, grants and provider failures |
| `npm run test:live` | Assertions against the public mainnet sample |
| `npm run test:live -- "$PUBLIC_MAINNET_URL"` | Diagnostics for your mainnet URL. With a positional argument the sample assertions are skipped. Inspect `overall` even if the command exits successfully. |
| `PASSCHECK_TESTNET_PASSPORT="$PUBLIC_TESTNET_URL" npm run test:live` | Adds a testnet check that requires all five checks and a passing history. The mainnet sample still runs. |
| `maestro test e2e/sample.yaml` | End-to-end sample and evidence flow on an installed standalone build |
| `maestro test e2e/quick-scan.yaml` | Scanner routing and Back navigation from a stopped app and from manual entry |

Set the URL variables to published, supported public links before using them. The [live harness](tests/live.ts) runs separately from [CI](.github/workflows/check.yml). Run live lookups serially to avoid competing for the anonymous explorer quota.

| Symptom | First thing to check |
| --- | --- |
| Quick Scan missing from the picker | Install a [native build](#run-the-mobile-app) that includes the plugin and open it once. Check the system widget picker again. |
| iOS control appears blank or fails to open | Verify simulator signing or the device extension’s provisioning. See [Quick Scan](#quick-scan). |
| Cannot load `validators.js` | Run `node scripts/profiles.mjs` from the root after installing dependencies. |
| No matching record | Check the network and exact signed subject. Confirm the selected index serves a token history for that ID. |
| Incomplete check | Inspect individual findings and header coverage. Retry after rate limits clear. Keep missing evidence unknown. |
| Check blocked | Inspect duplicate outputs, ambiguous subjects, a changed history prefix or an invalid issuer directory. |
| Live sample passes but your label fails | Compare the signed ID, issuer key, profile version and publisher policy independently. Add the failing case as a sanitised regression fixture. |

## Optional issuer Studio

[Passcheck Studio](issuer/README.md) is a separate, single-business example for creating records. To exercise the reader without publishing, try the [signed draft QR](docs/studio-draft.png) or start the local workspace after the root install.

```sh
npm run issuer:setup
npm run issuer:test
npm run issuer
```

Open [Studio on localhost](http://127.0.0.1:4178) and choose **Try an example**. Use fictional data in this unauthenticated workspace. Follow the five-step practice guide. Scan the draft, compare the six characters from the phone, record an update and scan the new version. The code compares draft versions only. A draft QR contains a signed, unpublished snapshot. It cannot exercise live inclusion or freshness. Public issuance requires a separately managed server wallet, publisher admission and an operator-run testnet rehearsal. Keep all publishing secrets outside the mobile app. See [operator setup and recovery](issuer/README.md#trust-and-recovery).

To try a range of serialised items, use **Import & review batches → Use sample data**. Choose **Map my columns** to adapt a catalogue export and remove unused fields before submitting. Studio also supports lifecycle updates, a verification dashboard and Mainnet label sheets. The [integration guide](issuer/INTEGRATIONS.md) includes the CSV and JSON formats, a [server-side POS and ERP adapter](issuer/adapter.mts) and signed webhooks. All connections are optional. Each live transaction needs operator approval.

## Release checklist

- [ ] Pin the target draft and package versions. Compare your verifier against [upstream evidence vectors](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/fixtures/evidence-v2.json) when upgrading.
- [ ] Document required findings, permitted issuers, retirement handling and what to do when a source is unavailable. Test positive and negative cases against your own labels.
- [ ] Run a published testnet history through the full flow. Use the [mobile QA guide](docs/qa.md) for real camera, accessibility, offline, cancellation and sharing checks.
- [ ] Review provider capacity, data retention, exported identifiers, translations and privacy contact details. Replace the draft privacy policy.
- [ ] Tap Quick Scan on both platforms. Test lock screen access where supported, camera permission denial and the photo fallback.
- [ ] Set your own app identifiers and signing credentials. Follow the [build and release guide](docs/release.md) for internal and store builds.

## Contributing and licences

For a verification change, include a minimal public or fictional fixture, the relevant draft revision, expected individual findings and a regression test. Run `npm run check` and `npm test`. Keep real customer identifiers, keys and private evidence out of issues and fixtures.

The starter code uses the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [PATENTS](PATENTS). The Expo foundation was adapted from [BSV Browser](https://github.com/bsv-blockchain/bsv-browser). The app icon comes from a BSVA demo and the sample artwork from the BSVA DPP reference project. Review the separate [Open BSV asset licence](assets/LICENSE) and [fixture notices](tests/fixtures/NOTICE) before redistributing them.
