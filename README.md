<div align="center">

<img src="assets/passcheck.png" width="72" alt="">

# Passcheck

**Give customers and staff a way to check a product’s history for themselves.**

An open-source Digital Product Passport (DPP) verifier starter for teams implementing the [BSV Association working draft](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md).

**[Try the live demo](https://vincemedia.github.io/expo-dpp-verifier/)** · [Watch the 64-second tour](docs/media/passcheck.mp4) · [Build your own verifier](#build-your-own-verifier)

Browser · iOS · Android · TypeScript · [Apache 2.0 code](LICENSE)

</div>

## Would you accept this delivery?

The passport passes all five history checks. Does it belong to the item in the box?

<table>
<tr>
<td><img src="docs/screenshots/story-pass.png" width="255" alt="Five history checks pass. The issuer remains unconfirmed."></td>
<td><img src="docs/screenshots/story-wrong.png" width="255" alt="The passport ends in 8 and the printed label ends in 9. The score remains five out of five."></td>
<td><img src="docs/screenshots/story-receive.png" width="255" alt="Hold the delivery and ask the supplier for a passport that matches the label."></td>
</tr>
</table>

**One digit changes the decision.** The passport ends in **8** and the label ends in **9**. Hold the delivery and ask the supplier for a matching passport.

[Try the walkthrough](https://vincemedia.github.io/expo-dpp-verifier/) with **Check the sample passport**. Hearth 10 is fictional. Its signed records are live on BSV mainnet, so a service outage can leave checks incomplete. Choose **View full report** at any step to inspect or download the evidence.

[Mobile walkthrough](docs/reader-guide.md) · [Tour captions](docs/media/passcheck.vtt)

**Evaluating the BRC-280 draft?** In the [demo](https://vincemedia.github.io/expo-dpp-verifier/), open **Check your own passport → Try a BRC-280 transfer hold**. See why a signed history can still block a handover. [Supported editions, test vectors and Studio setup](docs/brc-280.md).

[Test four import files](docs/proofs/README.md) · [Trace a product claim to its signed version](docs/verification-tools.md) · [Try changing the evidence](docs/verification-tools.md#see-what-tampering-looks-like) · [Read the public proof API](docs/verification-tools.md#read-studios-public-endpoints)

## Where does verification help?

Imagine a jacket that gets repaired and sold again. Each person has a different question about the same history.

```mermaid
flowchart LR
  A["Maker<br/>Issue a passport"] --> B["Warehouse<br/>Match the delivery"]
  B --> C["Buyer<br/>Check the label"]
  C --> D["Repairer<br/>Review prior work"]
  D --> E["Next owner<br/>Check repair history"]
  E --> F["Recycler<br/>Review materials"]
```

A manufacturer or authorised publisher records updates. A reader can inspect those entries later. The passport can only show events someone recorded. A repair entry still needs supporting evidence if the quality of the repair matters.

| Question | What the reader can establish | What you still need |
| --- | --- | --- |
| Did the signed history change? | Signatures, links, publisher permission, block inclusion and transaction copies | Evidence for claims that may have been false or omitted |
| Who issued it? | Whether the first signing key matches an approved issuer grant | Independent checks on the business and its authority |
| Is this the right product? | Which model, batch or item the record identifies and whether the entered code matches | Physical inspection, since a label can be copied |
| Is it current? | Whether the available public evidence showed a newer entry | A fresh lookup before relying on an old report |

A passing history cannot certify authenticity, ownership, safety or regulatory compliance. [See the trust model](docs/verification.md#trust-model) and [when a product page is enough](docs/fit.md#when-is-a-product-page-enough).

## Build your own verifier

Start with one label and one decision. Keep your existing catalogue, ERP, checkout and stock systems.

**Create a branded app** from a local checkout after `npm ci`.

```sh
npm run create -- ../my-reader --id org.example.reader --name "My Reader"
```

[Choose product rules, connect a credential service or embed the web widget](docs/organisation.md). Use **Product journey** to move between versions and **Product claims** to see where a value came from. Additional GS1 and credential status checks require an explicitly configured service.

| Your starting point | First step |
| --- | --- |
| We are testing 1Color passports | [Issue a practice item and replay its proof in a fork](docs/brc-280.md#create-a-working-example-for-your-fork) |
| We already publish BSVA passports | [Check one label against its expected signed ID](docs/adoption.md#can-an-operator-use-their-own-labels) |
| We have a catalogue and no passports | [Create a local draft, record a repair and scan it again](issuer/README.md#try-it-locally) |
| We have an existing website | [Add a verification link to a product page](examples/README.md#1-add-a-check-to-a-product-page) |
| We want to integrate with a POS or ERP | [Try the receiving and catalogue examples](examples/README.md) |
| We already have a mobile app | [Install the TypeScript core, React hook or React Native summary](docs/integration.md#react-and-react-native) |
| We want our own branded scanner | [Run the Expo app](docs/setup.md#run-the-mobile-app) and [customise it](docs/configure.md) |

## Quickstart

Install Node.js 24 and npm. No mobile SDK, API key or publishing wallet is needed for this check.

```sh
git clone https://github.com/vincemedia/expo-dpp-verifier.git
cd expo-dpp-verifier
npm ci
npm run example -- receiving
```

With the sample services available, look for these fields in the output.

```text
next: 'hold'
ordered: true
comparison: 'mismatch'
history: 'passed'
```

[Read the decision code](examples/receiving.ts). Change the printed serial in [the example inputs](examples/run.ts) to end in 8 and run it again. The label now matches. The delivery still stays on hold because the sample is fictional, issuer authority is unconfirmed and the format is unchecked.

Working offline after setup? Run `npm test`. For a live check of your own public label, use `npm run check:label -- "$PRINTED_URL" "$EXPECTED_SIGNED_ID" main`. Supply the expected ID independently from your catalogue. [Setup and troubleshooting](docs/setup.md).

## How it works

The BSVA draft defines how to represent signed passport records and report findings. BSV provides public transaction evidence. Passcheck checks the supplied records locally and applies your organisation’s rules to the result.

```mermaid
flowchart TD
  A["Your catalogue or ERP"] -->|Selected public fields| B["Publisher or optional Studio"]
  B -->|Signed records| C["BSV network and passport index"]
  D["Label or public link"] --> E["Verifier on device or in browser"]
  C -->|History and transaction evidence| E
  F["Independent public sources"] -->|Headers, copies and spend status| E
  G["Your issuer directory and policy"] --> E
  E --> H["Findings, next action and report"]
```

Choose the [decision policy](docs/integration.md#configure-the-decision) for purchasing, resale, receiving, repair, recycling or evidence review. Connect [approved support links](docs/integration.md#connect-product-services) for manuals, recalls, parts and service. Enforce business actions in your own system.

## Is it ready for our organisation?

The live reader supports public records v1 and v2 of the BSVA working draft on Mainnet and Testnet. It depends on public providers for live evidence. The separate [BRC-280 trial reader](docs/brc-280.md#choose-the-right-reader) verifies enrolled General 2 Testnet snapshots. It cannot confirm live settlement or whether a token is still unspent.

The starter ships with no approved production issuers. Studio is optional. Public issuance requires a publisher, a funded operator wallet and explicit approval. BRC-280 practice issuance stays local and uses simulated funding.

Before rolling out, test your own labels, choose who can approve issuers, review privacy and plan for unavailable services. [Readiness and costs](docs/operations.md) · [Measured performance](docs/operations.md#measured-performance) · [Pilot exercises](docs/adoption.md).

## Documentation

| [Understand](docs/README.md#understand) | [Try](docs/README.md#try) | [Build](docs/README.md#build) | [Operate](docs/README.md#operate) |
| --- | --- | --- | --- |
| [Fit and trade-offs](docs/fit.md) | [Live demo](https://vincemedia.github.io/expo-dpp-verifier/) | [Three integrations](examples/README.md) | [Release checklist](docs/release.md#release-checklist) |
| [Evidence and trust](docs/verification.md) | [Reader guide](docs/reader-guide.md) | [Configure your fork](docs/configure.md) | [QA results](docs/qa.md) |

## Contributing and licences

For a verification change, include a minimal public or fictional fixture, the relevant draft revision, expected individual findings and a regression test. Run `npm run check` and `npm test`. Keep real customer identifiers, keys and private evidence out of issues and fixtures.

The starter code uses the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [PATENTS](PATENTS). The Expo foundation was adapted from [BSV Browser](https://github.com/bsv-blockchain/bsv-browser). The app icon comes from a BSVA demo and the sample artwork from the BSVA DPP reference project. Review the separate [Open BSV asset licence](assets/LICENSE) and [fixture notices](tests/fixtures/NOTICE) before redistributing them.
