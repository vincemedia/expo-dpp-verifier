# Pilot a verifier with your organisation

[All guides](README.md) · [Measured results](operations.md#measured-performance) · [Live demo](https://vincemedia.github.io/expo-dpp-verifier/)

Run these exercises before treating the starter as ready for your workflow. Each target is a proposed pilot criterion. No external participant results are implied. Use fictional or approved public data, obtain consent, and record anonymous observations.

## Can an unfamiliar developer integrate it in 30 minutes?

Give a developer the README, Node 24 and an empty TypeScript project. Start timing when they open the repository. Ask them to install the local core package, check the sample, explain its five history checks and return a receiving decision. Stop when they can show the history passed and receiving still needs evidence. Record setup time, the first point they needed help, and any source edits. A maintainer can sanity-check packaging with `npm run test:packages`. That command installs the tarball in a temporary project and replays local evidence.

## Can an operator use their own labels?

Ask the issuer for a printed URL, expected signed ID and network independently. On a machine approved to send that public identifier, run the following command.

```sh
npm run check:label -- "$PRINTED_URL" "$EXPECTED_SIGNED_ID" main
```

Use `test` for Testnet. A nonzero exit indicates an error, a catalogue mismatch or a history that needs review. A zero exit only means an active history matched the catalogue with a current observation. Review the separate issuer, format and workflow fields. Avoid logging real labels in CI. Try an intentionally different expected ID and confirm it fails. Check one of each scope your organisation issues. A model-only QR must never be treated as an individual item.

In a local Studio workspace, import a fictional CSV with different header names, a leading zero and an irrelevant column. Map and remove the extra field, review the result, sign a draft, compare the code, add a change and scan again. The old code must fail on the new revision. Ask the operator to identify what still requires the live publisher. [Rehearse on Testnet](../issuer/README.md) separately with an authorised operator.

## Can a customer explain the result unaided?

Give participants a product label and no instructions beyond “Would you rely on this record? Show me how you decided.” Try the browser first with no app. Repeat on the phone with a matching and mismatched label, then a saved report. Ask what changed, who can vouch for the issuer, whether the product is genuine, and what they would do next. Record their first answer verbatim without identifiers. Count any claim that a passing history proves a genuine item as a critical misunderstanding. Repeat with a second product category before generalising.

## Does checking feel timely?

Run `npm run benchmark` for the public sample or append `-- "$PRINTED_URL"` for a public mainnet label. The harness reports time to provisional preview, completion, number of requests and reused copies. Measure scanner and saved-report timings on devices separately. Collect cold and repeat runs on both Wi-Fi and mobile data. Track failures and rate limits alongside median and 95th percentile times. Keep sessions serial to respect shared service quotas.

Starting targets for a pilot are scanner ready under 500 ms when warm, saved report under 200 ms, provisional details under one second and a typical live result under three seconds. These are goals. A fully checked result depends on the network, evidence length and provider quotas. Do not show a pass early.

| Session | OS or runtime | Task and scope | Time to first useful content | Time to decision | Needed help | Correct explanation | Next change |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Anonymous ID | | | | | | | |

## Publish pilot findings

Keep names, links, order numbers and product identifiers out of the public record. Get approval for any quotations or case study. Include the build revision and date, how many people attempted each task, how many completed it unaided, how many mistook an intact record for a genuine product, and which actions they chose. Report dropouts and source failures. Keep participant timings separate from automated network measurements. Link the approved findings from [Pilot results](operations.md#pilot-results).
