# Plan a deployment

[All guides](README.md) · [Evaluate fit](fit.md) · [Pilot exercises](adoption.md) · [Release checklist](release.md#release-checklist)

Start with a read-only pilot on one product range. Assign an owner to each decision below. Public issuance is a separate workstream and can stay with an existing publisher.

## Production readiness

| Area | Evidence in this repository | What your team still needs to demonstrate |
| --- | --- | --- |
| Public verification | [Pinned draft, five history checks and independent findings](verification.md), offline vectors and a live sample | Confirm target draft, required findings, network, identifiers and profile coverage against real products |
| Browser | [Hosted sample](https://vincemedia.github.io/expo-dpp-verifier/) with mismatch, receiving and report downloads | Host the reviewed build, configure allowed sources, test outages, browser support and branded links |
| iOS and Android | [Simulator and emulator checks](qa.md) for scanning paths, saved reports, evidence and decision guidance | Physical camera tests, accessibility, actual release signing, domain association and store review |
| Issuer authority | [Scoped grants and signed directories](integration.md#signed-issuer-directories) with tests for rollback and expiry | Approve real keys, monitor freshness and exercise rotation, revocation and directory loss |
| Enterprise integration | [Three working examples](../examples/README.md) including a draft connector | Map real fields, enforce decisions on your own system, test retries and reconciliation with your POS or ERP |
| Publishing | [Draft lifecycle and operator approval tests](../issuer/README.md) | Establish publisher access, protect secrets, fund and recover the operator wallet, rehearse on Testnet before Mainnet |
| Data protection | [Request and storage inventory](../PRIVACY.md) | Review public fields, service terms, logs, retention, privacy contact and user notices |
| Scale and continuity | Bounded lookups, retry handling, optional replica, offline replay and sample timings below | Load-test realistic histories within provider quotas, rehearse failover, monitor incomplete results and restore backups |

The hosted demo is an evaluation service. No availability commitment, official certification or approval of any real issuer is implied. The default reader can show a passing history alongside unconfirmed authority.

## Measured performance

Five consecutive runs of [the benchmark](../scripts/benchmark.ts) on 28 December 2026 used Node 24.19.0 on macOS and the three-entry Hearth 10 mainnet sample. Each run created a fresh client, checked the printed sample URL and immediately rechecked the previously bound subject. Times are milliseconds from the start of verification. Preview data carries no verdict.

| Measurement | First check | Repeat check |
| --- | ---: | ---: |
| Median time to preview | 1,214 ms | 845 ms |
| Median time to completed report | 4,767 ms | 4,366 ms |
| Completion range | 4,759–4,895 ms | 4,362–4,406 ms |
| Fetch calls per check | 9 | 8 |
| Historical copies reused per check | 0 | 2 |
| Passing histories | 5 of 5 | 5 of 5 |

The repeat check also skips the initial alias lookup by using the previously established subject. This experiment cannot isolate the effect of caching. The earlier exploratory run took 4,971 ms on first check and 6,938 ms on repeat. A repeat can be slower. Neither median met the proposed three-second completion target. These observations cover one network and one short history. They cannot establish phone, browser, high-load or long-history performance.

<details>
<summary>Raw timings and reproduction</summary>

| Pair | First preview | First complete | Repeat preview | Repeat complete |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1210 | 4767 | 838 | 4379 |
| 2 | 1205 | 4759 | 848 | 4366 |
| 3 | 1214 | 4761 | 845 | 4364 |
| 4 | 1230 | 4792 | 874 | 4406 |
| 5 | 1314 | 4895 | 843 | 4362 |

After `npm ci`, run serially against the public sample. Respect service quotas and pause if the provider rate-limits your requests.

```sh
for i in 1 2 3 4 5
do
  npm run benchmark
done
```

Record failures and incomplete checks alongside successful runs. Measure the scanner and saved report separately on representative devices.

</details>

## Cost worksheet

The repository charges no per-scan software fee. The browser and phone read evidence without spending funds. Use your own provider quotes, test volumes and staffing estimates. Public endpoints used for a demo do not guarantee free production capacity.

| Cost centre | What to estimate | When it applies |
| --- | --- | --- |
| Implementation | Engineering days × loaded day rate, plus onboarding, design, security review and tests | Initial rollout and major upgrades |
| Reader delivery | Static hosting, transfer, domain, builds, signing, distribution and accessibility testing | According to the platforms you ship |
| Evidence providers | Index, transaction, header and directory requests by plan, bandwidth, retention, support and redundancy | Every live deployment |
| Issuer operations | Publisher onboarding, wallet operations, backups, database, monitoring, recovery drills and transaction fees | If you issue records or contract a publisher |
| Business operations | Grant reviews, incident handling, support, dispute handling and manual exceptions | Ongoing |

Estimate monthly reader traffic from live scans plus rechecks, multiplied by **measured calls to each provider** for your mix of products. Include peak scans per minute, retries, history length and downloads. The fetch counts above combine multiple services. Some charge per request, others by capacity or contract.

Estimate publication volume from issued items plus signed updates and retirements. For example, 1,000 individual issues, 150 updates and 10 retirements produce 1,160 planned record operations. Estimate transaction fees using representative serialized writes and your current fee schedule. Account for additional wallet and recovery operations separately. Confirm the exact fee and spend limit at approval. A scan does not create another write.

## Run and maintain the service

1. **Keep the demo separate.** The [Pages workflow](../.github/workflows/demo.yml) deploys only the static browser build from the original repository. Forks must choose their own deployment, privacy links, operator contacts and signing identities. The public site has no Studio routes or operator credentials.
2. **Monitor decisions.** Count lookup failures, incomplete evidence, unknown authority, conflicting headers, expired directories and time to preview and completion. Prefer aggregate counts. Avoid retaining raw serials, full URLs or downloaded reports in telemetry.
3. **Handle outages.** Preserve previous findings with their original time. Mark unavailable evidence unknown. Hold dependent actions, retry within service limits and check the replica policy. Never turn an old result into a live approval.
4. **Rehearse recovery.** Keep issuer signing material server-side. Test restoration and reconcile interrupted writes before retrying. Follow [Studio recovery](../issuer/README.md#trust-and-recovery) with the operator responsible for publication.
5. **Upgrade deliberately.** Record the target draft revision and package versions. Review [profile coverage](configure.md#3-support-your-product-profiles), regenerate validators, rerun upstream vectors, compare old and new results on representative labels and repeat device tests before shipping. Keep a rollback build and versioned public trust configuration.

## Pilot results

The current evidence consists of technical tests and sample measurements. No independent developer timing study, real customer comprehension study or production partner rollout has been recorded. The [pilot worksheet](adoption.md) defines tasks and captures observations. Publish aggregate results only with authorisation, including participant count, product types, failed tasks and changes made.
