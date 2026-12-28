# Portable General reader

Adapted under the included licence from [BSVA dpp, revision a62e4ae](https://github.com/bsv-blockchain/dpp/tree/a62e4ae34a7d64ba3d444e9b83b741a9cae4fe93/packages/dpp-protocol/oneColor). This directory contains the General item and model reader and the fixed publisher expectations schema. Keep the upstream notices with redistributions.

Passcheck imports the published protocol helpers, uses extensionless local imports for Metro, compiles pinned schemas at install time, removes the optional lot adapter, uses portable copies of JSON maps, checks input sizes and annotates array accesses for strict TypeScript. It does not require the Node file system or execute code from the processor URI.

The [synthetic test vectors](https://github.com/bsv-blockchain/BRCs/blob/38052ea02adde2d43bd9bc3818729c5af6ed7f87/media/0280-vectors.json) are checked into the test fixtures unchanged. Recheck the file digest, all example histories and challenge outcomes on every upgrade.
