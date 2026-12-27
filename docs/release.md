# Release checklist

[All guides](README.md) · [Live demo](https://vincemedia.github.io/expo-dpp-verifier/)

Passcheck · com.vincemedia.dppverifier on both platforms · passcheck scheme

## Build and sign

Pushes to main and pull requests run the [GitHub workflow](../.github/workflows/check.yml) on Node 24. It generates pinned validators, checks types, runs local tests and bundles both platforms. Dispatch it manually for a test APK and a simulator app signed with Xcode’s local simulator identity. The workflow verifies the embedded [Quick Scan extension](setup.md#quick-scan) and the app signature before packaging. Local Expo prebuild uses a debug Android key. Never upload that APK to a store.

The [EAS profiles](../eas.json) separate simulator, internal distribution and store builds. Follow Expo’s [build configuration](https://docs.expo.dev/build/eas-json/) and [managed signing](https://docs.expo.dev/app-signing/managed-credentials/) instructions. From an authorised Expo account link this checkout to its own project. Verify the app ID and the extension ID (the app ID with `.QuickScan` appended), set up remote signing for both platforms, register internal iOS devices and confirm the correct Apple team. Never copy identifiers, keys or provisioning profiles from the original browser app.

```sh
npx eas-cli init
npx eas-cli credentials --platform android
npx eas-cli credentials --platform ios
npx eas-cli build --profile preview --platform all
# After testing and release owner approval
npx eas-cli build --profile production --platform all
```

These commands create remote resources or builds. They do not submit an app. Keep distribution and store credentials outside Git. Verify signing certificates, version numbers and provisioning on the actual archives. Keep the starter build free of issuer grants unless there is an independently approved list.

## Store copy

**Name**  Passcheck

**Subtitle**  Check a product’s history

**Short description**  Scan a product passport, compare the label and see what the records confirm.

**Description**

Scan a QR code or choose a photo to check a supported digital product passport. See when the passport was issued, what changed and which checks passed. Compare the serial number with the product in front of you.

Open a finding to see the evidence. Save up to 20 results on your phone, pin favourites and check again to see what changed. Share a summary or a report. Repeat selected checks offline with a saved evidence file.

Try the fictional Hearth 10 battery without using the camera. No account or wallet is needed. A live check needs internet access. A copied QR code can pass, so a matching history cannot guarantee that an item is genuine.

**Reviewer route**  Launch and tap Hearth 10. Expect a fictional sample label, a dated result and three events if the public records are unchanged. Expand the five checks, inspect issuer authority, compare the sample serial and open the detailed evidence. No login, payment or special hardware is needed. If an external service is unavailable the result may be incomplete.

## Before submission

- Confirm the publisher, monitored support and privacy contact, public [privacy policy](../PRIVACY.md) URL and rights to distribute the supplied brand assets. Review actual network traffic, backups, native SDK declarations, platform privacy answers and regional requirements with the release owner. The policy is a draft.
- Use the original phone captures at native resolution for the target devices. Capture the home screen, a live result, a saved date, evidence and a QR preview. Use only the fictional sample. Confirm tablet layouts before advertising tablet support.
- Run the [device and reader test protocol](qa.md#remaining-human-and-hardware-tests) and record results. Check translations with native speakers. Expert explanations, shared summaries, image cards and machine-readable reports retain English in this build.
- Confirm public endpoints, pinned policy keys, accepted schemas and issuer grants. Run the positive testnet test with an independently published token history. Never use a registry-only claim or a mainnet result as a substitute.

## Release checklist

- [ ] Pin the target draft and package versions. Compare your verifier against [upstream evidence vectors](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/fixtures/evidence-v2.json) when upgrading.
- [ ] Document required findings, permitted issuers, retirement handling and what to do when a source is unavailable. Test positive and negative cases against your own labels.
- [ ] Run a published testnet history through the full flow. Use the [mobile QA guide](qa.md) for real camera, accessibility, offline, cancellation and sharing checks.
- [ ] Review provider capacity, data retention, exported identifiers, translations and privacy contact details. Replace the draft privacy policy.
- [ ] Tap Quick Scan on both platforms. Test lock screen access where supported, camera permission denial and the photo fallback.
- [ ] Set your own app identifiers and signing credentials. Follow the [signing instructions](#build-and-sign) for internal and store builds.
