# Using Passcheck

[All guides](README.md) · [First check](#your-first-check) · [Results](#what-the-result-means) · [Screenshots](#a-tour-of-passcheck) · [Questions](#questions-people-ask) · [Developer guide](../README.md)

## What is Passcheck?

Imagine buying a second-hand product. The seller says it was repaired last year. Does its passport show that repair, and can you tell whether someone changed the signed history?

Passcheck reads a **digital product passport** in a browser or on your iPhone or Android phone. It checks the public history, puts the events in order and shows where evidence is missing. You can use it without an account, wallet or payment.

**Issuing passports for a business?** [Passcheck Studio](../issuer/README.md) lets one business create records, add updates and prepare customer labels. [Try a signed practice QR](studio-draft.png) on your phone without setting up a publisher.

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
> A copied QR code can lead to a genuine record. **Five passing history checks do not prove that the item in your hands is authentic.** The default build has no issuer grants. It cannot establish the truth of product claims, ownership or legal compliance.

## Scan from your phone’s home screen

Add **Quick Scan** once to jump straight to the scanner. Open Passcheck after installation, then follow the steps for your phone.

- **iPhone** — Touch and hold an empty spot on the Home Screen, choose **Edit → Add Widget**, search for Passcheck and add the [small square](screenshots/quick-scan-ios.png). To put the circular scanner under the clock, customise the Lock Screen and choose **Add Widgets**. On iOS 18 or later you can also add Quick Scan from the controls gallery.
- **Android** — Touch and hold an empty spot on the home screen, choose **Widgets**, then drag [**Passcheck → Quick Scan**](screenshots/quick-scan-android.png) into one free space. You can also edit Quick Settings and add the tile. Some phones let you put widgets on the lock screen.

Your phone may ask you to unlock it. If you prefer to keep the camera off, choose a photo or paste a link. The shortcut shows no product names, serial numbers or history.

## Your first check

**Using a browser?** On a product page that offers **Verify in this browser**, open the reader, review the link and choose **Check history**. You can compare the printed code and download the report without installing anything. For camera scanning, saved checks and offline evidence, use the app.

**Check what the label covers.** A model covers a product range. A batch or lot groups multiple items. A serial identifies one item in the record. A matching code can still have been copied.

Choose **Checking for** to switch between buying, buying second-hand, receiving a delivery, repair, recycling and evidence review. Each gives a next step based on the same findings. If **Product support** appears, it opens a website chosen by the verifier’s operator.

<table>
<tr>
<td width="69%" valign="top">

**Already have Passcheck?** Tap **Try the Hearth 10 sample** on the home screen. On the same phone, you can also save the [sample QR](hearth-10.png), select **Use photo**, review the link and tap **Check passport**.

1. The sample says **We can’t confirm who issued this** and **History checks passed**. All five history checks passed, but Passcheck can’t confirm the company behind the record.
2. Tap **Compare serial numbers**. Use **Try a mismatch** to [see exactly where the numbers differ](screenshots/serial-mismatch.png). Use **Scan serial**, choose **Use photo** inside the comparison, or type the serial. [Review the reading](screenshots/serial-photo.png) for letters and leading zeros before tapping **Check for a match**. A mismatch changes the headline and pauses warranty, repair and resale actions. If it still differs after a second look, ask the seller for the right passport.
3. Choose **Try a match**, then **Done**. Open **Warranty until**. Review the date and tap **Copy question for seller** to ask about coverage. The question includes the product name and serial. You choose where to paste it. A reported date alone cannot confirm coverage.
4. Open **Product journey** to see when the battery was installed and what changed later. Tap the firmware update for its public record.
5. Open **Repair & resale**. Choose [**Ask about a repair**](screenshots/repair.png) to prepare a message for a repair shop, or [**Buying or selling used**](screenshots/resale.png) for a handover note. Check the preview before sharing. Neither action contacts anyone automatically.
6. Tap [**History checks passed**](screenshots/history-checks.png) to explore the five checks. For the issuer question, open **Full evidence report → Not checked → Issuer authority**.

**No app installed yet?** [Open Passcheck in your browser](https://vincemedia.github.io/expo-dpp-verifier/) and choose **Check the sample passport**. Compare the same public history with [the BSVA reference reader](https://dpp.bsvblockchain.tech/verify).

</td>
<td width="31%" align="center" valign="middle">

<a href="hearth-10.png"><img src="hearth-10.png" width="242" alt="Scan this QR code with Passcheck to open the Hearth 10 example on mainnet"></a>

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
| **We can’t confirm who issued this** | The app has no independent confirmation of the issuer. | Ask the seller who issued the passport and check with that company. |
| **Check the label again** | The number you entered differs from the passport. | Check for typos. If it still differs, ask for the correct passport. |
| **Passport retired** | The last recorded event ended the passport. | Ask for a current passport. |
| **History checks passed** | All five checks passed, the record format was valid and the passport ID matched. | Compare the serial number and open the product journey. |
| **Checks incomplete** | Some required evidence was missing or a service could not supply it. | Open the affected check, then use **Check again** if the problem may be temporary. |
| **Review needed** | The public records disagree or there are signs of a newer update. | Ask the issuer for an up-to-date passport before relying on this one. |
| **Checks failed** | At least one finding failed or a public transaction copy differed. | Open the failed finding. Ask the issuer to explain the discrepancy. |

### Why does the sample say both 5 and 16?

The **five history checks** cover the signatures, permission to publish, order of updates, proof of a public record and matching copies. They explain why Passcheck trusts or questions the history. If a separate check fails, Passcheck shows that issue even when all five history checks pass.

The **[16 evidence findings](screenshots/evidence.png)** cover a wider range of questions from the BSVA working draft. Four of the history checks come from those findings. Passcheck compares transaction copies separately.

| What the sample showed | Count | How to read it |
| --- | ---: | --- |
| Passed | 7 | The available evidence supported each finding. |
| Not checked | 8 | Evidence or a trust policy was missing. This includes issuer authority and the product data. |
| Not applicable | 1 | No external credential was supplied for the credential proof check. |
| Failed | 0 | No examined finding failed in this run. |

## A tour of Passcheck

<table>
<tr>
<td width="33%" valign="top"><img src="screenshots/home-ios.png" alt="Home screen with scan, link, photo and Hearth 10 actions"></td>
<td width="33%" valign="top"><img src="screenshots/enter.png" alt="Manual entry showing the serial number extracted from a pasted GS1 link"></td>
<td width="33%" valign="top"><img src="screenshots/checking.png" alt="Hearth 10 product details appear while the phone checks its history"></td>
</tr>
<tr>
<td valign="top"><strong>Start where you are.</strong> Use the camera, pick a photo, enter an address or try the sample.</td>
<td valign="top"><strong>Check the serial.</strong> Review the number in the link before sending a lookup.</td>
<td valign="top"><strong>Follow the check.</strong> Compare the serial while Passcheck checks the public history. Use the × at the top to cancel.</td>
</tr>
</table>

<table>
<tr>
<td width="33%" valign="top"><img src="screenshots/verified.png" alt="Hearth 10 with issuer advice, serial comparison and a five-check score"></td>
<td width="33%" valign="top"><img src="screenshots/journey.png" alt="Three events from passport issue to installation and a firmware update"></td>
<td width="33%" valign="top"><img src="screenshots/unchecked.png" alt="Filtered evidence report with the reason issuer authority was not checked"></td>
</tr>
<tr>
<td valign="top"><strong>Read the result.</strong> Compare the serial on the item and check the reported warranty date.</td>
<td valign="top"><strong>Trace an event.</strong> Open the journey to see installation and maintenance events. Tap an event for its public record.</td>
<td valign="top"><strong>Explore the gaps.</strong> Filter by status, open a reason and return to your place in the result.</td>
</tr>
</table>

<details>
<summary><strong>Find a saved check, trace the evidence and share a summary</strong></summary>

<table>
<tr>
<td width="33%"><img src="screenshots/history-filter.png" alt="History filtered to passing reports on iPhone"></td>
<td width="33%"><img src="screenshots/event-reference.png" alt="The passport issue transaction under Digital signatures"></td>
<td width="33%"><img src="screenshots/summary-preview.png" alt="Preview of the Hearth 10 text summary before sharing"></td>
</tr>
</table>

Open **History** from the home screen. Search by product name, serial, GTIN, network or part of a transaction ID. Try `Hearth E3D8`. The counts above the list show which results match your search. Choose **Passed**, **Failed**, **Incomplete** or **Review needed** to narrow the list. Only available results appear. Returning from a report keeps both the search and your selection.

On the entry screen, a matching report on the selected network is available offline. A saved report shows its original check time. **Check again** starts a fresh lookup and highlights new journey entries.

To trace a check on the sample, open **History checks passed → Digital signatures** and choose **1 · Passport issued**. The event shows the original reference, passport output and block height when available. Tap the copy icon to copy the reference or **View on WhatsOnChain** to open the transaction on the report’s network. Unmatched references remain available as plain text.

Tap the share icon in the header, then [**Preview text summary**](screenshots/sharing.png) to see exactly what **Copy summary** and **Share text summary** include. The text gives the product name, time, network, results, current comparison outcome and limits. It omits the passport URL, serial field and transaction IDs. For a technical export, open **Share the full report → Share JSON report**. This includes all findings, public identifiers, journey entries, recorded product details and observation times. Filters only change what you see on screen.

</details>

<details>
<summary><strong>Saved results and dark mode</strong></summary>

<table>
<tr>
<td width="33%"><img src="screenshots/saved.png" alt="Saved result showing its timestamp and Check again action"></td>
<td width="33%"><img src="screenshots/dark-home.png" alt="iPhone home using the phone’s dark theme"></td>
<td width="33%"><img src="screenshots/dark-result.png" alt="iPhone result in dark mode after checking the Hearth 10 sample"></td>
</tr>
</table>

The app follows the phone’s light or dark appearance. It also responds to the system text size.

</details>

## When you check again

On a repeat scan, Passcheck can show matching **saved details** immediately, with the time of the earlier check. When a matching history arrives, the preview switches to the details reported in that passport. A result appears only after verification finishes. If a service is slow, you can stop the refresh and open the dated report.

The reader requests the publisher policy while finding the passport. It groups up to 20 transaction copies per request, checks each against its own transaction ID and bytes, and reuses the latest copy within that check. Each new check requests fresh public evidence. The sample button starts with the known signed ID. Scanning another issuer’s label still uses the original identifier and network rules.

Open the **…** menu on a result and choose **Pin to history**. You can pin up to five products. They stay at the top of History. **Check again** compares the signed history with the earlier one. A new entry appears in the journey. **What changed?** shows previous and current values when product details, findings or the last observed status change. A different first entry or truncated history blocks the recheck.

**No newer entry found** means the lookup found no evidence of a later update at that time. A retired passport can still have an intact history. Ask for the current passport before relying on a retired one.

### Choose what to share

| Option | What the recipient gets |
| --- | --- |
| Text | The text in **Preview text summary**. A product name can itself include an identifier. |
| Image | A dated card. Supported Mainnet links include a QR code with the public item ID. Check the destination first. |
| JSON report | A readable snapshot of the findings and identifiers. It carries no independent signature. |
| Evidence file | The transaction evidence and any supplied publisher policy for repeating local checks. This file may disclose additional public data. |

<div align="center">
<img src="screenshots/share-card.png" width="290" alt="Passcheck image shared from a saved Hearth 10 sample with the check time, QR code and limits">
</div>

### Repeat a check offline

1. Open a saved result and choose **… → Check saved evidence offline**. If the file was shared with you, choose **Enter link → Open an evidence file** and pick the evidence JSON under 6 MB.
2. Choose **Compare with product**. Scan the label or paste its link. A copied label can match, so check the printed serial number too.
3. Choose **Check for updates** to check the public records. If there are new entries, choose **See what changed**. **Inside the file** shows the original copy. Opening a file leaves History unchanged.

Older reports and large records may lack replay data. Storage favours keeping the dated report over its attached evidence. A live recheck can obtain another copy.

The main consumer screens follow the phone’s English, Dutch, German, French or Spanish locale. English is the fallback. Some detailed guidance, technical findings and exports remain in English. Product data keeps its source language.

## Questions people ask

<details>
<summary><strong>Can I scan any product QR code?</strong></summary>

Passcheck reads supported public passports on the BSV Association indexes. A QR that points to a shop, menu or ordinary web page may have no passport. Passcheck does not open the scanned website. Unsupported QR text stays on the device.

For a GS1 Digital Link, supply a 14-digit product code and a serial number. A bare path such as `01/09522156492290/21/792B7797E3D8` also works. If an issuer gave you a different public identifier, choose **Enter link → Advanced options → Use an exact passport ID**. This mode sends the identifier you enter to the selected index. Keep private information out of it.

</details>

<details>
<summary><strong>Why are the scanned link and signed ID different?</strong></summary>

A product page can display a record stored under another identifier. On Hearth 10 the page starts with `dpp.bsvblockchain.tech/passport/`. The signed ID starts with `dpp.bsvb.net/`. Each carries the same product code and serial. Open **Product details** to compare them.

The reader only tries this lookup for recognised resolver paths or a bare item key. The returned ID must use HTTPS and a [recognised resolver](../src/identity.ts). If the issuer uses a different host, enter their full signed ID. A matching serial alone cannot establish that two records belong to the same item.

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
