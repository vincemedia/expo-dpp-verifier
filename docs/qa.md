# Passcheck mobile QA

[All guides](README.md) · [Live demo](https://vincemedia.github.io/expo-dpp-verifier/)

## Verifier integration checks

After a successful Hearth 10 check, run [the workflow test](../e2e/purpose.yaml) on a simulator with the sample in recent reports. It selects warehouse receiving, checks the hold guidance, enters a mismatched serial and confirms the warning. The scenario passed on iPhone 17 Pro and the Android API 36 emulator.

The browser build was checked in Chromium at a 390-pixel viewport. An HTTPS batch link prefilled without its query parameters. The live sample showed five passing history checks and unconfirmed issuer authority. A mismatched serial changed the warning. Replacing the input with an unrelated URL cleared the report. Studio's local mapping preview preserved leading zeros and a quoted comma while dropping a skipped private column.

Use [the adoption exercises](adoption.md) for developer timing, operator labels, physical-device performance and participant comprehension. These tests require people or deployment-specific inputs.


Tested release builds on an iPhone 17 Pro simulator with iOS 26.5 and Pixel phone emulators with Android API 36. These builds are for local testing. The Android package targets ARM64. The iOS app targets the simulator.

## Quick Scan

The local reader suite passed 84 tests. The [shortcut flow](../e2e/quick-scan.yaml) exercises the `passcheck://scan` route from a stopped app and from manual entry. In both cases the scanner should open directly and Back should return home.

- On the Pixel emulator, adding the 1 × 1 widget from the launcher and tapping it opened the scanner. The Quick Settings tile did the same.
- On the iPhone simulator, adding the small widget from the widget picker and tapping it opened the scanner. With no rear camera, the photo and link actions stayed available. The Control Center shortcut also opened the scanner. Keep Xcode simulator signing enabled with `CODE_SIGN_IDENTITY="-"`. Disabling code signing caused the system to reject the control’s App Intent.
- On hardware, check the circular Lock Screen widget, unlock prompts, camera access and a real product label. Android lock screen widget support depends on the device.

## Result and bottom sheet checks

- On iPhone, the live Hearth 10 result showed **Issuer unconfirmed** beside the advice and **5 / 5** on the history row. Opening the row revealed the five checks. The evidence report opened separately and retained its status filters.
- On iPhone, the sample walkthrough covered warranty, serial match and mismatch, repair, resale, text previews, saved evidence, pinning and rechecking. The Studio sample opened with the draft code visible and its journey collapsed.
- On Android, the keyboard left the serial action reachable. A photo filled in the serial for review. System Back and a tap outside the sheet returned to the result. In dark mode with text at 150%, the comparison and mismatch explanation stayed readable.
- When updating the flows, scroll the last result row above the fixed footer before tapping it. A row outside the visible scroll area may still appear in the iOS accessibility tree.

## Guidance and recognition results

The iPhone 17 Pro simulator and Android API 36 emulator both read `792B7797E3D8` from the same test photo. Both required a tap to compare it. A mismatch changed the guidance while preserving the history score. The iPhone walkthrough checked the summary, repair and resale actions and opened the Studio sample QR. Physical camera capture still needs a device test.

The local suite passed 83 reader tests, nine Studio tests and the live mainnet sample. The issuer review preview matched the sample’s first transaction. The write test used a temporary directory. The starter still has no approved issuers.

## Repeat the checks

Use a test device with a standalone build. The history test deletes the saved Hearth 10 report. The live sample uses mainnet. The exact-ID step in the entry test sends a public example identifier to testnet. Avoid running multiple live samples at the same time because they share an anonymous explorer quota.

```sh
npm run check
npm test
npm run test:live
npm audit
maestro test e2e/entry.yaml
maestro test e2e/serial.yaml
maestro test e2e/links.yaml
maestro test e2e/sample.yaml
maestro test e2e/advice.yaml
maestro test e2e/cancel-refresh.yaml
maestro test e2e/portable.yaml
maestro test e2e/guidance.yaml
maestro test e2e/find.yaml
maestro test e2e/footer.yaml
maestro test e2e/evidence.yaml
maestro test e2e/label.yaml
maestro test e2e/inspect.yaml
maestro test e2e/recheck.yaml
maestro test e2e/history.yaml
maestro test e2e/empty.yaml
# On an iPhone simulator with no rear camera
maestro test e2e/ios-no-camera.yaml
```

With more than one device connected, pass `--device <device ID>` before `test`. When running the links flow, check that the second link ends in SECOND and Testnet stays selected. Run the sample before the guidance, find, footer, evidence, label, inspect, recheck and history flows so they can open a saved Hearth 10 result. The evidence flow copies the summary to the device clipboard. The serial flow previews the number from a typed link. The label flow compares the serial printed on an item with the signed ID.

### Bottom actions

With the on-screen keyboard open, search History for a name that has no matches and tap **Show all reports** above the keyboard to restore the list. On a small phone, rotate the screen or increase the system text size and confirm that all buttons remain reachable by scrolling when space is tight.

### Guidance and handoff

- Run the advice flow in English with the default issuer directory. Expect an unconfirmed issuer on Hearth 10. Simulate a mismatch and check the warning and shared summary. Correcting it must leave the issuer unconfirmed.
- On both devices, try a clear serial photo, multiple candidate numbers, no text and permission denial. The app must let you review the reading before comparison. On a physical phone, take a label photo with **Scan serial**. Verify that cancelling keeps the typed number.
- In Studio, create a practice draft. Read its QR on the phone and enter the displayed code back in Studio. Try an incorrect code, then the correct one. After recording a repair, the old confirmation must no longer apply.

### Photo and transaction checks

1. Save the [Hearth 10 QR](hearth-10.png) to the test device. Choose **Use photo** on the home screen or **Choose a photo or screenshot** in the scanner. Confirm that the app waits at the entry form with serial `792B7797E3D8` and GTIN `09522156492290`.
2. Tap **Check passport** on mainnet. Expect three entries and five passing history checks. No camera access is needed for this route.
3. Open **Compare serial numbers**. Try both sample outcomes, then enter the serial manually. Check that the input and action remain above the keyboard. Try a different final character and then the original serial. Reopening the report should clear the comparison.
4. Open **Passport issued** in the journey. Confirm output `0` and tap **View on WhatsOnChain**. The first transaction ID begins with `d249923b` and ends in `0020c`. The external viewer uses the network recorded in the report.

### Empty states and motion

Run the empty History flow with no saved reports. It opens the scanner, returns to History and cancels a sample check. Use a test device with only the sample saved if you run the deletion flow first.

| Empty history | No matching reports | Camera unavailable |
| --- | --- | --- |
| ![A report arriving in History](screenshots/empty-history.png) | ![A magnifier over the report list](screenshots/empty-search.png) | ![A QR code inside the scanner frame](screenshots/empty-camera.png) |
| Scan a label or try the sample directly. | Show all reports. If a filter hides matches, remove just the filter. | Choose a photo, paste a link or retry the camera. |

[Watch the camera illustration on the iPhone simulator](media/empty-camera.mp4). With the system’s reduced motion setting enabled, each illustration should hold a complete still frame. Repeat with motion enabled, then switch away from the app and back. The illustration should resume, and buttons should stay in place throughout.

On the Android emulator, the History action opened the scanner directly and cancelling the sample returned to empty History. Both phones cleared an empty search with **Show all reports**. Pairs of screenshots taken more than a second apart showed different frames during normal motion and identical frames with reduced motion for the Android search and iPhone camera illustrations.

### First-time reader check

The simulator tests confirm what is displayed. We haven’t tested comprehension with teenagers. For a usability session, give a first-time reader the Hearth 10 sample and ask these questions without explaining the app first.

| Ask | Listen for |
| --- | --- |
| “What does “History checks passed” tell you?” | The history matched the public records. A copied QR code can still pass. |
| “What would you compare on the actual item?” | The serial number on the product and the one in its passport. Ask the seller if they still differ after checking for typos. |
| “Can you find out when the battery was installed?” | The reader can find the installation event in Product journey without opening technical details. |
| “What would you send a friend?” | The reader can preview the short summary and explain that the full report contains more identifying details. |

If someone concludes the item must be genuine, treat that as a comprehension problem even if they completed every tap.

## Results and coverage

The plain-language update passed all six flows on both phone simulators. This round covered sample, guidance, serial, entry, label and evidence. The table also includes earlier regression checks.

| Area | Observed behavior |
| --- | --- |
| Mainnet | Both platforms returned five passing history checks across the three Hearth 10 entries. The evidence report listed sixteen findings. Issuer authority and product data remained unchecked. |
| First use | Both phones showed the copied-code warning on the result. The five individual checks started collapsed on a passing report. The sharing shortcut opened a preview and kept the full export behind a separate action. |
| Other verdicts | Automated tests cover incomplete format checks, failed issuer authority and conflicting updates alongside five passing history checks. Each case suppresses the perfect score in the summary. |
| Saved image | Both phones decoded the sample PNG locally and waited for confirmation. The resulting live mainnet checks passed. The iPhone simulator’s picker cache was empty after the check. |
| Offline shortcut | The Android home photo shortcut opened the sample with its saved report. Switching to testnet hid that mainnet report. On both phones opening the saved check and going back preserved the entry form. |
| Filtered history | Both phones selected Passed, handled an empty search and found the sample by serial suffix. The query and verdict stayed selected after opening the result and returning. Clear history stayed hidden until both filters were cleared. Tests cover all four verdicts and counts after a search. |
| Evidence references | On both phones, opening the first event under History checks passed → Digital signatures revealed its copyable reference, block height, output and explorer action. Tests confirm that a different output on the same transaction stays unlinked. |
| Summary preview | Both phones expanded the preview and displayed confirmation after copying. The iPhone simulator clipboard contained the saved sample verdict and limitations without the serial, URL or transaction IDs. |
| Sharing formats | Opened the native text summary sheet on both systems and the JSON sheet on Android without sending any data. Tests check the summary’s timestamp, verdict, limitations and omission of identifier fields. |
| Printed serial | Both phones showed a mismatch for a changed final character, a match for the original and a fresh comparison after reopening. On Android we reproduced and fixed keyboard overlap, then confirmed that the field and button stayed visible while typing. |
| Transaction inspection | Both phones displayed the output index, copy control and explorer action. Android handed the exact issue transaction URL to Chrome. Unit tests cover mainnet and testnet destinations and malformed IDs. |
| Input | Both platforms rejected an unrelated link, allowed correction, found no record for the example exact ID on testnet, and supported cancellation. A second incoming link replaced the first one and reset exact-ID mode while preserving the network. |
| Camera | The Android virtual camera rejected a non-passport QR. Scan again accepted the [sample QR](hearth-10.png) and completed the live check. iOS with no rear camera offered manual entry and a retry. |
| Saved reports | On each platform, opened a saved result, expanded product and journey details, copied the serial, opened evidence and returned, cancelled deletion, deleted the report and checked after relaunch. |
| Sharing | Opened the native share sheets on both platforms without sending anything. Parsed the iOS JSON export and confirmed saved status, matching timestamps, three entries, five passing summary checks and all sixteen evidence findings. Deleting the saved report removed the temporary export from the iOS app cache. |
| Offline | In Android airplane mode after process restart, the dated saved report stayed available. Rechecking showed the source error and offered the saved result. Clearing history returned to the empty state. |
| Appearance | Inspected system light and dark themes and increased system text sizes. Checked title wrapping, manual entry and scrolling. |
| Error handling | A live explorer rate limit produced an incomplete result. Automated tests cover retry timing, cancellation during backoff, persistent throttling, missing evidence, corrupt saved data, size limits and the 20 BSVA reference vectors. |
| Dependency changes | npm audit returned zero findings. Exercised Expo fingerprint generation, CSS selector matching with the installed React Native SVG adapter and both native releases. |

The iOS automation originally waited for a progress animation until the check had already finished. The entry flow disables iOS animations and limits the wait before tapping Cancel. The Android emulator stopped responding to ADB during repeated launches with both host and software graphics. Android sample and history passed in the first run, and the entry flow passed on the restarted emulator. These Android results span runs. A separate headless emulator completed the camera and offline tests.

## BSVA review of the mobile reader

On the iPhone 17 Pro simulator and Pixel API 36 emulator, **Check again** replaced a dated Hearth 10 report with a fresh check and five passing results. Both devices also received the first link during startup and switched from the first to the second link while preserving Testnet. The startup test originally missed the first link on both phones. Passcheck now consumes the link cached by Expo while the app starts.

The security regression tests cover a missing spend with no matching transaction, missing and mismatched header heights, malformed policy versions, unrelated resolver hosts, changed or truncated histories and inconsistent cached outputs. An additional case confirms a new entry can extend a saved history. The live test prints check names and outcomes without printing scanned IDs or product names.

Bopen’s code audit scanned the tracked project files for secrets, debug calls and outstanding code annotations. The first run flagged three console calls in the live test. The repeat scan and `npm audit` reported zero findings. These checks cover known patterns and advisories. They cannot establish that the app is free of vulnerabilities.

The local BSV guardrail check initially reported one documentation warning, G-34. The [trust model](verification.md#trust-model) now describes the installed bundle, public sources, inclusion requirements and money boundaries. The repeat check reported zero errors and zero warnings. There is no wallet custody shape or contract in this reader.

| Manual checks | Result |
| --- | --- |
| G-32 | Passed native release builds and simulator smoke checks. There is no deployment container. |
| G-05, G-07, G-24 | No wallet, login, wallet extension or bot wallet. |
| G-11, G-13, G-17–20, G-22–23, G-29, G-33 | No transaction submission, coin selection, payment acceptance, escrow, fees or funding. Testnet reads are exercised separately. |
| G-26–28, G-30, G-35, G-37–38 | No contracts, state signing or channels. Verification uses the pinned reference library and published evidence fixtures. |

Physical camera hardware and a positive live testnet passport remain untested. The simulations do not establish device performance, physical product authenticity or readiness for store submission.

## Expanded verification and sharing

- The live Hearth 10 result returned three entries and five passing history checks. WhatsOnChain and Chaintracks agreed at both heights. Issuer authority and the retired product schema remain unchecked.
- The offline suite includes imported evidence, issuer scope, active schema versions, conflicting headers, invalid QR export targets, pin retention, translations and standalone identifiers. The synthetic performance test repeatedly searches, compares and exports a 100-entry report. It measures host-side report handling only. It does not time the network or 100 signed updates on a phone.
- Android API 36 and the iPhone 17 Pro simulator completed the sample, history, pin and unpin, replay and QR preview flows. iOS rechecked a saved sample. Both opened the native share sheet without sending data. Android also opened a separate JSON file through the system picker. The replay reported limited coverage and did not add a history item.
- On Android the history test originally sent a Back event when the keyboard was already hidden. Tapping the reset action directly worked with the keyboard visible or hidden. The repeat search and filter flow passed.
- The Android emulator displayed the home screen in all five locales and returned to the default language. TalkBack was enabled for a keyboard focus smoke test of sharing and back navigation, then restored to its prior setting. The iPhone also launched in French and returned to English. This does not cover the full spoken experience.
- Six documented item IDs, including the sample, returned no token history on the live testnet index by exact ID and item key. The positive test is available using `PASSCHECK_TESTNET_PASSPORT` and remains open.
- The installed Android package handled the Passcheck scheme and requested camera, network and vibration permissions. Both native builds used the dedicated Passcheck ID. The upstream copyright attribution, standard Babel preset and formatting settings remain. Expo brings its own DOM support transitively. The reader does not install a browser or wallet interface.

- The first iOS image export had an oversized transparent canvas. Exporting at native display scale produced a 978 × 1155 image with content spanning the canvas. An independent QR decoder recovered the [exact sample URL](https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8) from the [actual exported card](screenshots/share-card.png).
- The first GitHub Actions run completed TypeScript, unit tests and both platform exports. The updated local suite has 67 passing tests. The production dependency audit and BSV guardrail check returned no findings.

## Remaining human and hardware tests

Use consenting testers, fictional labels and a device running a release build. Do not collect personal serial numbers. Record device, OS, locale, accessibility settings, completion without assistance and any misleading wording.

1. Ask a teen and a nontechnical adult to try the sample independently. Ask what passed, what the app still cannot prove and what they would do if a label differed. A user who believes the QR guarantees a genuine product has found a comprehension problem.
2. On physical Android and iPhone devices, try camera denial, permission recovery, torch, a small printed code, glare, a gallery image and haptics. Repeat with airplane mode and a saved report.
3. With VoiceOver and TalkBack, navigate without sight from home to a result, serial comparison, failed finding, sharing preview, back and deletion. Check spoken statuses, reading order, announcements and focus after dismissing each dialog. Also test the largest supported text, dark mode and reduced motion.
4. Use a confirmed live testnet record and a reviewed issuer grant. Compare the result with a different network, ID and issuer key. Confirm the trusted name never follows the wrong scope. Repeat after grant revocation and an app update.

## Progressive verification

1. Start a first scan. Confirm the label serial appears before the public result. Product facts should appear only for a matching passport. The preview must have no passing verdict and no share action.
2. Repeat a scan, then refresh a saved report. The initial preview can show the previous details with their timestamp. The × stays in the header as content arrives. Cancelling returns to the previous screen without overwriting history.
3. Use a slow connection or a rate limit. The earlier saved report should be available on a matching repeat check. A missing copy keeps the report incomplete. A differing copy fails the check.
4. Confirm light and dark readability, larger text and reduced motion. In Studio, enlarge the preview, press Escape and check that focus returns to **Enlarge QR**. Add an update and start the next action before the new preview loads.

The live Hearth 10 verifier completed in 4.87 seconds in one local Node run after batching and overlapping policy retrieval. Phone performance varies with network and device conditions. Offline regression tests cover out-of-order and missing copies, malformed responses, cancellation and withholding the preview on an identifier mismatch.

## Business issuance and customer handoff

The [operator guide](../issuer/README.md) describes the two environments and the release process. The following checks ran with the publisher disconnected.

| Area | Result |
| --- | --- |
| Clean installation | Node 24, root and issuer TypeScript, 67 mobile tests and four issuer tests passed. Both production dependency audits reported zero vulnerabilities. |
| Studio | Chromium created a sample product, signed a serial, saved a QR and evidence, recorded a repair and retired the draft. Checked a 390 px dark layout and a desktop viewport. |
| Customer handoff | Android API 36 and iPhone 17 Pro simulator release builds opened the same [downloaded PNG](studio-draft.png) through **Use photo**. Both showed the unpublished warning, Harbour travel satchel and HK-0071. After an oversized export stalled on iOS, the exporter switched to a smaller integer module scale and the app gained a photo decoding timeout. |
| Persistence and verification | Reopened the local journal, rejected duplicate serials and stale edits, replayed update notes, prevented changes after retirement and checked evidence with the mobile reader. Exercised label decisions with simulated public results. |
| Boundaries | Denied foreign origins, wrong content types, query objects, missing operator tokens, invalid approvals and public dashboard access. Checked HTML escaping and pending-page refusal. Used mocked HTTP for Broadcaster submission and status. |
| Live read | Hearth 10 returned three entries with the latest state observed and all five history checks passing. No new public record was issued. |

### Studio guardrail review

The automated scan of the repository reported zero errors and zero warnings. Auto-detection returned unknown. Manual classification is shape B for the operator-managed wallet and read-only for the phone. The [trust model](../issuer/README.md#trust-and-recovery) covers both. These checks do not certify a funded deployment.

| Manual checks | Disposition |
| --- | --- |
| G-05, G-07 | No user wallet login, extension or client wallet permissions. The funding wallet runs in the issuer process. |
| G-11, G-13, G-23 | Code and offline tests passed. [Transport](../issuer/publishing.mts) scopes posts to one reviewed ID, distinguishes explicit rejection from uncertain responses and checks the network independently of the browser. Actual provider behaviour needs a live rehearsal. |
| G-17, G-18 | Reference writer journals before submission. Wallet Toolbox handles reservations and aborts. Local duplicate and restart tests passed. Live interruption, rejection and coin recovery still need a funded test. |
| G-19, G-29 | Checked fee from serialized size and wallet inputs against policy, reviewed output, operation cap and rolling spend budget. Funding is external. |
| G-20, G-22 | No escrow or third-party funding flows. |
| G-24 | Reference draft wallet uses deterministic test identities and synthetic funds. No bot or automatic funding. |
| G-26, G-27, G-28, G-30 | No custom contracts. The pinned writer checks the requested output and signed history. Tests cover mismatches and invalid handoffs. |
| G-32 | Native builds, clean Studio setup and loopback server passed. There is no deploy image. |
| G-33 | **Open release gate.** Exercise issue, update, retirement, failed funding, abort and recovery against a registered funded Testnet wallet and the public index before Mainnet. |
| G-35, G-37, G-38 | No payment channels. |

Also test the production reverse proxy and public landing page, physical camera scans, printed stock, administrator access controls, recovery from backups and independently reviewed issuer grants.

## Hosted walkthrough

On 28 December 2026 the [public reader](https://vincemedia.github.io/expo-dpp-verifier/) served the deployed HTML, CSS and JavaScript from the project subdirectory. The walkthrough below passed in Google Chrome at a 390 × 844 viewport against the live public sample. The expected outcome depends on current evidence.

1. Choose **Check the sample passport**. Confirm that all five history checks pass and the issuer is unconfirmed. An incomplete result should show the actual findings and a retry action instead of the walkthrough.
2. Select **Try a mismatch**. Compare the highlighted **8** in the passport with the **9** on the simulated label. The history score should stay at five out of five.
3. Choose **What should I do?**. The advice should say to hold the delivery and ask for a matching passport. Check that the three steps fit at phone width, including the bottom actions.
4. Choose **View full report**. Expand **History and issuer checks** and **Full evidence report**. Open an individual check for its explanation. Download the evidence file and confirm that it contains the three original signed records without the simulated comparison. Choose **Download report** and verify that `localGuidance` records the receiving workflow and mismatch.
5. Choose **Back to walkthrough** and then **Start over**. Check that the comparison and workflow reset. Try the mismatch again, open the report and compare the correct serial manually. The advice should update and the report should keep the manual change.
6. Choose **New check**. An unrelated URL must leave no previous findings visible. Cancel a new check and confirm that a late response cannot replace the entry screen.

Run the [three developer examples](../examples/README.md) separately. The automated receipt test uses an in-memory Studio database. It stages the same two fictional rows twice and checks for one batch, no private cost and no issued items.
