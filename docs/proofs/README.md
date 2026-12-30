# Test a Passcheck evidence import

Save the raw JSON file. On a phone choose **Enter link → Open an evidence file**. In the [web reader](https://vincemedia.github.io/expo-dpp-verifier/) open **Check your own passport** and choose the file action.

| Fixture | Expected result |
| --- | --- |
| [Complete sample](valid.json) | Three linked records with matching author signatures. Offline status stays limited. |
| [Earlier version](earlier.json) | One valid record. Only a separate reference, such as the complete sample, establishes that later entries exist. |
| [Incomplete file](incomplete.json) | No records. Reject with `PROOF_INCOMPLETE`. |
| [Altered passport ID](altered.json) | The claimed serial was changed. Reject with `WRONG_PASSPORT`. |

Use [expected.json](expected.json) for automated tests. The sample contains a fictional product with real public Mainnet records. Live availability and the latest version can change.

## Compare a label, then check online

1. Open the earlier file. Select **Compare with product**. Scan the original QR on a phone or paste `01/09522156492290/21/792B7797E3D8`. Change the final digit to 9 and compare again. Both comparisons run locally. A match establishes only that the identifiers agree. Someone could copy a QR code.
2. Select **Check for updates**. The reader sends the public ID and record references to the configured services. It keeps the original file on the device. It checks the signed transaction and output at each position and compares any supplied block proofs with the public history. An omitted or changed record stops the check.
3. If the file is older, choose **See what changed** to read the new entries. **Inside the file** always shows the original version. A later update or retirement takes precedence over a successful signature check. Confirm the issuer and any product claims separately.

## Integrate the reader

```ts
import { createVerifier, compareProofLabel, checkProofOnline, EvidenceError } from '@passcheck/verifier-core'

const reader = createVerifier()
const signal = new AbortController().signal
try {
  const local = await reader.replay(data, signal)
  const comparison = compareProofLabel(local, scannedLink)
  if (comparison === 'match' && userRequestedOnlineCheck) {
    const { state, message, current } = await checkProofOnline(reader, data, signal)
    // Show the file result alongside the fresh public report.
  }
} catch (error) {
  if (error instanceof EvidenceError) console.warn(error.code)
  else throw error
}
```

The [JSON Schema](passcheck-1.schema.json) describes the portable envelope, records and optional publisher policy. Importers reject unknown properties, including embedded verdicts. Keep your application metadata in a separate object. The schema allows 500 records for configured readers. The app defaults to 100 and limits picked files to 6 MB. The reader also checks canonical Base64, record decoding, exact identifiers, linkage and signatures. Validate the returned findings even when parsing succeeds.

| Error code | Suggested recovery |
| --- | --- |
| `UNSUPPORTED_FORMAT` | Request the original supported evidence edition. |
| `INVALID_FILE` | Request an unmodified export without extra fields. |
| `INVALID_RECORD` | Check the BEEF bytes and output index. |
| `LIMIT_EXCEEDED` | Check the configured reader limit. |
| `PROOF_INCOMPLETE` | Request the complete history or retry a missing public proof. |
| `WRONG_PASSPORT` | Compare the expected ID with the original label. |
| `HISTORY_MISMATCH` | Investigate conflicting histories or block proofs. Retain the earlier report. |
| `CHECK_FAILED` | Review the remaining evidence error before proceeding. |

The separate BRC-280 trial uses an enrolled origin, a different proof format and its own independent inventory. Use [the trial guide](../brc-280.md) for those files.
