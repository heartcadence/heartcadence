---
title: "Website certificates are the easy part. What else uses them?"
description: "Phone systems, VPNs and email portals use certificates too. How to find the ones nobody tracks before the 100-day limit arrives in March 2027."
publishedDate: 2026-12-22
author: Heart Cadence Inc.
tags: [certificates, cyber-security]
draft: true
---
Your website is only one place your business uses certificates. Hosted phone systems, VPNs and email portals use them too, and they are easy to miss. From March 15, 2027, a new public certificate can last 100 days at most, and from March 15, 2029, 47 days ([CA/Browser Forum, ballot SC-081v3](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/)). A certificate renewed by hand will need renewing about twice as often as it does today.

We checked our own domain first, and our website certificates renew automatically. That was the quick part. For what breaks when a certificate expires, and the full schedule, see [Certificates are moving to 47 days](/blog/certificates-moving-to-47-days/).

## Where do certificates hide?

Look past the website:

- hosted phone systems and contact centre platforms
- VPN gateways, firewalls and load balancers
- email and staff portals
- cloud services, where the certificate sits in a console few people open
- internal servers and devices that talk to each other

For anything a provider runs for you, ask them who renews the certificate and who gets the warning.

## How can you find certificates nobody is tracking?

Start with the public logs. Browsers such as Chrome expect public website certificates to be recorded in [Certificate Transparency logs](https://googlechrome.github.io/CertificateTransparency/ct_policy.html), and [crt.sh](https://crt.sh/) is a free search of them. Enter your domain name. The results can include an old test server, a subdomain set up for a past project, or a certificate a supplier requested for you.

The search has limits. It lists certificates that were issued, so some results may no longer be in use. It does not show certificates from your own internal certificate authority, and it will miss a system that runs under your provider's domain name instead of yours.

## What should you write down for each one?

Four things: where it is installed, who issued it, when it ends, and who renews it. If the answer to the last one is a person and a calendar reminder, put that certificate at the top of your list.

## How can Heart Cadence help?

Heart Cadence Inc. helps businesses find their certificates, sort out who owns them and decide what to automate. See our [cybersecurity services](/services/cybersecurity/), or [book a promotional free call](/book-a-call/) to go through your list.

This article reflects what was published at the date above.

## Sources

- CA/Browser Forum: [Ballot SC-081v3, Introduce Schedule of Reducing Validity and Data Reuse Periods](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/), April 2025
- Google Chrome: [Certificate Transparency policy](https://googlechrome.github.io/CertificateTransparency/ct_policy.html)
- Sectigo: [crt.sh certificate search](https://crt.sh/)
