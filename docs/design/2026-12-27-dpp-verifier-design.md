# Passcheck

A reader scans a label, pastes a link or tries the historical Hearth 10 passport. Show the subject and supplied history first. Keep sources, comparisons and the full report available without asking the reader to interpret a transaction ID.

## Decisions and boundaries

* This standalone app uses BSV Browser’s Expo 57 and React Native 0.86 foundation from dpp-dev (dfe1eaf). A separate repository keeps wallet code, credentials, signing, browser tabs and earlier experiments out of the reader. No server, customer accounts, spending permissions, key custody, issuance, contracts, payments, broadcasts or repair writes. The repair note informed the journey and offline design.
* The phone runs the [BSVA working draft verifier](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md) with a pinned reference package. Use public mainnet reads for the supplied sample. Testnet has its own index, explorer and signed policy. Never send a scanned link to its host. The public index sees the requested identifier. The explorer sees transaction IDs, output numbers, block heights and the reader’s network address.
* Signed subject, author signatures, publisher authorisation at entry time, linkage, inclusion proofs and byte comparison must agree before presenting a passing history. Check supported evidence against the expected identifier. Keep missing evidence, failures and unsupported identifiers distinct. Distinguish the phone's checks from what the explorer observed about the last output. A printed label can be copied. Physical authenticity, issuer authority, ownership, compliance, completeness and current status cannot be assumed.
* Use the current DPP web app's warm neutrals, navy dark theme, cobalt actions, magenta sample marker, Outfit headings and Geist body and machine text. Prioritise a single scan action, manual fallback, on-device history and an exportable report. Never require a camera grant on launch.

## Experience review

| Experience | Pattern and decision |
| --- | --- |
| [BSVA verifier](https://dpp.bsvblockchain.tech/verify) | Try sample returned three entries and five passing history checks. Keep that denominator separate from the sixteen detailed findings. |
| [Hearth 10](https://dpp.bsvblockchain.tech/passport/01/09522156492290/21/792B7797E3D8) | Put the model, serial, record scope and service journey near the result. Label the historical sample and its fictional details. |
| [Passcheck](https://gba-battery-passport.vercel.app/01/09522606077312/21/007731/) | Put supporting evidence behind the finding. Preserve timestamps when viewing saved reports. Its credential format and demonstration data are separate. |
| [Circularise](https://www.circularise.com/digital-product-passports) | Separate public information from restricted evidence. Only request public information. |
| [EON](https://eon.xyz/) and [Arianee](https://www.arianee.com/) | Keep item identity visible across its lifecycle. Leave enterprise catalogue and onboarding flows outside the scanner. |

The last three are public product descriptions. No logged-in product evaluation or comparative performance claim is implied. Test scan-to-answer, paste-to-answer, permission refusal, source loss, identifier mismatch, and rechecking after offline use.

## Follow-up comparison

We compared public examples and documentation against three tasks a buyer can complete on one phone. We prioritised features that work with the existing signed subject and public transaction history, without adding an account, a new verification service or a new trust assumption.

| Buyer’s task | Reference experience | Passcheck decision |
| --- | --- | --- |
| Read a code received in a message | [QRKit’s GS1 validator](https://useqrkit.com/gs1-digital-link-validator) decodes a packaging photo locally. It covers the label-reading step. | Use the system photo picker and Expo’s QR reader. Require one code and let the reader review the decoded identifier before lookup. |
| Compare the record with the item | [Keyban’s buyer verifier](https://docs.keyban.io/interfaces/white-label/verify-dpp-as-buyer/) includes attribute comparison. [GS1’s guidance](https://ref.gs1.org/guidelines/digital-signatures/1.1.0/#page=40) distinguishes a plausibility check from a security marking. | Compare the typed serial exactly with the serial decoded from the signed GS1 ID. Keep the result on screen and outside the evidence report. A printed serial can be copied. |
| Inspect one history entry independently | [Orobo’s public battery passport](https://www.orobo.io/dpp/8490ff24-d43a-4079-a9fc-ca6c83ba39a0) offers a transaction explorer. [Transpareo](https://transpareo.com/en/transpareo-time-machine) puts version evidence behind a verification badge. | Keep the overview short. Expand a journey entry for its output index and a direct link built from the BSV network and transaction ID. WhatsOnChain also supplies the comparison copy, so this is another view of the same source. |

Issuer directories and private credential checks require additional trust policies or evidence sources. They remain outside this round.
