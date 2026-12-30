# Run and test Passcheck

[All guides](README.md) · [Mobile build](#run-the-mobile-app) · [Quick Scan](#quick-scan) · [Troubleshooting](#test-your-implementation)

## Quickstart

Install **Node.js 24** and npm. The reader needs no API key or backend of your own. The first two checks run without a mobile SDK or public blockchain service.

```sh
git clone https://github.com/vincemedia/expo-dpp-verifier.git
cd expo-dpp-verifier
npm ci
npm run check
npm test
```

`npm ci` runs [the profile compiler](../scripts/profiles.mjs). If you disabled install scripts, run `node scripts/profiles.mjs` before starting the reader. The generated `src/validators.js` is intentionally excluded from Git.

### Try the browser reader

[Try the live reader](https://vincemedia.github.io/expo-dpp-verifier/) or run `npm run build:web` and serve the contents of `dist/web` at the root of your static host. For a project subdirectory, use `npm run build:web -- --pages` and the fragment-based product links in [the integration guide](integration.md#browser-and-https-labels). Choose **Check the sample passport**. The browser checks the history directly and can download a report. A product link can [prefill the reader](integration.md#browser-and-https-labels) without installing Passcheck. Studio draft QR codes still need the mobile app.

### Verify the reference passport

```sh
npm run test:live
```

This runs the phone’s [verification function](../src/verify.ts) against a [sample passport](https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8) for a fictional product with three public records on BSV mainnet. The test checks the signed identifier, product name, entry count and five required history checks. No transaction is submitted.

| Expected diagnostic | How to interpret it |
| --- | --- |
| `3 entries` | The sample contains the original passport record and two updates. Other products can have different histories. |
| `overall passed` | The history meets the reader’s [default policy](verification.md#how-verification-works) |
| `issuerAuthority unknown` | The starter ships without an approved issuer directory |
| `schema unknown` | The installed validators cannot establish schema coverage for this history |

**Try your own product.** Set `PUBLIC_MAINNET_URL` to a public mainnet passport URL from your catalogue, then run the same check.

```sh
npm run test:live -- "$PUBLIC_MAINNET_URL"
```

With a custom URL, the command prints findings and skips the sample-specific assertions. Inspect `overall` and the individual findings even if the command exits successfully. See [label matching](configure.md#1-match-your-labels-to-signed-passport-ids) if the lookup returns no record.

### Run the mobile app

Choose one target after the [root install](#quickstart). The first build generates native projects from [app.json](../app.json). Quick Scan and serial recognition require a native build.

| Target | Local requirements | Command |
| --- | --- | --- |
| Android | JDK 17, Android Studio, Android SDK 36, a running emulator or connected phone | `npm run android` |
| iOS | macOS, Xcode, CocoaPods, a simulator or signed device | `npm run ios` |

Append `-- --device` to choose a target. Use `npm start` for subsequent JavaScript changes with the development build installed.

Tap **Try the Hearth 10 sample** to check the reference passport using its signed ID. To test how the reader resolves a printed label, choose **Use photo** with the [sample QR](hearth-10.png) or paste this URL under **Enter link**.

```text
https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8
```

Expect **History checks passed · 5 / 5** alongside **We can’t confirm who issued this**. The starter has no approved issuer for this item. Tap the score to [inspect the five checks](screenshots/history-checks.png). Choose **Compare serial numbers → Try a mismatch** to see how the advice changes while the evidence stays the same.

<details>
<summary>Updating an existing checkout or maintaining native projects</summary>

If your checkout already has generated native projects, run `npx expo prebuild` after pulling changes to native dependencies, plugins or app configuration. Rebuild the app for your target. Keep customisations in the configuration and plugins so future prebuilds can reproduce them.

If you maintain the native projects by hand, review the [permissions](../app.json), [Quick Scan plugin](../plugins/quick-scan) and [label reader](../modules/label-reader) before regenerating anything. The label reader uses Apple Vision and bundled Android ML Kit. Manual serial comparison works without it.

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
<td align="center"><img src="screenshots/quick-scan-ios.png" width="210" alt="Small blue Quick Scan widget in the iPhone widget picker"></td>
<td align="center"><img src="screenshots/quick-scan-android.png" width="210" alt="Single-cell Quick Scan widget in the Android widget picker"></td>
</tr>
<tr>
<td valign="top">Add the small Home Screen widget or the circular Lock Screen widget. On iOS 18 and later, you can also add a control to Control Center or the Lock Screen.</td>
<td valign="top">Add the Home Screen widget or the Quick Settings tile. The same widget works on devices that support lock screen widgets.</td>
</tr>
</table>

[How to add the shortcuts](reader-guide.md#scan-from-your-phones-home-screen) · [Native implementation](../plugins/quick-scan) · [Device QA](qa.md#quick-scan)

<details>
<summary>Configure Quick Scan in a fork</summary>

The [Expo plugin](../plugins/quick-scan/index.js) reads the URL scheme, Android package and iOS bundle ID from [app.json](../app.json). It generates the Android widget and tile, creates the iOS WidgetKit extension and declares the extension for EAS. After changing identifiers or the scheme, regenerate the native projects and rebuild.

- **iOS devices** — Provision the app and its extension. For example, `org.example.verifier` needs a second identifier, `org.example.verifier.QuickScan`.
- **iOS Simulator** — Keep Xcode signing enabled. The [CI build](../.github/workflows/check.yml) uses `CODE_SIGN_IDENTITY="-"` so Control Center can identify the extension.
- **Android** — The [widget and tile](../plugins/quick-scan/droid/QuickScan.kt) launch the app’s main activity. The widget requests one launcher cell and no scheduled updates.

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

The scanner should open directly. Back should return home. The [Maestro flow](../e2e/quick-scan.yaml) exercises a cold start and a second launch from manual entry. Also tap the installed widget to test the native integration.

The [route handler](../src/links.ts) accepts only the exact `passcheck://scan` URL. Query strings, fragments and extra paths are rejected. To prefill a passport for review, use the [product page handoff](configure.md#5-brand-the-app-and-connect-your-product-pages).

</details>

## Test your implementation

| Command | What it establishes |
| --- | --- |
| `npm run check` | TypeScript consistency across the app and tests |
| `npm run test:packages` | Build tarballs and replay evidence in a clean TypeScript project |
| `npm run benchmark` | Time live previews and finished checks with a cold and warm cache |
| `npm test` | Offline regression tests, including the [20 BSVA evidence vectors](../tests/fixtures/evidence-v2.json), identifier binding, damaged records, rechecks, grants and provider failures |
| `npm run test:live` | Assertions against the public mainnet sample |
| `npm run test:live -- "$PUBLIC_MAINNET_URL"` | Diagnostics for your mainnet URL. With a positional argument the sample assertions are skipped. Inspect `overall` even if the command exits successfully. |
| `PASSCHECK_TESTNET_PASSPORT="$PUBLIC_TESTNET_URL" npm run test:live` | Adds a testnet check that requires all five checks and a passing history. The mainnet sample still runs. |
| `maestro test e2e/sample.yaml` | End-to-end sample and evidence flow on an installed standalone build |
| `maestro test e2e/quick-scan.yaml` | Scanner routing and Back navigation from a stopped app and from manual entry |

Set the URL variables to published, supported public links before using them. The [live harness](../tests/live.ts) runs separately from [CI](../.github/workflows/check.yml). Run live lookups serially to avoid competing for the anonymous explorer quota.

| Symptom | First thing to check |
| --- | --- |
| Quick Scan missing from the picker | Install a [native build](#run-the-mobile-app) that includes the plugin and open it once. Check the system widget picker again. |
| iOS control appears blank or fails to open | Verify simulator signing or the device extension’s provisioning. See [Quick Scan](#quick-scan). |
| Cannot load `validators.js` | Run `node scripts/profiles.mjs` from the root after installing dependencies. |
| No matching record | Check the network and exact signed subject. Confirm the selected index serves a token history for that ID. |
| Incomplete check | Inspect individual findings and header coverage. Retry after rate limits clear. Keep missing evidence unknown. |
| Check blocked | Inspect duplicate outputs, ambiguous subjects, a changed history prefix or an invalid issuer directory. |
| Live sample passes but your label fails | Compare the signed ID, issuer key, profile version and publisher policy independently. Add the failing case as a sanitised regression fixture. |
