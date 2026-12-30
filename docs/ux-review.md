# How clear is a passport check?

The biggest risk was a correct check that looked wrong. Someone could see “Checks incomplete” and “Try again when you’re online” after a successful online check. They had to decide which sentence to believe.

The revised reader answers three questions separately.

- **Does this file match the public record?** The current result names the version and offers **See what changed** when there are new entries.
- **Does the label match this file?** A mismatch stays visible when you close the form or check online. A match can still come from a copied label.
- **Who issued it?** The reader says when it can’t confirm the issuer. The info button explains why that matters.

## How to read the scores

The original screens averaged **5.0/10 for UX** and **4.3/10 for copy**, with equal weight for each captured state. Repeated themes and loading steps count separately. The lowest scores went to web results that mixed a completed online check with a request to go online.

These are my heuristic ratings of the 49 original screenshots, including dark and loading states. Numbers follow the capture order in each folder. UX measures whether someone can find the result, take the right next step and recover from a mistake. Copy measures whether a first-time reader can explain the result and its limits in everyday words. Both use a ten-point scale. A 3 risks a wrong decision, a 5 needs interpretation, a 7 is usable with friction and a 9 has a clear action and accurate limits.

The last column describes the revision. The scores are judgments from an interface review. No children participated, and reading age and task success have yet to be measured with users.

## Android

| # | Screen | UX /10 | Copy /10 | What changed and why |
|---|---|---:|---:|---|
| 01 | Live result | 7 | 5 | Replace “Issuer unconfirmed” with “We can’t confirm who issued this”. Explain the distinction from a history check behind ⓘ. |
| 02 | Product details | 5 | 5 | Lead with the item and three facts. Move codes and the remaining facts into separate sections. |
| 03 | Product information | 6 | 5 | Count missing details. Pair each icon with Listed, Missing or Private so colour is optional. |
| 04 | Record and author | 5 | 4 | Give the three times separate labels. Put long IDs and keys under Technical details. |
| 05 | Block receipt | 5 | 4 | Explain that block time is approximate and can differ from the event time. Keep the transaction link available. |
| 06 | Import evidence | 6 | 5 | Open the file picker in one tap. Show type and size before selection. |
| 07 | Older file offline | 4 | 4 | When a newer saved copy exists, say so. Otherwise offer an online check without guessing how current the file is. |
| 08 | Compare with product | 5 | 6 | Give scanning and pasting a dedicated sheet. Say where to find the code. |
| 09 | QR scanner | 6 | 6 | Add a frame, one instruction and a way to paste instead. |
| 10 | Wrong label | 5 | 5 | Keep “The codes don’t match” visible with a direct route to compare again. |
| 11 | Matching label | 6 | 5 | Explain that a copied label can match. Point to the printed serial number. |
| 12 | Finding | 6 | 5 | Pair the illustration with “Finding this passport” and a fixed cancel action. |
| 13 | Checking history | 6 | 5 | Name the task “Checking the signatures”. Hide unrelated controls until it finishes. |
| 14 | Checking updates | 6 | 5 | Say “Looking for updates” as the illustration changes. |
| 15 | Checking copies | 6 | 4 | Describe the comparison in words so the illustration can stand still with reduced motion. |
| 16 | Outdated file | 4 | 4 | Show both version numbers. **See what changed** opens just the added entries first. |
| 17 | Online receipt | 5 | 4 | Give the check time, new entries and issuer status their own view. Keep full history and checks closed. |
| 18 | Full file offline | 4 | 4 | State what passed locally. Move the original history under **Inside the file**. |
| 19 | Current file | 4 | 4 | Say exactly what matches online. Keep the limit on authenticity visible. |
| 20 | Wrong passport | 4 | 4 | Explain which two IDs disagree and offer another file. |
| 21 | Incomplete file | 4 | 5 | Say “Records are missing” and tell the reader what to ask the seller for. |

## Android in dark mode

