# Build a verifier for your organisation

## Start with one product

Use Node.js 24 in a Git clone of this starter. Choose a new folder and an app ID you control. The generator runs locally and leaves the original checkout intact.

```sh
npm ci
npm run create -- ../harbour-reader --id org.harbour.reader \
  --name "Harbour Reader" --accent "#124977" \
  --config examples/organisation.json
cd ../harbour-reader
npm ci
npm run check
npm test
npm run build:web -- --pages
```

With a native development environment ready, run `npm run android` or `npm run ios`. The [example configuration](../examples/organisation.json) starts in test mode and uses the receiving workflow. The Hearth sample always uses mainnet. For a consumer app omit `--config`. Run `npm run create -- --help` in the original checkout to see all flags.

- **Identity.** The new app uses your display name, Android package, iOS bundle ID and folder name as its default link scheme. Use `--scheme` to choose another. Replace the sample artwork, review translated copy, update support links and review the privacy notice before distribution.
- **Trust.** The new project starts with empty issuer approvals and 1Color enrolments. Use `--issuers reviewed.json` only with your own reviewed [issuer directory](configure.md). The generator leaves out the source Git history, local environment, native builds, local Studio data and deployment workflows. Review custom changes to tracked source before sharing a generated fork.
- **Configuration.** Edit [src/organisation.json](../src/organisation.json) and rebuild. Use `--network main` or `--network test` and `--purpose` to override the file when generating. The existing `EXPO_PUBLIC_VERIFICATION_POLICY` build setting takes precedence over the configured purpose. The packed TypeScript core ships with empty organisation settings. Pass settings to its helper functions explicitly.

## Check a change or an individual claim

Open **Product journey**. Drag between versions or use the arrows. The selected event, date and changed values update together. Expand a version to inspect all its public details. On the web use the slider or its arrow keys. A repair can add a new event while every product field stays the same.

Open **Product claims** and search for a word such as “manufacturer”. Each card links a value to the entry that most recently introduced it, its recorded time and its signing key. An unchanged field may come from an earlier signer. The key on the first entry determines who issued the passport. A signature can’t tell you if the manufacturer’s statement is true.

## Apply your own product rules

The `profiles` object accepts a key such as `textile@1` matching the public payload's profile and version. The `*` rules cover unmatched profiles. Each rule has a public field name, a human-readable label and a kind.

| Kind | Accepted value |
|---|---|
| text | Nonempty string, optionally restricted to `choices` |
| number | Finite number with optional inclusive `min` and `max` |
| boolean | Either true or false |
| list | Nonempty array with a value in every entry |
| date | Calendar date in YYYY-MM-DD format |
| url | HTTPS URL without embedded user credentials |
| serial | Exact printed serial as encoded in the passport identifier |

An optional field can be missing. A supplied value still has to meet its rule. Format checks never prove a real-world claim. This small rule set complements the existing BSV profile schemas. Full SHACL and arbitrary JSON Schema execution are outside this helper.

Set `policy.requireProfile` to require matching field rules. Use `itemOnly`, `requireLabel`, `bothHeaders` or `maxMinutes` for additional checks. Choose a baseline workflow from purchase, resale, receiving, repair, recycling and compliance. Extra requirements can hold a result for review. They can never override a failed signature, retirement, mismatch or another baseline restriction. The baseline may be stricter than your settings. Check the returned gaps when integrating a POS or ERP. Evaluate them again at the time of acceptance.

## Embed the verifier on a website

Host **all** of the generated `dist/web` directory together over HTTPS. Open `embed.html` there for a working example. Place these two elements on a product page, adjusting the path to your deployment.

```html
<script type="module" src="/passcheck/widget.js"></script>
<passcheck-verifier
  network="main"
  passport="https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8">
</passcheck-verifier>
```

