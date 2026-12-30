# Evidence and trust

[All guides](README.md) · [Check a sample](https://vincemedia.github.io/expo-dpp-verifier/) · [Approval policies](integration.md#configure-the-decision)

## How verification works

The reader implements the public token-history path for record versions 1 and 2 of the [BSVA working draft at `515820c`](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md). The starter’s five history checks are an application policy.

The reader decodes the index’s transaction evidence, binds it to the requested identifier and reconstructs one ordered history. It calls `verifyPassportEvidence()` with the expected subject, policy, validators and public evidence sources. The [BSVA verification contract](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md) reports individual findings. Keep those findings visible when you customise the summary.

| History check | Code | Evidence |
| --- | --- | --- |
| Author signatures | `actorSignatures` | Each entry’s signature and author key |
| Publisher permission | `publisherSignatures` | Publisher countersignatures and the signed policy in force at the recorded time |
| History links | `linkage` | The relationship between consecutive passport transactions |
| Block inclusion | `inclusion` | Merkle proofs checked against block header roots |
| Transaction copies | `copies` | A separate Passcheck comparison of transaction bytes against WhatsOnChain |

Four of these come from the **16 protocol findings**. Use `statusOf(result, 'copies')` for the additional comparison. Preserve all four finding states — `pass`, `fail`, `unknown` and `not-applicable`.

[`outcome()`](../src/verify.ts) evaluates these rules in order.

1. **Failed** if any protocol finding or copy comparison fails.
2. **Review** if the latest observation is `superseded` or `conflicting`.
3. **Partial** if any history check, `recordEncoding` or `subjectBinding` has yet to pass.
4. **Passed** otherwise. An unknown latest state or a retired passport can still have a passing history.

The on-screen headline comes from the [selected policy](../src/policies.ts) and [consumer assessment](../src/assessment.ts). It combines the history outcome with the issuer, lifecycle, latest update, format and a voluntary label comparison. A mismatch changes the advice and sharing preview immediately. It never rewrites the protocol findings or saves the entered number. A match cannot override a revoked issuer or retired passport. History filters refer to the recorded checks. A saved report has no active label comparison.

Adapt [productNotes()](../src/productUse.ts) to your service process. A repair enquiry includes a serial when present. The resale note leaves that field out. Review each message before using the system share sheet. Neither flow submits a claim or transfers ownership.

The mobile reader does not retrieve separate credential, claim, anchor or private acceptance packages. [BSVA conformance requirements](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/conformance.md) cover more than this integration. Select and test the requirements applicable to your deployment.

[Check a claim or replay an earlier version](verification-tools.md) for field provenance, encrypted file comparison and proof export.

## Trust model

- **Reader.** Users rely on the installed app or the JavaScript served by the site, the configured sources, operator keys and issuer directory. The reader has no signing keys, wallet grants or payment path. It never submits transactions or decides payment finality.
- **Network.** WhatsOnChain supplies transaction copies, spend observations and block headers. Chaintracks supplies a second header source. One valid source can cover an outage. Disagreement fails inclusion. A zero-confirmation entry lacks the required block proof. The phone does not validate the full header chain or model miner collusion.
- **Freshness.** A spend lookup without a match requires a matching tip transaction copy before Passcheck reports no newer entry found. An index can still omit records. A successful check describes what the reader observed at that time.
- **Privacy.** The index sees the public identifier or GS1 key. Other providers receive transaction references or heights. Photos are processed locally. [History](../src/history.ts) stores up to 20 reports in unencrypted app storage, subject to size limits. Review [PRIVACY.md](../PRIVACY.md) before deployment.
- **Offline use.** A saved report is a dated snapshot. [`replayEvidence()`](../src/verify.ts) recomputes local findings from a `passcheck-1` evidence bundle. The file supplies its own subject. Compare it with the original label. Inclusion, independent copies and current spend status require live sources. Use the evidence export for replay. The JSON report export contains the findings for inspection.

## Decisions in integrations


Run `npm run test:packages` to build three local npm packages and test core from a clean TypeScript project. [Installation examples](integration.md) cover Node, React, React Native and browser deployment. The same [client](../src/client.ts) drives the Expo reader. Run this example from the checkout to try warehouse receiving.

```sh
npx tsx -e "import { createVerifier, receivingPolicy, SAMPLE, outcome } from './packages/verifier-core'
createVerifier().verify(SAMPLE).then(result => console.log({
  history: outcome(result),
  receiving: receivingPolicy.evaluate(result)
}))"
```

Expect a passing history and a receiving decision of `review`. The fictional sample cannot authorise a delivery. Your organisation still needs to match the delivery to its order and decide what physical inspection is required.

- **Choose a workflow.** [Six policies](integration.md#configure-the-decision) cover purchasing, second-hand sales, receiving, repair, recycling and evidence review. **Checking for** changes the advice on an open report. Use [product actions](integration.md#connect-product-services) to offer manuals, warranty, recall, repair, parts, care and recycling services on approved domains.
- **Control a request.** Pass `{ network, signal, progress }` to `client.verify(link, options)`. Cancel on navigation. Treat provisional product details as unverified. Only a resolved report contains findings.
- **Handle errors.** [InputError and EvidenceError](../src/identity.ts) cover unsupported input and unusable evidence. [NotFound and SourceError](../src/sources.ts) cover empty lookups and service errors. An unavailable source can also leave a finding unknown.
- **Recheck.** Use `client.verify(previous.requested, { network: previous.network, exact: previous.exact, previous })`. It rejects changed or missing earlier outpoints. New scans start independently. A client keeps up to 128 previously corroborated historical copies in memory for five minutes. It always requests the latest copy and reruns the protocol, policy, header and spend checks. Use `cacheMs: 0` to disable reuse or `client.clearCache()` to clear it. The mobile limit stays at 100 entries. The standalone client accepts 1–500 entries and a configurable timeout up to five minutes. Public source limits still apply.
- **Measure before rollout.** Run `npm run benchmark` for cold and repeat preview and completion timings. [Pilot checklist](adoption.md) includes catalogue matching, device timing and customer comprehension.