| # | Screen | UX /10 | Copy /10 | What changed and why |
|---|---|---:|---:|---|
| 01 | Product information | 6 | 5 | Use the same icon and word pairs as light mode. |
| 02 | Block receipt | 5 | 4 | Keep long technical values out of the time comparison. |
| 03 | Compare with product | 5 | 6 | Give the input a clear focus border and the sheet a single task. |
| 04 | Unrecognised label | 4 | 4 | Return to the input with a retry hint and a scan option. |
| 05 | Unexpected fields | 4 | 4 | Explain possible editing without accusing the seller. Offer a replacement file. |
| 06 | Comparing records | 6 | 4 | Show a caption and a labelled cancel button on the same surface. |
| 07 | Current file | 4 | 4 | Use separate wording for file status, issuer and label. |
| 08 | Online receipt | 5 | 4 | Separate the time and latest entry from the list of checks. |

## Android publication examples

| # | Screen | UX /10 | Copy /10 | What changed and why |
|---|---|---:|---:|---|
| 01 | Update pending | 5 | 4 | Say the new record is still on the way. Make **Check again** primary and omit the partial score. |
| 02 | Last published record | 5 | 4 | Label the earlier version by number and warn that it can lack updates. |
| 03 | Checking an older version | 6 | 4 | State whether the signed entries match and whether newer entries exist. |
| 04 | First publication | 6 | 4 | Explain that the maker is still sharing the record and suggest trying again in a minute. |

## Web reader

| # | Screen | UX /10 | Copy /10 | What changed and why |
|---|---|---:|---:|---|
| 01 | Offline file | 4 | 3 | Replace the partial live score with a local result. Put original evidence in a versioned section. |
| 02 | Wrong label | 4 | 4 | Keep the warning in the summary even after closing the input. |
| 03 | Matching label | 5 | 4 | Describe what matches and why the item could still be different. |
| 04 | Older file online | 3 | 3 | Replace stale advice with both versions and a list of new entries. |
| 05 | Product information | 5 | 5 | Count missing fields and line up the status words. |
| 06 | Current file online | 3 | 3 | Remove the conflicting retry advice. Label online and original file reports separately. |
| 07 | Altered proof | 4 | 4 | Explain the ID mismatch in a focused error view with a file picker. |
| 08 | Missing records | 4 | 4 | Lead with the missing history and explain how to get a complete copy. |
| 09 | Block receipt | 5 | 4 | Show local dates and the time limitation before any technical IDs. |
| 10 | Pending update | 5 | 4 | Show **Check again** beside the explanation. Hide the misleading partial score. |
| 11 | Prior version | 5 | 4 | Name the version in the action and open its journey entry directly. |
| 12 | Unpublished passport | 5 | 4 | Give the delay and retry action their own view. Keep **New check** available. |

## Studio public pages

| # | Screen | UX /10 | Copy /10 | What changed and why |
|---|---|---:|---:|---|
| 01 | Publication pending | 7 | 5 | Replace publication jargon with “This passport isn’t ready yet” and a retry time. |
| 02 | Block proof pending | 4 | 4 | Lead with the serial, maker and **Check again**. Keep the earlier version secondary. |
| 03 | Prior published version | 5 | 4 | Flag the older copy and make the latest version the primary destination. |
| 04 | Proof ready | 6 | 5 | Put verification ahead of the details, journey and alternate ways to check. Keep test and retirement warnings visible. |

## Revised flow spot checks

These are separate ratings of the new views. They cover a smaller set of tasks, so a direct comparison with the full average would be misleading.

| Revised view | UX /10 | Copy /10 | Remaining friction |
|---|---:|---:|---|
| Passport file | 8 | 8 | The privacy note still assumes the reader knows what an ID is. |
| About this check | 8 | 8 | Signatures need a concrete example for readers who have never used them. |
| Compare the label | 9 | 9 | Pasting still depends on having a link available. |
| Checking online | 9 | 8 | The step is clear, but the wait depends on external services. |
| Wrong label and older file together | 8 | 8 | Two independent warnings require more attention than a single result. |
| See what changed | 9 | 8 | The maker’s original event descriptions can use specialist language. |
| Product information | 8 | 8 | The importance of a missing field depends on the type of product. |
| File recovery | 9 | 9 | The reader may need to contact the seller outside the app. |
| Web file result | 8 | 8 | Comparing a QR link and comparing a serial number remain separate choices. |

## What to test with readers

Give the reader the [earlier sample](proofs/earlier.json) and a label ending in 9 instead of 8. Ask them to find the newer entries and decide whether to accept the item. They should notice both the wrong code and the old file. Then repeat with a matching label. Ask what they still need to check in person. A good answer mentions that a copied QR can match and the maker may still be unknown.
