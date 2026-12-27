# Does your organisation need independent verification?

[All guides](README.md) · [Live demo](https://vincemedia.github.io/expo-dpp-verifier/) · [Costs and readiness](operations.md)

A buyer asks whether a repair was recorded before a resale. Your service database has an answer. The buyer wants to check the history without a login to that database. Passcheck is useful when that distinction matters to the decision.

## When is a product page enough?

A QR code can do an excellent job of opening care instructions, an editable product description or the latest manual. If that is the whole task, keep the page. A private database also works well when everyone shares one trusted system and your audit process meets their needs.

Consider Passcheck when a second organisation needs to inspect a signed history, compare it with a physical label and apply its own rules. A supplier and a customer might agree on which entries were recorded but disagree on whether a delivery should be accepted.

| Capability | A QR link to a page by itself | A BSVA history checked by Passcheck |
| --- | --- | --- |
| Read product information | The site displays its current content | The reader displays selected fields from the supplied records |
| Detect changes to signed records | Requires additional evidence or controls | The reader checks signatures, history links, block inclusion and transaction copies |
| Decide whose signatures count | Depends on the site's identity controls | The verifier operator can approve or revoke specific issuer keys |
| Work with existing systems | The page can read from a catalogue | Your system can supply public inputs and retain business rules |
| Inspect the evidence later | Depends on retention and export features | A user can keep signed evidence and replay local checks |
| Establish physical authenticity | A link can be copied | A valid signed record can also be linked from a copied label |

## What changes over a product's life?

Take a jacket. The manufacturer assigns a serial and publishes a passport. A warehouse checks the label against a purchase order. A buyer asks whether the issuer is recognised. A repairer checks the recorded materials before quoting for a replacement zip. A later buyer looks for the repair entry. A recycler checks the recorded composition and asks for handling instructions.

An authorised publisher must record the repair for it to appear. Studio can record an update, while the verifier remains read-only. A missing entry cannot tell you whether the repair happened. A recorded repair cannot establish workmanship. Ask for the receipt or inspect the jacket when that affects the decision.

## Questions from an adoption review

### Why use BSV? Could we use another database?

A database can already support audit logs, signatures and access controls. This starter is for teams that want to check records using the [BSVA working draft](https://github.com/bsv-blockchain/dpp/blob/515820c7ea9a5cbe7df51093d33e77bc351826b2/spec/verification.md). The reader reconstructs the supplied history and checks transaction evidence against public BSV data. A second party can run its own verifier and choose which issuers it accepts. The trade-offs include publisher operations, public data exposure, network dependencies and keeping up with a changing draft.

### Must we replace our ERP or issue new QR codes?

Keep stock, invoices, ownership records and customer data in their current systems. [Map selected public fields](../examples/README.md#3-stage-a-catalogue-import-for-an-operator) at the boundary. An existing QR can work if the supported identifier resolves to the intended signed subject. A generic product page with no signed history cannot be verified simply by pasting its URL. Check one existing label before reprinting anything.

### Do our customers need cryptocurrency? What will we pay?

A customer can open the browser reader without an account, wallet or payment. The reader submits no transaction. An issuer running live Studio needs a registered publisher, a funded operator wallet and infrastructure. Hosting, providers, integration, support and ongoing reviews have separate costs. [Estimate them for a pilot](operations.md#cost-worksheet).

### Who decides which manufacturers are trusted?

Your organisation chooses who approves signing keys. Confirm the business identity, domain control, product allocation, key and scope independently. Decide how to handle rotation and revocation. A publisher signature establishes a different permission from the authority to issue a particular product's passport. The starter ships with an empty [issuer directory](configure.md#2-configure-issuer-authority). The passport itself cannot award that authority.

### What happens if a provider or manufacturer disappears?

A public transaction can outlast an application. Discovery, current observations, supporting files and issuer records still require available sources. Plan for a [replica index](configure.md#4-choose-your-evidence-sources), retained evidence and recovery of issuer records. A downloaded JSON report captures previous findings. A separate evidence file lets you recompute local checks. Neither guarantees a complete or current history during an outage.

### Can a copied QR fool the reader?

A copied label can lead to intact records. A serial mismatch is a reason to pause. Even a matching serial can be copied. Match against an independent order or receipt and use physical inspection or separate product-binding controls when the risk calls for them. A batch or model record covers more than one unit.

### What happens to proprietary information?

Choose what can be public before creating a record. Exclude customer identities, private service notes, supplier contracts and costs. Live providers receive identifiers or transaction references and can see request timing. Review [the privacy notes](../PRIVACY.md), exported files and retention with your team. A server-side connector can keep credentials out of the reader.

### Can we change vendors?

You can fork the Apache-licensed code, host the reader yourself, change evidence adapters and keep the exported records. You still depend on the chosen record format, BSV evidence, key governance and available data. Switching to an unrelated passport standard requires engineering and a new verification review. Review asset licensing separately.

### Does the starter establish compliance or production readiness?

No. It implements a defined public history path of a working draft. An organisation must assess its own data, applicable requirements, risk controls and deployment. Use the [readiness matrix](operations.md#production-readiness) to identify gaps. The **Evidence review** workflow helps inspect findings. It cannot certify compliance.

## A practical first decision

Pick a single record that two parties need to check. Agree in advance what would make them hold a delivery, ask for more evidence or proceed to inspection. Run the [pilot exercises](adoption.md). If the result would never change a decision, reconsider the value of the integration.
