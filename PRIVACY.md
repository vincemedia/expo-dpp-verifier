# Passcheck privacy

Draft for the release owner to review before publication · 27 December 2026

Passcheck checks public digital product passports. No account, payment, wallet, advertising or analytics service is required.

### Camera, photos and clipboard

Quick Scan opens the scanner in Passcheck. The widgets and system controls show no product data, perform no background lookups and never use the camera themselves.

The camera reads a QR code on your phone. A supported camera scan starts a public lookup automatically. You can choose a picture instead. Passcheck reads it locally and lets you review the link before checking. It does not send the image to the passport service. Pasting reads the clipboard only when you tap Paste. Text entered to compare serial or batch numbers stays in memory on the device.

### BRC-280 practice files

The built-in transfer-hold example and approved snapshot files are checked locally. They do not enter the phone’s recent history. A shared proof contains public identifiers, signed records, funding data and any public observations. A report can reveal product details and public keys. Review it before sharing. Studio saves practice snapshots in its local workspace. Any enrolments packaged into a mobile or web build are public to its users.

### Product fields and restricted files

The device or browser checks the selected encrypted file locally against the recorded fingerprint. Passcheck does not decrypt, upload or add the file to history or reports. Mobile file selection may create a temporary cache copy which the app removes after comparison. Reports include public field summaries and transaction references. A link to an earlier version contains a public product identifier and transaction reference. Review these before sharing.

### Public checks

A check sends a passport identifier or product and serial numbers to the selected BSV Association index at [Mainnet](https://dpp-overlay.bsvb.net) or [Testnet](https://dpp-overlay-testnet.bsvb.net). A distributor can replace the index or configure a backup. A backup can receive the same query when the primary service is unavailable. The evidence report lists the service used. Exact ID mode sends the full public ID. Avoid entering private information. The sample also makes live requests.

WhatsOnChain receives block heights, transaction IDs and output references. Chaintracks receives block heights. These services can see your IP address and the timing of requests. The operator of each service controls its own logs. Network observers may be able to link a serial number to a particular item. Scanning does not open a label’s website. Opening a transaction in a browser is a separate choice.

### Browser and optional services

The browser reader keeps the current check in memory. An HTTPS label host can see the URL path in its logs. A prefilled link in a URL fragment stays in the browser until a user chooses to check it or open the app. Browser history and downloads may retain public IDs. A website opened from Product support sees the request to its configured destination. The reader does not append scanned identifiers to support links.

If configured, directory hosts receive a request for the signed public directory without a product identifier. The phone or browser stores the last signed snapshot separately from reports. Clearing browser site data or app data also removes the local directory version floor. A verifier may reuse previously matched historical transaction copies in memory for five minutes. The latest transaction and spend status require live checks.

### Optional related evidence

The starter has no external credential service enabled. On a configured live passport, choosing **Check related evidence** sends the public passport ID and network to the organisation’s resolver. The reader retrieves supported public credentials and sends them to the configured verification service. That service may contact issuer, licence and credential status services. These requests may reveal which product you are checking. Review both hosts before proceeding.

The reader keeps these results in memory for up to five minutes of use. A shared JSON report can include credential IDs, issuers, domain names, field names and status results. The original proof file excludes these observations. An embedded widget runs in its host page. Only use a site you trust.

### Saved checks

The phone app keeps up to 20 results on the device, including saved identifiers, times and, when space allows, public signed transaction data. Pins count towards that limit. The history is not a secure vault. Device backups may include app data depending on the platform and settings. Delete individual results or clear History. That cannot erase public records or copies already shared.

### Offline and sharing

Opening a proof or comparing its label runs locally. Choosing **Check for updates** sends the public passport ID and record references to the verification services. The original file and the scanned comparison stay on your device. If the distributor configured a Studio origin, live checks for matching labels also request publication status from that issuer’s public history endpoint. Your document picker may retrieve a file from a cloud provider you select. Imported evidence is not added to History. Shared text includes the recorded product name. A card may include a QR code with a serial number and link. Reports and evidence files contain public identifiers and may contain information about people. Check the preview and destination first.

The app keeps temporary exports in cache for handoff, clears them on report deletion and removes exports older than a day on the next launch. Other apps or recipients can keep their copies.

### Contact

The publisher must provide a monitored privacy contact and a public policy URL before release. Do not send a passport ID or a serial number in a support request unless needed.

### Optional serial recognition

**Scan serial** and **Use photo** inside the label comparison use Apple Vision on iOS and bundled ML Kit text recognition on Android. Passcheck processes the selected photo locally and tries to remove the temporary picker copy after reading. The original photo remains under the control of the camera or photo library. Passcheck does not add the image or typed serial to saved reports. Text summaries and result cards can include the comparison outcome. Review any message or file before sharing it.
