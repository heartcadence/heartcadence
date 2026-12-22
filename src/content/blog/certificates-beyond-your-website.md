---
title: "Which certificates exist for your domain? Check the public logs"
description: "A free search of public certificate logs shows what has been issued for your domain. How to read the results, and what the search will miss."
publishedDate: 2026-12-22
author: Heart Cadence Inc.
tags: [certificates, cyber-security]
draft: false
---
You can see which public certificates have been issued for your domain in a few minutes, for free. Go to [crt.sh](https://crt.sh/), type your domain name and read the list. It is a useful first check before March 15, 2027, when the longest a new public certificate can last drops to 100 days ([CA/Browser Forum, ballot SC-081v3](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/)).

We checked our own domain first. The certificates on our website renew automatically, so that part was quick.

## Why is there a public list of your certificates?

Certificate authorities record certificates in Certificate Transparency logs, which anyone can read. Chrome requires this of publicly trusted website certificates ([Chrome's policy](https://googlechrome.github.io/CertificateTransparency/ct_policy.html)). crt.sh is a search tool for those logs, run by the certificate company Sectigo.

## What should you look for in the results?

Check the names first. You may find a test server, a subdomain from an old project, or a certificate a supplier requested for you. For each name, ask whether the system still exists and who looks after it.

Then check the end dates and the issuers. An issuer you do not recognise is worth a question to whoever manages your website or DNS. Expect repeats: one certificate can appear more than once, and every renewal adds a new entry.

## What will the search miss?

Certificates from your own internal certificate authority are not there. A hosted phone system or portal that runs under your provider's domain name will not show up under yours either, so ask the provider who renews its certificate and who gets the warning.

The list also shows what was issued, which is not the same as what is in use today. Treat it as a set of leads to follow up. To turn those leads into a full list, including VPNs, phone systems and internal servers, use our [certificate and key inventory guide](/blog/certificate-and-key-inventory/). For what breaks when a date is missed, see [Certificates are moving to 47 days](/blog/certificates-moving-to-47-days/).

## How can Heart Cadence help?

Heart Cadence Inc. can go through your results with you and help you decide which systems need an owner. See our [cybersecurity services](/services/cybersecurity/) or [book a promotional free call](/book-a-call/).

This article reflects what was published at the date above.

## Sources

- CA/Browser Forum: [Ballot SC-081v3, Introduce Schedule of Reducing Validity and Data Reuse Periods](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/), April 2025
- Google Chrome: [Certificate Transparency policy](https://googlechrome.github.io/CertificateTransparency/ct_policy.html)
- Sectigo: [crt.sh certificate search](https://crt.sh/)
