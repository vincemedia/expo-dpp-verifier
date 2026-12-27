# Passcheck

Check a product's public digital passport on Android or iOS. Use a QR code, paste a GS1 Digital Link, enter an exact passport ID, or tap **Hearth 10** to run a real mainnet check on a historical sample. No account or wallet is needed.

<p>
  <img src="docs/screenshots/home-ios.png" width="23%" alt="Passcheck home on iOS">
  <img src="docs/screenshots/verified.png" width="23%" alt="Live Hearth 10 result on Android">
  <img src="docs/screenshots/journey.png" width="23%" alt="History checks and product journey">
  <img src="docs/screenshots/evidence.png" width="23%" alt="Detailed evidence in dark mode">
</p>

## Run locally

Use Node 24, npm and the native tools for the platform. Android requires JDK 17, Android SDK 36 and an emulator or device. For iOS use macOS, Xcode, CocoaPods and a simulator or signed device. The native projects are generated from the Expo configuration.

```sh
npm ci
npm run android
# or
npm run ios
```

Check the [sample product page](https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8) against [Try sample](https://dpp.bsvblockchain.tech/verify). The homepage sample uses the same lookup and verifier as pasted links. The **?** button switches networks. Mainnet is the default and the sample always uses mainnet. For an opaque public identifier choose **Enter an exact passport ID instead**. A link of the form `passcheck://check?link=<URL-encoded passport link>` prefills manual entry and requires confirmation.

## Read the result

The phone looks up a signed subject through the selected public index. Known resolver links can fall back to a GS1 key only when the exact lookup is empty. The returned subject must be unique and match that key. Other operators' links keep their own origin. Inspect the requested and signed identifiers under **Product details**.

The five history checks cover author signatures, the signed publisher policy at entry time, predecessor links, inclusion against public block headers and raw transaction copies from WhatsOnChain. The first four come from the standard report. The fifth is a separate comparison. A passing summary also requires a matching subject and valid record format. A later spend or conflicting observation is flagged. Explorer availability and rate limits can change what is checkable. No output observation can prove absence of newer events.

**Full evidence report** shows all 16 findings from [the working draft](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md). The reader checks token history for record versions 1 and 2. It does not retrieve separate credential, claim, anchor or private acceptance packages, validate product profiles, or supply an issuer authority list. Missing evidence stays visible. In particular, successful checks cannot establish the authenticity of a physical item, legal ownership or regulatory compliance. The public index may omit entries, the header and copy checks rely on the same explorer, and a label can be copied.

## Trust model

Passcheck is a read-only native app. Users trust the installed bundle to run the checks and display the result accurately. It has no wallet permissions, grouped grants, keys, payment or signing paths. Neither the app nor an index can move a user's funds through Passcheck. The reader never submits transactions or decides payment finality. A zero-confirmation entry lacks the block proof required for a passing inclusion check. The app relies on public headers and does not model miner collusion or verify the entire header chain. The index and explorer can withhold data, disagree or be unavailable. A cached report is a local snapshot with no independent signature.

## Privacy and offline use

The selected index receives the public identifier and supplies its signed policy. WhatsOnChain receives block heights and transaction references. Neither receives camera images. Use only public identifiers. Up to 20 recent reports are stored in the app's local AsyncStorage, subject to a size limit. History is unencrypted and can be cleared or individually deleted. A saved report is a dated observation. A fresh check needs internet access. Sharing sends a JSON report containing the public identifiers, journey, transaction references, checks and observation times to the destination you choose. The app removes its temporary share files when deleting a report and cleans up files older than a day on startup. Copies saved by other apps are outside its control. The export is not a signed certificate or an independently replayable evidence package.

## Verify the build

See [mobile QA](docs/qa.md) for the simulator matrix, coverage and reproducible Maestro commands.

```sh
npm run check
npm test
npm run test:live
```

The npm overrides are scoped to Expo fingerprinting and SVG selector parsing. They pin patched versions of minimatch and css-select beyond their parents' declared ranges. Recheck both native bundles, fingerprint generation and the SVG adapter after changing them. Remove the overrides when the upstream dependencies include those fixes.

The offline suite includes the 20 unmodified [evidence v2 vectors](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/fixtures/evidence-v2.json) and recorded public Hearth 10 index data under tests/fixtures. The live test uses the real index, signed publisher policy and explorer. It expects the historical three-entry sample and all five checks to pass. Services and records may change. The app does not import test fixtures.

With a standalone build installed, run `maestro test e2e/sample.yaml` on a connected emulator or simulator. The flow opens the mainnet sample, checks the model and five passing results, then opens the full evidence report. To test the camera separately, display the [Hearth 10 QR code](docs/hearth-10.png) on another screen and scan it in Passcheck. The QR contains only the sample product URL.

### Device checks

- Android API 36 emulator with a virtual rear camera. The sample shortcut and the QR scan each returned five passing checks for three entries. Checked the journey, evidence, theme change, camera denial and native sharing sheet. In airplane mode after restart, the [saved report](docs/screenshots/saved.png) retained its timestamp and a live recheck reported source unavailability.
- iPhone 17 Pro simulator running iOS 26.5. The live sample Maestro flow passed.
- These checks used mainnet. The test suite checks routing for testnet separately. A live testnet passport and real phone cameras still need device testing.

See the [design and benchmark notes](docs/design/2026-12-27-dpp-verifier-design.md) for the trust model and product decisions. This is a private development build. The Passcheck icon comes from the BSVA battery demo. Hearth artwork comes from the BSVA DPP reference project under the licence in assets. The Expo foundation is adapted from BSV Browser. Preserve the licence and attribution files when redistributing.
