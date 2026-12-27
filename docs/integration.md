# Bring Passcheck into your product

[All guides](README.md) · [Live demo](https://vincemedia.github.io/expo-dpp-verifier/)

Start with a single label. Decide what your user needs to do, who can approve an issuer and what evidence is required. Keep every unknown visible. A verified history can still describe a different physical item.

## Choose a surface

| Goal | Build | Output |
| --- | --- | --- |
| Check a link without installing an app | `npm run build:web` | Static [browser reader](../packages/verifier-web) in `dist/web` |
| Embed verification in TypeScript | `npm run build:packages` | Three locally installable npm tarballs in `dist/packages` |
| Add a scanner, offline history or serial recognition | [Run the Expo app](setup.md#run-the-mobile-app) | iOS and Android reader |
| Create a draft, add a repair and scan it | [Run Studio](../issuer/README.md) | Separate issuer workspace |

Build with Node 24 after `npm ci`. The build scripts use the shell environment. Export public configuration before building. Run `npm run test:packages` for a clean external TypeScript install and offline replay of the three-entry fixture. These packages are local build outputs. No registry account is needed.

### TypeScript

Install the tarball from the consuming project. Adjust the relative path for your checkout.

```sh
npm install ../expo-dpp-verifier/dist/packages/passcheck-verifier-core-1.0.0.tgz
```

```ts
import { createVerifier, receivingPolicy, outcome } from '@passcheck/verifier-core'

const client = createVerifier({ timeoutMs: 45000, maxEntries: 100 })
export async function inspect(link: string, expectedId: string, signal: AbortSignal) {
  const result = await client.verify(link, { network: 'main', signal })
  if (result.subject !== expectedId) throw Error('Wrong catalogue entry')
  return {
    result,
    history: outcome(result),
    decision: receivingPolicy.evaluate(result)
  }
}
```

A receiving check stays pending until someone compares the label. Call `receivingPolicy.evaluate(result, 'match')` only after a real comparison. Supply `'mismatch'` for a difference. Supply the third argument `true` for saved reports. Local decisions never rewrite the protocol findings. Record `decision.missing` alongside the findings and checked time. Keep decisions advisory until you have validated the workflow with your operators.

For custom sources, pass `connect(network, signal, retrying)` returning [Connections](../src/sources.ts). Keep a separate client for each adapter and trust configuration. The packaged core excludes the fork’s bundled issuer grants. Supply your own trusted `trustProviders` or configure the Node process. The web and Expo reference builds include the fork’s bundled grants.

### React and React Native

Install `passcheck-verifier-react-1.0.0.tgz` alongside core in an existing React app. React Native apps can also install `passcheck-verifier-ui-1.0.0.tgz`. Use the same build version for all three.

```tsx
import { Pressable, Text } from 'react-native'
import { createVerifier } from '@passcheck/verifier-core'
import { useVerifier } from '@passcheck/verifier-react'
import { VerificationSummary } from '@passcheck/verifier-ui'

const client = createVerifier()
export function CheckLabel({ link }: { link: string }) {
  const { state, check, cancel } = useVerifier(client)
  if (state.status === 'checking')
    return <Pressable onPress={cancel}><Text>{state.message} · Cancel</Text></Pressable>
  if (state.status === 'done')
    return <VerificationSummary result={state.result} purpose="receiving" />
  return <Pressable onPress={() => check(link)}>
    <Text>{state.status === 'error' ? 'Check failed. Try again' : 'Check label'}</Text>
  </Pressable>
}
```

Mount the component with `key={link}` when switching products. The hook cancels replaced checks and ignores late replies after unmount. Preview data is provisional. Give the user a route to the full findings through `onEvidence` in your app. For the complete reference screen see [Report](../src/Report.tsx).

## Browser and HTTPS labels

Serve the contents of `dist/web` at the root of a dedicated HTTPS origin. The reader runs the same signature, history, block and transaction comparisons locally. It needs CORS access to the chosen services. Allow only your configured providers and the public evidence endpoints in your hosting policy. Do not proxy arbitrary label URLs. The user can paste a link or open a prefilled page. Merely landing on a page does not trigger a verification request.

- **Existing product page.** Link to `https://verify.example/#link=` plus `encodeURIComponent(publicPassportUrl)`. Append `&network=test` inside the fragment for Testnet. Studio can generate the button when its server has `PUBLIC_VERIFIER_ORIGIN=https://verify.example`. The public page remains a manufacturer statement until an independent check runs.
- **Direct label.** Route GET requests under `/01/`, `/passport/` and `/u/` to the reader HTML without rewriting the address in the browser. Preserve JSON responses for the association files. If using Studio’s public product pages on the label host, keep those routes there and use a separate verifier origin.
- **Installed app.** Set `EXPO_PUBLIC_PASSPORT_ORIGIN=https://labels.example` for your own label domain. Rebuild the native projects with [app.config.js](../app.config.js) and provision the iOS Associated Domains entitlement. HTTPS handling is disabled by default. Opening a supported link only fills the review form and preserves the phone’s selected network.
- **Prove domain control.** Set the same origin, `APPLE_TEAM_ID` and `ANDROID_SIGNING_SHA256` for the web build. Use the actual 10-character Apple app ID prefix and the colon-separated SHA-256 certificate fingerprint of the installed release, including Play App Signing if used. Host both files from `dist/web/.well-known` at the label domain root as JSON over HTTPS without redirects. Check [Apple’s association guide](https://developer.apple.com/documentation/xcode/supporting-associated-domains) and [Android’s asset links guide](https://developer.android.com/training/app-links/configure-assetlinks). Test with a real signed install and a phone without the app. No private signing keys go in these settings.

## Configure the decision

Set `EXPO_PUBLIC_VERIFICATION_POLICY` to choose the initial workflow. A reader can switch via **Checking for**. This changes guidance only. It cannot grant permissions or authorise an ERP action. Enforce any required policy independently in your integration.

| Value | Expected evidence beyond the common checks | Next task |
| --- | --- | --- |
| `purchase` (default) | Item and matching serial | Check the product and receipt |
| `resale` | Item and matching serial | Review repairs and ownership evidence |
| `receiving` | Matching batch or serial | Match the purchase order and quantity |
| `repair` | Item and matching serial | Confirm service history and parts |
| `recycling` | Model, batch or item | Confirm material and local handling |
| `compliance` | Both header services at each height | Review evidence with the responsible specialist |

The common checks require a complete passing history, matching subject, known issuer authority, covered format, current source observations and an active production record. A bad GTIN check digit, mismatch, sample, Testnet, saved or offline report cannot pass the workflow. The default maximum age is five minutes at evaluation. Evaluate again immediately before acting. A model or batch cannot establish the history of one unit. Use [definePolicy](../src/policies.ts) to add required findings, select scopes, set `maxAgeMs` or require both header services. Preserve the independent findings even if your own decision is stricter.

## Signed issuer directories

For small pilots use the [bundled directory](configure.md#2-configure-issuer-authority). To update grants without rebuilding, pin the directory signing public key independently of the issuer and the passport. The snapshot format below belongs to this starter. It does not confer BSVA endorsement.

```dotenv
EXPO_PUBLIC_TRUST_SOURCES='[{"id":"makers","url":"https://trust.example/directory.json","signer":"<compressed-public-key>","minimumVersion":7}]'
```

Publish an envelope with a UTF-8 string `payload` and hex DER `signature`. On the directory operator’s own signing service, construct the payload once. Preserve that exact string in transit.

```ts
const payload = JSON.stringify({
  format: 'passcheck-directory-1', source: 'makers', version: 7,
  issuedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
  records: reviewedGrants
})
const signature = directorySigningKey.sign(payload).toDER('hex')
const envelope = JSON.stringify({ payload, signature })
```

Use the BSV SDK’s message signing convention shown in the [fixture test](../tests/directories.test.ts). Keep signing credentials outside every reader build. Use the same grant and revocation rows as the bundled list. Publish complete snapshots with increasing positive versions and UTC timestamps including milliseconds. Rotate the pinned signer through a controlled app update. Keep snapshots under 512,000 characters and set short expiry windows appropriate to your revocation policy.

The reader combines configured sources. An explicit revocation wins, inconsistent issuer names stop verification, and an unavailable directory cannot silently widen authority. During outages the last signed, unexpired version can be displayed as cached. Cached authority cannot satisfy the live workflow. Offline file replay never fetches a directory. Storage resets remove local version history, so ship a minimum version when needed. A custom [TrustProvider](../src/directories.ts) is trusted code and is responsible for authenticating its own source. Never load pins or provider addresses from passport data.

## Connect product services

Set `EXPO_PUBLIC_PRODUCT_ACTIONS` to a JSON object. No destinations ship enabled. The example uses a reserved domain and fictional GTIN. Replace both before building.

```json
{
  "origins": ["https://support.example"],
  "links": [
    {"kind":"manual","gtin":"09522156492290","url":"https://support.example/manuals/model-10"},
    {"kind":"recall","url":"https://support.example/recalls"}
  ]
}
```

Available kinds are `manual`, `warranty`, `recall`, `care`, `repair`, `parts` and `recycling`. Filter by exact `subject`, `gtin` or `issuerKey`. An issuer filter needs a passing issuer authority check. The reader never inserts scanned identifiers into a URL. Use destinations you control, avoid open redirects, and review their privacy practices. Buttons open an external site only on a user action. A link does not establish a recall or warranty outcome.
