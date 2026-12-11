---
title: "Start with an inventory: the certificates and keys you forgot"
description: "Before any post-quantum move, list every certificate and key you use. Where they hide, what to record, and what crypto-agility means in practice."
publishedDate: 2026-12-10
author: Heart Cadence Inc.
tags: [certificates, post-quantum, encryption]
draft: false
---
The first step toward post-quantum readiness is a list of every certificate and key your business uses, where each one lives, and who owns it. The Canadian Centre for Cyber Security puts this inventory at the top of its advice for organizations. It is also the step that prevents many certificate outages, so the work pays off before any quantum computer arrives.

## Why start with an inventory?

You cannot replace encryption you cannot find. The Cyber Centre tells organizations to "identify systems (internal and client-facing), applications, gateways and supporting security components" that will need new cryptography, and calls that effort a cryptographic inventory ([Cyber Centre, ITSAP.00.017, February 2025](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017)). It names public key infrastructure, web servers, login directories and DNS as places to look, and asks for close attention to custom software and products from smaller vendors.

The same list protects you now. Public website certificates already last 200 days at most, and the limit drops to 100 days in March 2027 and 47 days in March 2029 ([DigiCert, May 2025](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days)). A certificate nobody knows about is the one that expires without warning.

## Where do certificates and keys hide?

Most teams know about the certificate on the main website. The others are easy to miss:

- **Websites and web apps.** Old campaign sites, client portals and test servers that are still online.
- **Network gear.** Load balancers, firewalls, VPN gateways and Wi-Fi controllers. Their admin screens often have certificates of their own.
- **Cloud services.** Certificates stored in AWS, Azure or a software-as-a-service console, set up by whoever needed one at the time.
- **Internal certificates.** Certificates your own certificate authority issues, often Microsoft Active Directory Certificate Services. They secure internal apps, Wi-Fi, VPN and laptops. The public limits do not apply to them, so they tend to have long lives and no one watching them.
- **SSH keys.** These let staff, vendors and scripts log in to servers and network devices. Unlike certificates, a standard SSH key has no end date, so it keeps working until someone removes it.
- **Code signing certificates.** They prove your software and scripts came from you. If one expires, signing new releases fails. If its key is stolen, someone else can sign software as you.
- **Email certificates (S/MIME).** These let staff sign and encrypt email so the recipient knows who sent it.
- **Phone systems and contact centres.** Certificates secure the connection to your phone carrier (the SIP trunk), encrypt calls, and connect phones and softphones to admin portals and your CRM. When one expires, phones can stop registering.

## What should the inventory record?

Keep it simple enough that someone will update it. For each certificate or key, record:

| Field | Why |
| --- | --- |
| Where it is installed | So you can find it when it needs replacing |
| What it protects | So you know what breaks if it fails |
| Who issued it | A public authority, your own internal one, or a vendor |
| Algorithm and key size | For example RSA 2048. These are what post-quantum plans replace |
| End date | For renewal, and to spot certificates that last too long |
| Owner | A team, with a shared inbox, not one person |
| How it renews | Automatic, manual, or unknown |

A spreadsheet is a fine start. It stops being enough when the list grows past what one person can check each month, or when renewals come every few weeks.

## What does crypto-agility mean in practice?

Crypto-agility means you can change the encryption a system uses without rebuilding the system. The Cyber Centre describes it as being able to swap algorithms mainly through configuration, without major software or hardware changes, and it ties agility directly to keeping an up-to-date inventory ([Cyber Centre, ITSAP.40.018](https://www.cyber.gc.ca/en/guidance/guidance-becoming-cryptographically-agile-itsap40018)).

For a small or mid-sized business, that comes down to a few habits:

1. Know where each certificate and key is (the inventory).
2. Renew and replace certificates through a process you have practised, ideally automatic.
3. Ask vendors whether their products can change algorithms by configuration or only by an upgrade. The Cyber Centre suggests asking how each vendor supports changing algorithms, and planning a transition for any product that cannot ([ITSAP.40.018](https://www.cyber.gc.ca/en/guidance/guidance-becoming-cryptographically-agile-itsap40018)).
4. Write agility into what you buy next.

A business that can replace a certificate on every system in a day, without an outage, is in good shape for the post-quantum move. One that cannot is the business that will struggle at 47 days.

## What about systems that cannot be upgraded?

Some older devices will never support the new algorithms. The Cyber Centre's advice is to identify them and protect them with a risk-managed approach. One example it gives is sending their traffic through a VPN that uses post-quantum cryptography ([ITSAP.00.017](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017)). Mark these devices in the inventory so they are not forgotten again.

## How can Heart Cadence help?

Heart Cadence Inc. helps businesses build their first certificate and key inventory, including the phone, contact centre and cloud systems that are easy to miss. As an authorized ManageEngine reseller, we can also show you how ManageEngine Key Manager Plus finds certificates and keys automatically. See our [cybersecurity services](/services/cybersecurity/), or [book a promotional free call](/book-a-call/) to start your list.

For what government buyers may ask about this list, see [Selling to the Government of Canada? Expect encryption questions](/blog/government-of-canada-encryption-questions/).

This article reflects what was published at the date above.

## Sources

- Canadian Centre for Cyber Security: [Preparing your organization for the quantum threat to cryptography (ITSAP.00.017)](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017), February 2025
- Canadian Centre for Cyber Security: [Guidance on becoming cryptographically agile (ITSAP.40.018)](https://www.cyber.gc.ca/en/guidance/guidance-becoming-cryptographically-agile-itsap40018), 2022
- DigiCert: [TLS certificate lifetimes will officially reduce to 47 days](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days), May 16, 2025
