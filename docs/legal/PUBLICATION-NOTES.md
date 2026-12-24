# Legal publication notes — ScalDive

Internal checklist. This file is not published to users.

## Before launch

The published documents read their operator particulars from
`src/lib/legal/entity.ts`. Supplied details have been entered: **ScalMint**,
**Piisi, Wa, Ghana**, and Data Protection Supervisor contact **0552703858**.
The company registration number, legal status and DPC number were stated as not
yet available and remain explicit placeholders. Complete these before the
documents are relied upon:

- [ ] Insert the company registration number and legal status
- [ ] Register the controller/processor with the Data Protection Commission and
      replace "Not yet assigned" with the DPC number; renew every two years
      (sections 27 and 50, Act 843)
- [ ] Train the appointed Data Protection Supervisor (section 58, Act 843)
- [ ] Confirm `NEXT_PUBLIC_SUPPORT_EMAIL` points to a monitored mailbox
- [ ] Confirm the transfer destinations declared at DPC registration match the
      processors listed in the Privacy Policy
- [ ] Obtain Ghanaian counsel review before publishing; this draft is not legal advice

## Google Play requirements

- Package name is `com.scalmint.scaldive`.
- Privacy policy URL: `/privacy`.
- Data deletion URL: `/data-deletion` (also linked from Privacy Policy and Help).
- Data safety summary: `/data-safety`.
- In-app account deletion is implemented in Settings for Clerk accounts; demo
  mode has no real account and correctly hides the control.
- Signing key for the upload bundle is stored outside the repository at
  `~/.scaldive/scaldive-upload.jks` with its passphrase in
  `~/.scaldive/keystore.env`. Both must be backed up: without them, future
  uploads cannot be signed with the same key. Neither is committed.
- Release bundle delivered to
  `~/storage/downloads/scaldive-1.0.1-com.scalmint.scaldive.aab` (and matching
  `scaldive-1.0.1-com.scalmint.scaldive.apk`), signed with the upload key,
  package `com.scalmint.scaldive`, version 1.0.1 (code 2). The AAB shell loads
  the deployed site from `https://scaldive.scalmint.com`, so publish the site
  with these legal routes before submitting the bundle.
- Release builds require `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION`
  only while the app is in use; `ACCESS_BACKGROUND_LOCATION` is not requested.
  The launch activity is `com.scalmint.scaldive.MainActivity`, and the app label
  is ScalDive.
- Play Console data safety declaration should use the categories listed at
  `/data-safety`: identity, contact details, location, transaction data and
  user content; all encrypted in transit; shared only with service providers
  and the seller fulfilling a booking; not sold or used for advertising.
- App access review note: sign-in is required; use a test Clerk account and
  provide its credentials in Play Console.

## Statutory basis used in the draft

| Topic | Authority | Where reflected |
|---|---|---|
| Privacy and data subject rights | Constitution 1992, Art. 18(2); Data Protection Act, 2012 (Act 843) | Privacy Policy, Terms of Use |
| Registration and supervisor | Act 843, ss. 27, 50, 58 | Privacy Policy |
| Security, retention, breach notice | Act 843, ss. 24, 28, 31 | Privacy Policy |
| Cross-border processing | Act 843, s. 30; registration declaration | Privacy Policy |
| Electronic contracts and records | Electronic Transactions Act, 2008 (Act 772), as amended by the Cybersecurity Act, 2020 (Act 1038) | Terms of Use |
| Supplier disclosure and consumer rights | Act 772, ss. 46–54 (especially s. 47) | Terms of Use, operator table |
| Cancellation periods and exceptions | Act 772, ss. 46–54 | Refunds & Cancellations |
| Payment services and transfers | Payment Systems and Services Act, 2019 (Act 987) | Terms of Use, Business Terms |
| Copyright | Copyright Act, 2005 (Act 690) | Terms of Use |
| Goods supplied | Sale of Goods Act, 1962 (Act 137) | Business Terms, Refunds |
| Cybercrime and security | Cybersecurity Act, 2020 (Act 1038) | Terms of Use, Privacy Policy |

Ghana does not yet have a single consolidated Consumer Protection Act in force;
the draft therefore relies on the electronic-transaction provisions rather than
citing a consumer statute that would be inaccurate.

## Accuracy notes

- Refunds are handled manually through Paystack; no self-service refund is
  promised. The Refunds policy says so.
- Cancelling a ride or parcel stops the dispatch job; it does not automatically
  reverse a payment. The policy says so.
- No card number, PIN or bank secret is collected in the app; Paystack handles
  those details. The Privacy Policy says so.
- Demonstration deployments show synthetic prices, ratings and confirmations.
  The Terms of Use disclose this explicitly.
