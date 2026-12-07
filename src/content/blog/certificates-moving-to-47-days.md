---
title: "Certificates are moving to 47 days. What breaks first?"
description: "Public TLS certificates drop from 200 to 100 days in March 2027 and to 47 days in 2029. What fails when one expires, and how to get ready."
publishedDate: 2026-12-07
author: Heart Cadence Inc.
tags: [certificates, cyber-security, post-quantum]
draft: true
---
The longest a public website certificate can last is now 200 days. On March 15, 2027 the limit drops to 100 days, and on March 15, 2029 to 47 days. A team that renews certificates by hand, from a calendar reminder, will start missing dates well before 2029. Find every certificate you have, give each one an owner, and automate the renewals you can.

## What is a TLS certificate, in plain words?

A TLS certificate is the file behind the padlock in a browser. It proves that a website or a server is who it says it is, and it lets the two sides agree on encryption. Every certificate has an end date. After that date, browsers and other systems stop trusting it.

Public certificates are the ones issued by outside certificate authorities for your websites and public services. Internal certificates are the ones your own systems issue to each other. The new limits apply to public certificates, but internal ones expire too, and they are usually harder to find.

## What exactly is changing, and when?

In April 2025 the CA/Browser Forum, the group of certificate authorities and browser makers that sets the rules for public certificates, passed ballot SC-081v3. It cuts the maximum life of a public TLS certificate from 398 days to 47 days in steps between March 2026 and March 2029 ([CA/Browser Forum, ballot SC-081v3](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/)). DigiCert, one of the certificate authorities, published the dates of each step ([DigiCert, May 2025](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days)):

| From | Longest a certificate can last | Proof of domain control can be reused for |
| --- | --- | --- |
| Before March 15, 2026 | 398 days | 398 days |
| March 15, 2026 | 200 days | 200 days |
| March 15, 2027 | 100 days | 100 days |
| March 15, 2029 | 47 days | 10 days |

The second column is the one most teams notice. The third changes the work as well: by 2029, a certificate authority can rely on your proof that you control a domain for only 10 days, so almost every renewal will need a fresh check.

In practice, 200 days means renewing each certificate about twice a year. At 100 days it is about four times a year. At 47 days it is about eight times a year, for every certificate you own.

## What happens when a certificate expires?

Visitors see a warning that the connection is not secure, and many leave. Systems that use the certificate to talk to each other stop connecting. Three cases from public reports show the range:

- **Microsoft Teams, February 3, 2020.** An authentication certificate expired and Teams went down for users until Microsoft deployed a new one ([CIO Dive, February 4, 2020](https://www.ciodive.com/news/microsoft-Teams-outage-security-certificate/571639/)).
- **O2 in the United Kingdom, December 6, 2018.** Mobile data failed for O2 customers and the brands that use its network. The cause was an expired certificate in Ericsson software installed in the network ([The Register, December 6, 2018](https://www.theregister.com/2018/12/06/ericsson_o2_telefonica_uk_outage/)).
- **Equifax, 2017.** The U.S. House Oversight Committee found that Equifax had let more than 300 security certificates expire. One expired certificate left a traffic-monitoring tool blind for 19 months, while attackers took data out of the network ([House Committee on Oversight, December 10, 2018](https://oversight.house.gov/report/committee-releases-report-revealing-new-information-on-equifax-data-breach/)).

None of these was a clever attack on the certificate itself. Someone missed a date, or nobody owned the date.

## Why do calendar reminders stop working?

A reminder works when you have five certificates and each renews once a year. It fails when you have dozens, each renewing four to eight times a year, on different dates, installed on different systems.

The free reminders are going away as well. Let's Encrypt, a large free certificate authority, stopped sending expiry reminder emails in 2025 ([Let's Encrypt, January 22, 2025](https://letsencrypt.org/2025/01/22/ending-expiration-emails)).

The usual failure looks like this. The reminder goes to one person. That person changes roles or leaves. The renewal is missed, and the first warning is a customer calling to say the site is down.

## Which certificates break first?

The ones nobody remembers. In most organizations that means:

- websites and web apps set up years ago by a contractor
- load balancers, firewalls and VPN gateways
- cloud services, where a certificate sits in a console nobody opens
- phone systems and contact centre platforms, which use certificates for calls and integrations
- internal servers and devices that talk to each other with certificates issued in-house

Public certificates get the new limits first. Internal certificates are not covered by the ballot, but they are where the Ericsson and Equifax failures sat.

## What should a team do now?

Start with a list, not a tool.

1. Find every certificate. Websites, servers, cloud accounts, network devices and phone systems. Note where each one is installed, who issued it and when it ends.
2. Give each one an owner. A team inbox, not one person's email.
3. Automate renewal where you can. Many certificate authorities support ACME, a standard way for a server to request and install its own renewed certificate.
4. Watch what you cannot automate. Some devices still need a person to install a new certificate. Those need alerts well before the end date.

The same list is the first step of a post-quantum plan. When the time comes to move to new encryption, you will need to know where every certificate and key lives. We cover that in [Start with an inventory: the certificates and keys you forgot](/blog/certificate-and-key-inventory/).

## How can Heart Cadence help?

Heart Cadence Inc. helps businesses find their certificates, sort out who owns them and decide what to automate. We are an authorized ManageEngine reseller, and when a tool fits, we can show you ManageEngine Key Manager Plus. See our [cybersecurity services](/services/cybersecurity/), or [book a promotional free call](/book-a-call/) to go through your list.

This article reflects what was published at the date above. Check the CA/Browser Forum ballot for the current rules.

## Sources

- CA/Browser Forum: [Ballot SC-081v3, Introduce Schedule of Reducing Validity and Data Reuse Periods](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/), April 2025
- DigiCert: [TLS certificate lifetimes will officially reduce to 47 days](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days), May 16, 2025
- CIO Dive: [An expired Microsoft security certificate took down Teams](https://www.ciodive.com/news/microsoft-Teams-outage-security-certificate/571639/), February 4, 2020
- The Register: [An expired Ericsson software certificate and the O2 outage](https://www.theregister.com/2018/12/06/ericsson_o2_telefonica_uk_outage/), December 6, 2018
- U.S. House Committee on Oversight: [Committee releases report revealing new information on Equifax data breach](https://oversight.house.gov/report/committee-releases-report-revealing-new-information-on-equifax-data-breach/), December 10, 2018
- Let's Encrypt: [Ending support for expiration notification emails](https://letsencrypt.org/2025/01/22/ending-expiration-emails), January 22, 2025
