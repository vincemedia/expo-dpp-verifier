# Passcheck guides

[Project overview](../README.md) · [Try the live example](https://vincemedia.github.io/expo-dpp-verifier/) · [Watch the tour](media/passcheck.mp4) · [Captions](media/passcheck.vtt)

Start with one question your team needs to answer. For example, would you accept a delivery if the signed history passed every check but the printed serial differed by one digit?

[Generate a branded reader, embed the widget or configure organisation checks](organisation.md)

## Understand

For a product owner or engineer deciding whether independent verification adds value.

- [Screen review](ux-review.md) rates 49 states and explains which warnings and actions to keep visible when you customise Passcheck.
- [When to use Passcheck](fit.md) compares a product page, a private database and a verifiable history. It covers costs, vendor dependencies and limits.
- [Evidence and trust](verification.md) explains the five history checks, the 16 protocol findings, freshness, issuer authority and offline replay.
- [Check a claim, a file or an earlier version](verification-tools.md) includes the tampering demo, TypeScript examples and public proof API.

- [BRC-280 compatibility](brc-280.md) covers the separate 1Color Testnet reader, practice issuance, handover restrictions, independent inspections and proof replay.
- [Readiness and measured performance](operations.md) separates tested behaviour from the work each organisation must do.

## Try

For someone with a browser, a product label or a draft catalogue.

1. [Check Hearth 10](https://vincemedia.github.io/expo-dpp-verifier/). Choose **Try a mismatch** and **What should I do?** to see the receiving decision. Open **View full report**, download the report and compare its local guidance with the history checks.
2. [Read a passport on a phone](reader-guide.md). Compare a label, review the product journey or open [a practice QR](studio-draft.png).
3. [Make a draft in Studio](../issuer/README.md#try-it-locally). Record a repair and scan the updated draft. Test that the old comparison code fails.
4. [Run a pilot](adoption.md) with an unfamiliar developer, an operator and a customer. Start by matching a real public label to its expected signed ID.

## Build

Choose the smallest part that fits your workflow.

| I want to… | Start here |
| --- | --- |
| Add one link to my product page | [Product page example](../examples/README.md#1-add-a-check-to-a-product-page) and [browser hosting](integration.md#browser-and-https-labels) |
| Hold a delivery for review | [Receiving example](../examples/README.md#2-hold-a-delivery-for-review) and [decision policies](integration.md#configure-the-decision) |
| Import my catalogue or connect a POS | [Catalogue example](../examples/README.md#3-stage-a-catalogue-import-for-an-operator) and [Studio integration contract](../issuer/INTEGRATIONS.md) |
| Reuse verification inside another app | [Install TypeScript, React or React Native components](integration.md) |
| Fork the mobile app | [Build and Quick Scan](setup.md), [branding and label formats](configure.md) and [product support actions](integration.md#connect-product-services) |
| Approve issuers and support my data | [Issuer grants, schemas and providers](configure.md) and [signed directory updates](integration.md#signed-issuer-directories) |

## Operate

For teams responsible for live deployments.

- [Readiness matrix and cost worksheet](operations.md) for sizing a pilot and assigning responsibilities.
- [Publisher setup and recovery](../issuer/README.md#before-public-issuance) for an operator-controlled wallet and a separate Testnet rehearsal.
- [Privacy](../PRIVACY.md) for public requests, local storage and exports.
- [Regression tests and troubleshooting](setup.md#test-your-implementation), [device QA](qa.md) and [release checklist](release.md#release-checklist) for upgrades and distribution.

For documentation maintainers, the [tour source](../film/README.md), [silent walkthrough](media/passcheck-quick.mp4) and [mobile screenshots](screenshots) are available separately.