Omit `passport` for an empty input. Each instance has its own controls and styles. Changing a parameter clears the old result and cancels work. The component waits for a click before looking up an ID. File checks run locally. The `passcheck-complete` event contains `network`, `offline` and the entry count. It signals completion only. An embedding page controls the JavaScript it runs, so give customers a link to an independently hosted reader as well.

## Connect related credentials

This integration is off by default. It requires a resolver you operate or explicitly trust and an [EECC-compatible verifier](https://github.com/european-epc-competence-center/vc-verifier/tree/main/api) with a configured GS1 root of trust. Run the services behind HTTPS, configure CORS for your reader and restrict outbound credential and context retrieval on the server. Keep service secrets on the server.

Add an `evidence` object to the organisation configuration. The following entries are illustrative. Replace the URLs, product number, DID and first BSV signing key with independently reviewed values.

```json
{
  "evidence": {
    "resolver": "https://records.example/evidence",
    "verifier": "https://checks.example/api/verifier",
    "bindings": [{
      "network": "main",
      "origin": "https://brand.example",
      "gtin": "09522156492290",
      "key": "02aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "did": "did:web:brand.example"
    }]
  },
  "policy": {
    "requireGS1": true,
    "requireCredentials": ["recycledContent"]
  }
}
```

1. On a live result choose **Product claims → Related evidence → Check related evidence**. The app shows the two destination hosts before sending data. The resolver receives a GET with URL-encoded `subject` and `network` parameters.
2. Return an [RFC 9264 link set](https://www.rfc-editor.org/rfc/rfc9264.html) with the exact passport URL as anchor. The app considers up to eight distinct HTTPS links on the resolver origin. It recognises dpp, dcc, dfr, dte and gs1 relations and credential media types. Links must be absolute with no query, fragment or credentials. Public credential URLs on other hosts need a resolver-side integration.
3. Return a JSON-LD Verifiable Credential at each supported target. The reader sends one credential at a time in a JSON array to the configured endpoint. GS1 ProductDataCredential and KeyCredential go to its `/gs1` route for [GS1 rules and licence-chain checks](https://github.com/european-epc-competence-center/vc-verifier-rules). The service must be able to resolve the required chain. Other JSON-LD credentials use the base endpoint. JWT and encrypted credentials are unsupported by this adapter.
4. The reader requires positive proof results, an applicable validity period, the matching product or item, the configured issuer binding and a successful credential status check. A GS1 result must identify the same credential, pass its rules and have no failed nested results. Supported revocation entries are BitstringStatusListEntry, StatusList2021Entry and RevocationList2020Status. Missing status remains unknown. A failed status lookup can also indicate service failure, so it never proves cancellation on its own.
5. The public BSV report stays independent. A linked signing domain means a checked credential used a configured web DID. Only the installed issuer directory can grant passport issuer approval. A GS1 licence check applies to a product number. The physical label can still be copied.

Example resolver response for an item and a separate product-level GS1 credential:

```json
{
  "linkset": [{
    "anchor": "https://brand.example/01/09522156492290/21/A1",
    "dcc": [{"href":"https://records.example/claims/A1","type":"application/vc+ld+json"}],
    "gs1": [{"href":"https://records.example/products/09522156492290","type":"application/vc+ld+json"}]
  }]
}
```

The item credential must have a single `credentialSubject.id` equal to the full passport URL. For `requireCredentials`, fields are matched by exact scalar name and value on that subject. Supply only credentials whose signed contexts cover those fields. This is a value comparison and relies on the service for signature coverage. A GS1 product credential may instead use `https://id.gs1.org/01/{gtin}`. That model-level credential alone cannot back item-specific claims.

Reports show related evidence separately. The app expires the result after at most five minutes or sooner at credential expiry or a shorter configured maximum. An offline file or a saved report cannot inherit a current external check. Recheck before making a decision. Test a valid credential, a wrong GTIN, an unbound issuer, revocation, expired evidence and an unreachable status service against your own deployment before relying on it. The repository tests simulate service responses.
