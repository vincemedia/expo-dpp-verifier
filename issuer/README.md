# Passcheck Studio

Studio gives a single business a catalogue and a signing workflow for individual items. The customer uses [Passcheck](../README.md), which has no access to the operator wallet. The two sides can run on different devices and networks.

[Public history and proof endpoints](../docs/verification-tools.md#read-studios-public-endpoints) let another application read a specific published version without operator credentials.

## Try it locally

Use Node 24 and npm at the repository root.

```sh
npm ci
npm run issuer:setup
npm run issuer:test
npm run issuer
```

Open [127.0.0.1:4178](http://127.0.0.1:4178) on the same computer. The default workspace is local and unauthenticated. Any process running on this computer could access it. Use fictional information only.

For the [BRC-280 Testnet trial](../docs/brc-280.md#create-a-working-example-for-your-fork), expand **BRC-280 practice passport** on an active local draft. Download its separate proof and setup. This uses fresh identities and simulated funding. It never broadcasts or changes the original history. [Wallet preflight](brc280.mts) and [EPCIS inspection](inspection.mts) are available to Node integrations.

| Operator action | Customer experience |
| --- | --- |
| **Try an example** and save the product | Shared product details include model, maker, public contact, materials, care and guarantee. |
| Enter a serial and create a signed draft | Scan the preview in the app or transfer the PNG and choose **Use photo**. [Example PNG](../docs/studio-draft.png) |
| Enter the [six characters from the phone](../docs/screenshots/mobile-draft.png) in Studio | A match identifies the same draft version. A different code means you should check the serial and rescan the latest QR. |
| **Add update** and describe a repair or change to care instructions | A fresh preview or evidence file includes the new signed event. The previous snapshot stays unchanged. |
| **Retire passport** and explain why | The journey ends. Studio refuses further updates. |

Use **Import a catalogue → Map my columns** for a fictional export with different column names. Confirm every suggested mapping. Choose **Skip** for unrelated fields. The browser rewrites the preview locally when you apply the mapping. Only submit after reviewing the remaining rows. Issuance still requires an individual serial.

The five-step practice guide resumes from your draft catalogue. Match the first code, record an update and match the new code to finish. Use the suggested serial or choose your own. The confirmation stays in this browser tab and applies to one revision only. It does not authenticate a phone or grant authority. The example PNG belongs to its own draft and will have a different code from yours.

For a **live** passport, run the public checks and open **Request issuer review**. Send the downloaded request to the organisation distributing the verifier for [independent review](../docs/configure.md#2-configure-issuer-authority). The request contains public details only. Do not send a private key.

Use **Evidence file** if the history outgrows a QR. Choose **Enter link → Open an evidence file** in Passcheck. The mobile reader limits evidence to 6 MB and 100 entries. It cannot establish current network status from a file. Draft codes contain public test data and have no customer URL. The reserved host `draft.passcheck.invalid` is intentional.

Draft mode uses the BSVA reference test wallet, synthetic funding, a local index and a SQLite journal in `issuer/data/drafts.sqlite`. Restarting Studio replays the journal. Drafts cannot be promoted. Stop Studio before copying local data for backup.

## What this release covers

- One operator, business, product prefix, wallet and network per installation. Run one writer process. Keep Testnet and Mainnet installations separate.
- BSVA `general@2` products with an individual GTIN and serial combination. Separate serials have separate histories. A saved product is a reusable template. Check it before saving. Existing records keep their original facts.
- Signed issue, update and retirement with a review before every write. Updates can add a public event and change care instructions. Publication is permanent. Keep personal data, customer identities, invoices and confidential details out of every field.
- Product facts are manufacturer statements. A link can be copied. This system cannot certify the physical item, ownership, legal compliance or a sector-specific battery passport. Staff roles, ownership transfer and independent certification are outside this starter.

## Work with a product range

Start with **Import & review batches → Use sample data**. Validate the rows, create signed drafts and choose **Check this batch**. Use **Checks & labels** to find missing evidence, publication issues or failed checks. Live Mainnet label sheets require fresh checks for every selected item.

The [integration guide](INTEGRATIONS.md) covers CSV templates, JSON import, POS and ERP adapters, signed webhooks and recovery. Connections are optional. The [adapter](adapter.mts) is designed to copy into your own backend. Lifecycle updates support sales, repairs, refurbishment and recycling. Retirement remains a separate final action.

## Before public issuance

Start with a dedicated Testnet workspace. Live network writes, publisher admission, funded wallet recovery and public HTTPS hosting need an operator-run rehearsal. The included automated tests run without spending any funds.

1. Establish the business identity, domain control and product numbering rights. Use fictional items and prefix `952` on Testnet. For Mainnet, verify the company licence and GTIN assignment independently. A matching prefix and check digit only test the number's format.
2. Provision and back up a dedicated managed BRC-100 wallet and the business identity secrets. Register the wallet's public publisher identity with the selected [BSVA index](https://github.com/bsv-blockchain/dpp/blob/515820c/docs/deployment.md). Obtain operator-issued submission and callback tokens. Use the same wallet on the same network. Studio checks index admission at startup.
3. Use your wallet operator's supported funding procedure and confirm the wallet has spendable outputs. Funding and registration are external operations. Studio does not request wallet credentials in a browser, register itself or fund itself.
4. Configure a dedicated MongoDB database and persistent wallet file with restricted permissions and tested backups. Supply settings to the **issuer process only** through a secret manager or protected process environment. Never put operator secrets in Expo, source control, browser storage or a shared terminal transcript.

| Setting | Required value in publishing mode |
| --- | --- |
| `PASSCHECK_MODE`, `LIVE_PUBLISHING` | `publish`, `true`. With no mode selected the server always uses drafts. |
| `BSV_NETWORK` | `testnet` or `mainnet`. Leave `NETWORK` unset. |
| `PASSPORT_HOST` | Dedicated lowercase hostname you control, without scheme or path. It becomes part of the permanent ID. |
| `ISSUER_NAME`, `ISSUER_CONTACT` | Public business name and a public contact address or site. |
| `GS1_PREFIX` | `952` on Testnet. Use your licensed 6–12 digit company prefix on Mainnet. Enter a full licensed GTIN-14 when the prefix leaves no item digits. |
| `INDEX_URL` | Testnet uses `https://dpp-overlay-testnet.bsvb.net`. Mainnet uses `https://dpp-overlay.bsvb.net`. |
| `INDEX_SUBMIT_TOKEN`, `INDEX_CALLBACK_TOKEN` | Credentials for that publisher registration. |
| `MONGO_URL`, `MONGO_DB`, `WALLET_FILE` | Private Mongo connection, database name and an absolute wallet database path outside the repository. |
| `ISSUER_ACCESS_TOKEN` | Dedicated high-entropy operator token. The unlock screen keeps it in memory until reload. |
| `WALLET_ROOT_KEY`, `BRAND_ROOT_SECRET`, `MANAGED_IDENTITY_SECRET` | Independently provisioned reference wallet and managed identity secrets. Use separate high-entropy values, at least 32 characters each. The wallet root uses the reference wallet's 64 hexadecimal character format. |
| `SPEND_CAP_SATOSHIS` | Positive integer for the rolling 24-hour limit. Studio also caps each reservation at 2,000 satoshis and the workspace at 10 publications per minute. |
| `WOC_API_KEY` | Required for Mainnet header access. |

Run `npm run issuer`. Bind the service to loopback and access Studio locally or by a protected SSH tunnel to the same port. Use the displayed `127.0.0.1` origin. Set `PUBLIC_VERIFIER_ORIGIN` to a separate HTTPS origin hosting the [browser reader](../docs/integration.md#browser-and-https-labels) to enable **Verify in this browser**. The public-facing proxy must terminate TLS, reject unknown hosts and forward only GET requests for `/01/<GTIN-14>/21/<serial>`, `/studio.css`, `/heading.ttf` and `/body.ttf`. Set the upstream Host to the exact public hostname. **Never expose the loopback origin, root dashboard, /integrations or /api routes through that proxy.** Confirm a public request to `/api/workspace` is denied.

## Rehearse and release a label

1. Confirm the network badge, product details and physical serial. Prepare the transaction. Review the ID, action, network, fee, all output amounts, scripts and transaction ID. Approve only the intended transaction. Approval expires after 90 seconds.
2. Check the journal and use **Run public checks**. Compare the exact HTTPS ID in a second installation of Passcheck on Testnet. Record an update, check again, then retire the fictional item. Verify that retirement and interrupted writes keep printing locked. Check the public page with a regular browser too.
3. For an independently verified company name, use **Request issuer review** after checking the public record. The exported request contains public details only. A distributor must independently check the business, GS1 rights, domain, first transaction and signing key before installing a scoped [issuer grant](../docs/configure.md#2-configure-issuer-authority). Publisher registration and an issuer grant are separate decisions.
4. Once the rehearsal and recovery checks pass, provision a separate Mainnet installation. Issue the actual item. **Print label** appears after an active Mainnet history matches every journal outpoint and passes the five public checks, product format, identifier binding and latest-state checks. A missing company grant stays visible as unconfirmed. Verify a printed proof against the physical item before releasing a batch.

A customer scanning the HTTPS QR with a normal camera sees the maker's public page and a link into Passcheck. Anyone can use the dedicated app directly to check the latest history. An update keeps the same product URL. Rechecking an old label after retirement shows the ended record.

## Trust and recovery

The operator controls the signing keys, wallet, journal, host and public claims. Staff with the Studio token can authorise irreversible spending. The app checks public history independently using its own trusted index keys. The website itself is a view of the manufacturer's journal.

The pinned [BSVA reference writer](https://github.com/bsv-blockchain/dpp) is staged with its notices by [prepare.mjs](prepare.mjs). The adapter limits wallet submissions to the reviewed transaction. The writer journals before submission. Studio reserves the reviewed fee plus one satoshi before posting. Ambiguous or rejected attempts may consume that budget until the window expires. A POST response cannot unlock a label. Network acceptance and later evidence of inclusion are distinct checks.

- If approval fails, refresh the catalogue first. If a transaction is pending, use **Check publication status** for the same ID. Preserve the journal and transaction ID. Avoid creating a replacement. Unresolved or disputed transactions require operator investigation.
- Keep the service running for index and proof delivery. If a public check fails, check network choice, publisher admission, proof delivery, journal consistency and public sources. Never bypass the label gate.
- Back up MongoDB, the wallet database, managed secrets, issuer registration and DNS configuration as a consistent set. Rehearse restoration in isolation. Never run two writers against the same business simultaneously. A changed signing identity, wallet, domain, prefix or network requires migration planning.

See [QA and outstanding release checks](../docs/qa.md#business-issuance-and-customer-handoff).
