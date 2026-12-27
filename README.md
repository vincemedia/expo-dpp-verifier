<div align="center">

<img src="assets/passcheck.png" width="82" height="82" alt="">

# Passcheck

### See the history behind a product’s QR code.

<a href="docs/media/passcheck.mp4"><img src="docs/media/passcheck.gif" width="270" alt="Watch Passcheck find the installation date of a Hearth 10 battery and show which parts of its passport could be verified."></a>

**[▶ Watch the 64-second explainer](docs/media/passcheck.mp4)** · [English captions](docs/media/passcheck.vtt) · [24-second silent tour](docs/media/passcheck-quick.mp4)

[Follow the screenshots](#a-tour-of-passcheck) · [Open the sample label](docs/hearth-10.png) · [How we made the film](film/README.md)

[![iOS and Android](https://img.shields.io/badge/iOS_%2B_Android-React_Native-213992?style=flat-square)](app.json)
[![Expo 57](https://img.shields.io/badge/Expo-57-2446EF?style=flat-square)](package.json)
[![BSVA DPP](https://img.shields.io/badge/BSVA_DPP-records_v1_%2B_v2-097054?style=flat-square)](#how-verification-works)
[![Device QA](https://img.shields.io/badge/QA-simulator_results-754381?style=flat-square)](docs/qa.md)

**[First check](#your-first-check) · [Results](#what-the-result-means) · [Run locally](#run-passcheck-locally) · [Questions](#questions-people-ask) · [Technical guide](#how-verification-works)**

</div>

## What is Passcheck?

Imagine you’re looking at a home battery. The label gives you a model and serial number. You want to know when this particular unit was installed, whether it received a firmware update and how much of that story you can check.

Passcheck reads a **digital product passport** on your iPhone or Android phone. It checks the public history, puts the events in order and shows where evidence is missing. You can use it without an account, wallet or payment.

**Issuing passports for a business?** [Passcheck Studio](#issue-a-passport-with-studio) lets one business create records, add updates and prepare customer labels. [Try a signed practice QR](docs/studio-draft.png) on your phone without setting up a publisher.

<table>
<tr>
<td width="33%" valign="top">

**1. Read the label**

Scan a QR code, choose a screenshot or paste the product link. No camera access is needed to use a saved image.

</td>
<td width="33%" valign="top">

**2. Check the history**

See which checks passed. Enter the serial printed on the product to compare it with the passport ID.

</td>
<td width="33%" valign="top">

**3. Inspect the evidence**

Open a service event, inspect the references behind a check or share a short summary or the full JSON report.

</td>
</tr>
</table>

> [!IMPORTANT]
> A copied QR code can lead to a genuine record. **Five passing history checks do not prove that the item in your hands is authentic.** Passcheck also leaves issuer authority, product claims, ownership and legal compliance unverified.

## Your first check

<table>
<tr>
<td width="69%" valign="top">

**Already have Passcheck?** Tap **Hearth 10** under **Try a sample**. On the same phone, you can also save the [sample QR](docs/hearth-10.png), select **Use photo**, review the link and tap **Check passport**.

1. Look for **History checks passed** and **5 of 5 passed · 3 entries**.
2. Open **Compare with the label**. Try `792B7797E3D8`, then change the last digit to see a mismatch. Capital letters, spaces and leading zeros matter.
3. Open **What did we check?** for the five checks or **What can’t this prove?** to see how a copied QR code can still pass.
4. Scroll to **Product journey**. Open the firmware update and tap **View on WhatsOnChain**. Use **Passport output** to locate the record in that transaction.
5. Open **Full evidence report → Not checked → Issuer authority**. Read why a valid signature alone cannot establish the issuer’s authority.

**No app installed yet?** [Build it locally](#run-passcheck-locally) or open the [BSVA web verifier](https://dpp.bsvblockchain.tech/verify) and choose **Try sample** to compare the same public history.

</td>
<td width="31%" align="center" valign="middle">

<a href="docs/hearth-10.png"><img src="docs/hearth-10.png" width="242" alt="Scan this QR code with Passcheck to open the Hearth 10 example on mainnet"></a>

**[Hearth 10](https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8)**<br>
<sub>Historical sample · Mainnet</sub>

</td>
</tr>
</table>

Choose **Enter link** and paste this address to review the product code and serial before checking.

```text
https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8
```

Hearth 10 contains fictional product details in a real public record. The figures below describe the captured check. Public sources and the record can change.

## What the result means

| Result | What happened | What to do next |
| --- | --- | --- |
| **History checks passed** | All five checks passed, the record format was valid and the passport ID matched. | Compare the serial number and open the product journey. |
| **Checks incomplete** | Some required evidence was missing or a service could not supply it. | Open the affected check, then use **Check again** if the problem may be temporary. |
| **Review needed** | The public records disagree or there are signs of a newer update. | Ask the issuer for an up-to-date passport before relying on this one. |
| **Checks failed** | At least one finding failed or a public transaction copy differed. | Open the failed finding. Ask the issuer to explain the discrepancy. |

### Why does the sample say both 5 and 16?

The **five history checks** cover the signatures, permission to publish, order of updates, proof of a public record and matching copies. They explain why Passcheck trusts or questions the history. If a separate check fails, Passcheck shows that issue even when all five history checks pass.

The **[16 evidence findings](docs/screenshots/evidence.png)** cover a wider range of questions from the BSVA working draft. Four of the history checks come from those findings. Passcheck compares transaction copies separately.

| What the sample showed | Count | How to read it |
| --- | ---: | --- |
| Passed | 7 | The available evidence supported each finding. |
| Not checked | 8 | Evidence or a trust policy was missing. This includes issuer authority and the product data. |
| Not applicable | 1 | No external credential was supplied for the credential proof check. |
| Failed | 0 | No examined finding failed in this run. |

## A tour of Passcheck

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screenshots/home-ios.png" alt="Home screen with scan, link, photo and Hearth 10 actions"></td>
<td width="33%" valign="top"><img src="docs/screenshots/enter.png" alt="Manual entry showing the serial number extracted from a pasted GS1 link"></td>
<td width="33%" valign="top"><img src="docs/screenshots/checking.png" alt="Hearth 10 product details appear while the phone checks its history"></td>
</tr>
<tr>
<td valign="top"><strong>Start where you are.</strong> Use the camera, pick a photo, enter an address or try the sample.</td>
<td valign="top"><strong>Check the serial.</strong> Review the number in the link before sending a lookup.</td>
<td valign="top"><strong>Follow the check.</strong> Compare the serial while Passcheck checks the public history. Use the × at the top to cancel.</td>
</tr>
</table>

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screenshots/verified.png" alt="Hearth 10 result with five passing checks and a warning about physical authenticity"></td>
<td width="33%" valign="top"><img src="docs/screenshots/journey.png" alt="Three events from passport issue to installation and a firmware update"></td>
<td width="33%" valign="top"><img src="docs/screenshots/unchecked.png" alt="Filtered evidence report with the reason issuer authority was not checked"></td>
</tr>
<tr>
<td valign="top"><strong>Read the result.</strong> The banner covers the recorded history. Open “What did we check?” to explore the five checks.</td>
<td valign="top"><strong>Trace an event.</strong> Each numbered step opens its operation, author key and transaction details.</td>
<td valign="top"><strong>Explore the gaps.</strong> Filter by status, open a reason and return to your place in the result.</td>
</tr>
</table>

<details>
<summary><strong>Find a saved check, trace the evidence and share a summary</strong></summary>

<table>
<tr>
<td width="33%"><img src="docs/screenshots/history-filter.png" alt="History filtered to passing reports on iPhone"></td>
<td width="33%"><img src="docs/screenshots/event-reference.png" alt="The passport issue transaction under Author signatures"></td>
<td width="33%"><img src="docs/screenshots/summary-preview.png" alt="The exact plain text of a saved Hearth 10 check before sharing"></td>
</tr>
</table>

Open **History** from the home screen. Search by product name, serial, GTIN, network or part of a transaction ID. Try `Hearth E3D8`. The counts above the list show which results match your search. Choose **Passed**, **Failed**, **Incomplete** or **Review needed** to narrow the list. Only available results appear. Returning from a report keeps both the search and your selection.

On the entry screen, a matching report on the selected network is available offline. A saved report shows its original check time. **Check again** starts a fresh lookup and highlights new journey entries.

To trace a check, open **What did we check? → Digital signatures** and choose **1 · Passport issued**. The event shows the original reference, passport output and block height when available. Tap the copy icon to copy the reference or **View on WhatsOnChain** to open the transaction on the report’s network. Unmatched references remain available as plain text.

Tap the share icon in the header or open **Preview text summary** to see exactly what **Copy summary** and **Share text summary** include. The text gives the product name, time, network, results and limits. It omits the passport URL, serial field and transaction IDs. For a technical export, open **Share the full report → Share JSON report**. This includes all findings, public identifiers, journey entries, recorded product details and observation times. Filters only change what you see on screen.

</details>

<details>
<summary><strong>Saved results and dark mode</strong></summary>

<table>
<tr>
<td width="33%"><img src="docs/screenshots/saved.png" alt="Saved result showing its timestamp and Check again action"></td>
<td width="33%"><img src="docs/screenshots/dark-home.png" alt="Android home using the phone’s dark theme"></td>
<td width="33%"><img src="docs/screenshots/dark-result.png" alt="iPhone result in dark mode after checking the Hearth 10 sample"></td>
</tr>
</table>

The app follows the phone’s light or dark appearance. It also responds to the system text size.

</details>

## When you check again

On a repeat scan, Passcheck can show matching **saved details** immediately, with the time of the earlier check. When a matching history arrives, the preview switches to the details reported in that passport. A result appears only after verification finishes. If a service is slow, you can stop the refresh and open the dated report.

The reader requests the publisher policy while finding the passport. It groups up to 20 transaction copies per request, checks each against its own transaction ID and bytes, and reuses the latest copy within that check. Each new check requests fresh public evidence. The sample button starts with the known signed ID. Scanning another issuer’s label still uses the original identifier and network rules.

Pin up to five products from their results. They stay at the top of History. **Check again** compares the signed history with the earlier one. A new entry appears in the journey. **What changed?** shows previous and current values when product details, findings or the last observed status change. A different first entry or truncated history blocks the recheck.

**No newer entry found** means the lookup found no evidence of a later update at that time. A retired passport can still have an intact history. Ask for the current passport before relying on a retired one.

### Choose what to share

| Option | What the recipient gets |
| --- | --- |
| Text | The summary shown before sharing. A product name can itself include an identifier. |
| Image | A dated card. Supported Mainnet links include a QR code with the public item ID. Check the destination first. |
| JSON report | A readable snapshot of the findings and identifiers. It carries no independent signature. |
| Evidence file | The transaction evidence and any supplied publisher policy for repeating local checks. This file may disclose additional public data. |

<div align="center">
<img src="docs/screenshots/share-card.png" width="290" alt="Passcheck image shared from a saved Hearth 10 sample with the check time, QR code and limits">
</div>

### Repeat a check offline

1. Open a saved result and select **Check saved evidence offline**. If the file was shared with you, choose **Enter link → Open an evidence file** and pick the evidence JSON under 6 MB.
2. Compare the ID shown with the original label. The file supplies its own ID. Passcheck derives the findings again using the installed rules and public operator keys.
3. Go online to check block inclusion, public copies, newer activity and current policy. An offline replay leaves History unchanged.

Older reports and large records may lack replay data. Storage favours keeping the dated report over its attached evidence. A live recheck can obtain another copy.

The main consumer screens follow the phone’s English, Dutch, German, French or Spanish locale. English is the fallback. Some detailed guidance, technical findings and exports remain in English. Product data keeps its source language.

## Issue a passport with Studio

![Passcheck Studio catalogue and the three steps from product to label](docs/screenshots/studio.png)

From the repository root with Node 24, run the following commands. Skip the first line if you've already installed the mobile dependencies.

```sh
npm ci
npm run issuer:setup
npm run issuer
```

1. Open [Studio on this computer](http://127.0.0.1:4178). Choose **Try an example** and save the Harbour travel satchel.
2. Enter a serial such as `HK-0071`. Review the product and select **Create signed draft**.
3. Use **Scan QR code** in Passcheck or save the PNG and choose **Use photo**. Compare the name, serial, materials and care instructions.
4. Add a repair note. Check the new history, then retire the sample. For longer histories, export **Evidence file** and open it under **Enter link** on the phone.

Draft mode keeps fictional products on this computer. The QR contains an unpublished snapshot and will not pick up later events. A production label uses a stable HTTPS link that the phone checks against public records.

**Public issuance requires onboarding.** Read the [operator guide](issuer/README.md) before connecting a publisher, funding a wallet or printing labels. This release covers single-business general products. Live issuance still needs a funded Testnet rehearsal.

## Run Passcheck locally

The standalone Expo reader runs independently of Studio. It needs no local server, wallet or secrets. The Hearth 10 sample needs internet access to the public services listed below.

### 1. Prepare one platform

| Target | Local tools | Camera testing |
| --- | --- | --- |
| Android | Node.js 24, npm, JDK 17, Android Studio with SDK 36, a running emulator or a connected device | Use a real camera or configure the emulator’s virtual rear camera. |
| iOS | Node.js 24, npm, macOS, Xcode, CocoaPods and a booted simulator or signed phone | A simulator without a rear camera offers manual entry. Use a phone to scan a physical label. |

### 2. Install the project

```sh
git clone https://github.com/vincemedia/expo-dpp-verifier.git
cd expo-dpp-verifier
npm ci
```

### 3. Start the app

Run the command for your target. Expo generates the native project from [app.json](app.json) and launches a local development build.

```sh
npm run android
```

```sh
npm run ios
```

Select **Hearth 10** to [run the first check](#your-first-check). For subsequent JavaScript changes, use `npm start` with the installed development build. Rebuild the native app after changing native dependencies or configuration.

<details>
<summary><strong>Choose a specific emulator or simulator</strong></summary>

```sh
adb devices
npm run android -- --device
```

```sh
xcrun simctl list devices available
npm run ios -- --device
```

Choose the target from Expo’s device list. If you have more than one device running, pass its identifier to Maestro when running the [mobile QA flows](docs/qa.md).

</details>

<details>
<summary><strong>Open the sample from another app</strong></summary>

The `passcheck://check?link=` scheme accepts one URL-encoded passport link. Passcheck removes query parameters and fragments from the supplied link, fills in the form for review and waits for confirmation. Opening another supported link replaces the current entry and keeps the selected network. A deep link cannot enable exact-ID mode.

```sh
LINK='passcheck://check?link=https%3A%2F%2Fdpp.bsvblockchain.tech%2Fpassport%2F01%2F09522156492290%2F21%2F792B7797E3D8'

# Android
adb shell am start -a android.intent.action.VIEW -d "$LINK" com.vincemedia.dppverifier

# iOS with one booted simulator
xcrun simctl openurl booted "$LINK"
```

</details>

## Questions people ask

<details>
<summary><strong>Can I scan any product QR code?</strong></summary>

Passcheck reads supported public passports on the BSV Association indexes. A QR that points to a shop, menu or ordinary web page may have no passport. Passcheck does not open the scanned website. Unsupported QR text stays on the device.

For a GS1 Digital Link, supply a 14-digit product code and a serial number. A bare path such as `01/09522156492290/21/792B7797E3D8` also works. If an issuer gave you a different public identifier, choose **Enter link → Advanced options → Use an exact passport ID**. This mode sends the identifier you enter to the selected index. Keep private information out of it.

</details>

<details>
<summary><strong>Why are the scanned link and signed ID different?</strong></summary>

A product page can display a record stored under another identifier. On Hearth 10 the page starts with `dpp.bsvblockchain.tech/passport/`. The signed ID starts with `dpp.bsvb.net/`. Each carries the same product code and serial. Open **Product details** to compare them.

The reader only tries this lookup for recognised resolver paths or a bare item key. The returned ID must use HTTPS and a [recognised resolver](src/identity.ts). If the issuer uses a different host, enter their full signed ID. A matching serial alone cannot establish that two records belong to the same item.

</details>

<details>
<summary><strong>What happens when I tap “Check again”?</strong></summary>

Passcheck looks up the signed ID on the original network and checks the evidence again. The result shows how many entries were added and flags changes in the history checks. If an earlier transaction or output changes or disappears, Passcheck blocks the update and keeps your previous report. A fresh scan starts an independent check.

When a check is incomplete for the same sequence of transactions and outputs, a previous passing, failed or review result stays in History. The screen still shows the new incomplete result. A new failure, warning about a later spend or change in the supplied history is never hidden by this rule.

</details>

<details>
<summary><strong>What if I see “No passport found” or “Can’t reach the records”?</strong></summary>

| Message | Next step |
| --- | --- |
| No passport found | Check the serial and the network. A public index can omit records. Ask the issuer for the exact ID. |
| Can’t reach the records | Restore connectivity and tap **Try again**. If available, open the dated saved report in the meantime. |
| Check blocked | Passcheck could not safely bind or read the supplied records. Check the original label and ask the issuer to review the ID or history. |
| Scan interrupted | Fit one code inside the frame or paste the link. If camera access was denied, use the device settings to grant it. |

</details>

<details>
<summary><strong>Can I use a test passport?</strong></summary>

Yes. Open **Advanced options** in the entry form or under **?** and choose **Testnet**. The home screen will show **Test mode is on**. The Hearth 10 shortcut always uses mainnet. Results on different networks are kept separately.

</details>

<details>
<summary><strong>Who can see my scans?</strong></summary>

Passcheck reads QR codes on your device. It does not upload photos or save camera frames. It discards the temporary picker copy after reading it. For a saved image the lookup waits for your confirmation. If the photo has several codes, crop it to one code. Keep the image under 25 megapixels.

The selected public index receives the passport ID or item key. WhatsOnChain receives block heights and transaction references. Chaintracks receives block heights. All three services can see your network address. Opening a transaction in your browser sends its public ID to the explorer on the report’s network.

The serial you type for comparison stays on this screen and is excluded from saved and shared reports. The serial in the public passport ID remains part of the report. An exact match helps rule out a mix-up. It cannot detect a copied label and does not change the five history checks.

Passcheck keeps up to 20 recent reports in local, unencrypted app storage, subject to a size limit. Delete individual results with the bin icon or use **Clear history**. This leaves public records unchanged.

Sharing a report, evidence file or card creates a temporary JSON or PNG file in the app cache. Deleting a report removes temporary exports. At startup Passcheck also cleans up exports older than a day. Copies saved by other apps are outside Passcheck’s control.

</details>

## Words you will see

| Term | Plain meaning |
| --- | --- |
| **Digital product passport (DPP)** | A record about a product. It can include events such as issue, installation or service. |
| **GS1 Digital Link** | A web address carrying product identifiers. In the example, `01` introduces the product code and `21` introduces the serial. |
| **GTIN** | The product code shared by units of the same trade item. The serial distinguishes an individual unit. |
| **Issuer** | The party that makes a claim about a product. A signature identifies a key. Authorisation to speak for a brand needs separate evidence. |
| **Publisher** | A service permitted by a signed policy to countersign entries during a particular period. |
| **Mainnet / testnet** | The public production network and a separate network used for testing. |
| **Index** | A lookup service that returns public records for an identifier. |
| **Transaction ID** | A reference to a specific transaction. Copy it from an event to inspect the public record. |
| **JSON** | A structured text file you can open in an editor or process in another application. |

---

## How verification works

The app implements the public token-history path for record versions 1 and 2 of the [BSVA DPP working draft](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md). It uses `@bsv/dpp-protocol@0.3.0-beta.14` and `@bsv/sdk@4.1.2`. The [package manifest](package.json) and [lockfile](package-lock.json) pin the implementation.

```mermaid
flowchart LR
  A["QR, link or exact ID"] --> B["Match the item"]
  B --> C["Check the history on the phone"]
  D["Public index"] -->|"Signed records and policy"| C
  I["Chaintracks"] -->|"Second block root by height"| C
  E["WhatsOnChain"] -->|"Headers, copies and spend status"| C
  C --> F["Five checks and product journey"]
  C --> G["16 evidence findings"]
  F --> H["Dated local report"]
  G --> H
```

### The five history checks

| Check | What the phone examines |
| --- | --- |
| Author signatures | Whether the author signature matches the public key in each entry. |
| Publisher permission | Whether each countersignature was authorised under the signed publisher policy at the recorded time. |
| History links | Whether successive records follow the preceding entry under the applicable record rules. |
| Block inclusion | Whether each supplied proof matches the Merkle root at its block height. If both sources respond, their roots must agree. |
| Transaction copies | Whether the transaction bytes from the index match a second copy from WhatsOnChain. This comparison sits outside the standard findings. |

A passing result also requires the expected subject and valid record encoding. Any failed finding takes precedence. A reported later spend or conflicting observation triggers review. If the latest state is unknown, the historical checks can still pass. No observation proves that a newer entry cannot exist.

<details>
<summary><strong>Identifier binding, sources and operational limits</strong></summary>

The reader starts with an exact lookup when the input supplies an ID. For an eligible resolver, an empty result permits a second lookup by GS1 key. The index must return a unique matching subject. An unrelated host cannot substitute its own record through this fallback.

| Network | Public index and signed policy | Explorer API |
| --- | --- | --- |
| Mainnet | [dpp-overlay.bsvb.net/publisher-policy](https://dpp-overlay.bsvb.net/publisher-policy) | `api.whatsonchain.com/v1/bsv/main` |
| Testnet | [dpp-overlay-testnet.bsvb.net/publisher-policy](https://dpp-overlay-testnet.bsvb.net/publisher-policy) | `api.whatsonchain.com/v1/bsv/test` |

The phone queries `/lookup` and retrieves `/publisher-policy` from the selected index. Network-specific operator keys live in [sources.ts](src/sources.ts). The app caps histories at 100 entries and applies a 12-second timeout per request. Explorer reads are spaced out. Temporary throttling receives bounded retries. An unavailable comparison remains unchecked.

Each header must report the requested block height. If the explorer finds no spend, Passcheck also requires a byte-for-byte match for the transaction containing the last passport output before reporting that no later spend was observed. A missing copy leaves the latest state unknown. A different copy fails the history check.

</details>

<details>
<summary><strong>What is outside this reader’s scope?</strong></summary>

Passcheck does not retrieve external credential, claim, anchor or private acceptance packages. During installation, [the profile compiler](scripts/profiles.mjs) generates validators for the public schemas supported by the pinned BSVA package, currently `general@1` and `general@2`. Unknown and retired profiles stay unchecked. A schema match says nothing about the truth of a claim.

Issuer authority requires an independently approved distributor grant. This build ships with no grants. To configure one, the release owner must verify the exact signed ID, issuer identity and genesis public key independently. The public build setting `EXPO_PUBLIC_ISSUER_DIRECTORY` accepts a JSON array with `network` (main or test), `subject`, `name` and `key` (compressed public key) per entry. Never put secrets in public settings or use an issuer name from the passport as proof. Conflicting names for one scope are rejected. Revoking a grant requires updating the installed directory and rechecking saved results.

</details>

## Trust model

The [Studio operator](issuer/README.md#trust-and-recovery) controls a separate publishing wallet, signing identities and journal. Studio can claim product facts. The phone independently checks the history and relies on its own distributor for issuer grants.

Users trust the installed native bundle to request the right records, perform the checks and display them accurately. Passcheck has no wallet permissions, grouped grants, keys, signing or payment paths. Neither the app nor an index can move a user’s funds through Passcheck.

The app never submits transactions or decides payment finality. A zero-confirmation entry lacks the block proof required for a passing inclusion check. Passcheck relies on public headers and does not verify the entire header chain or model miner collusion. WhatsOnChain supplies transaction copies and spend status. The phone compares block roots from WhatsOnChain and Chaintracks. One valid source can cover an outage. A disagreement fails inclusion. Open **Sources and identifiers** for coverage by block height. Public services may withhold data, disagree or be unavailable. A cached result records what the phone observed at its displayed time.

## Development and QA

[CI workflow](.github/workflows/check.yml) · [Release guide and store copy](docs/release.md) · [Privacy draft](PRIVACY.md)

To exercise a known published testnet history, run `PASSCHECK_TESTNET_PASSPORT="<public link>" npm run test:live`. This adds a second live check that requires all five history checks to pass. Use only a public identifier.

| Command | What it covers |
| --- | --- |
| `npm run check` | TypeScript checks for the app and tests. |
| `npm test` | Offline tests including the [20 BSVA evidence vectors](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/fixtures/evidence-v2.json), identifier matching, damaged history, network selection, rate limits and cancellation. |
| `npm run test:live` | The real Hearth 10 lookup, signed policy and explorer checks. Expects the three-entry history and five passing checks. |
| `maestro test e2e/sample.yaml` | The sample on an installed standalone build, including the evidence filter and return navigation. |

[Mobile QA and known limits](docs/qa.md) · [Design decisions and benchmarks](docs/design/2026-12-27-dpp-verifier-design.md)

<details>
<summary><strong>Where to make changes</strong></summary>

| Area | Source |
| --- | --- |
| Navigation, cancellation and storage | [App.tsx](App.tsx) · [history.ts](src/history.ts) |
| Label scanning, manual entry and help | [Start.tsx](src/Start.tsx) · [identity.ts](src/identity.ts) |
| Public reads and evidence verification | [sources.ts](src/sources.ts) · [verify.ts](src/verify.ts) |
| Progress, findings and report export | [Checking.tsx](src/Checking.tsx) · [Report.tsx](src/Report.tsx) · [findings.ts](src/findings.ts) |
| Appearance and reusable controls | [ui.tsx](src/ui.tsx) · [PassportArt.tsx](src/PassportArt.tsx) |
| Empty states, recovery actions and reduced motion | [EmptyState.tsx](src/EmptyState.tsx) · [EmptyArt.tsx](src/EmptyArt.tsx) |
| Recorded evidence and automated flows | [Test fixtures](tests/fixtures) · [Maestro flows](e2e) |

The app does not import test fixtures. The npm overrides pin patched versions of minimatch for Expo fingerprinting and css-select for SVG parsing beyond their parents’ declared ranges. Recheck fingerprint generation, SVG selector matching and both native bundles before changing them. Remove the overrides when upstream releases include the fixes.

</details>

## Credits and licences

Passcheck has its own Git history, app identity, dependencies and URL scheme. [Standalone tests](tests/standalone.test.ts) guard against accidentally restoring wallet, NFC or browser integrations. Passcheck adapts the Expo foundation of [BSV Browser](https://github.com/bsv-blockchain/bsv-browser). The icon comes from the BSVA battery demo and the Hearth 10 artwork from the BSVA DPP reference project. Preserve the [licence](LICENSE), [notice](NOTICE), [patent terms](PATENTS) and [asset licence](assets/LICENSE) when redistributing.
