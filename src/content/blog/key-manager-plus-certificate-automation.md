---
title: "From spreadsheet to automatic renewal: where Key Manager Plus fits"
description: "What a certificate lifecycle tool does, what ManageEngine Key Manager Plus covers, where it stops, and when a spreadsheet is still enough."
publishedDate: 2026-12-07
author: Heart Cadence Inc.
tags: [certificates, automation, post-quantum]
draft: true
---
A certificate lifecycle tool finds your certificates and keys, warns you before they expire, renews them and installs the new ones. ManageEngine Key Manager Plus is one of these tools. Heart Cadence Inc. is an authorized ManageEngine reseller, so we sell it, and that is why this post also says where it stops and when you may not need it.

## What does a certificate lifecycle tool do?

It replaces the spreadsheet and the calendar reminder with four jobs done on a schedule:

1. **Discovery.** It scans your network, servers and cloud accounts and builds the inventory for you.
2. **Alerts.** It warns a team before a certificate expires.
3. **Renewal.** It requests a new certificate from the certificate authority before the old one ends.
4. **Deployment.** It installs the new certificate on the server, load balancer or device that uses it.

The fourth job is the one spreadsheets never do. A renewed certificate that sits in someone's downloads folder still causes an outage.

These jobs get more important as public certificate lifetimes shrink from 200 days today to 100 days in March 2027 and 47 days in March 2029 ([DigiCert, May 2025](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days)).

## What does Key Manager Plus cover?

From ManageEngine's own pages:

- **Discovery.** Key Manager Plus scans for SSL and TLS certificates across servers, user directories, certificate stores and outside certificate authorities, on a schedule ([ManageEngine, Key Manager Plus](https://www.manageengine.com/key-manager/)). It finds certificates on web servers, load balancers, mail servers, AWS Certificate Manager and the Microsoft certificate store ([ManageEngine, features](https://www.manageengine.com/key-manager/features.html)).
- **Alerts.** It sends notifications of upcoming expiry dates ([features](https://www.manageengine.com/key-manager/features.html)).
- **Renewal through ACME.** Since build 7040 (June 2025) it renews domain-validated certificates from certificate authorities that support ACME, including Let's Encrypt, Buypass and ZeroSSL. Certificates renewed through outside certificate authorities are then deployed to their servers automatically ([ManageEngine, release notes](https://www.manageengine.com/key-manager/release-notes.html)).
- **SSH keys.** It discovers SSH keys, creates and deploys them, and rotates them on a schedule ([features](https://www.manageengine.com/key-manager/features.html)).
- **Post-quantum certificates.** Build 7220 (October 2026) added post-quantum cryptography "for certificates and CSR creation" ([release notes](https://www.manageengine.com/key-manager/release-notes.html)). A CSR is the request you send to a certificate authority for a new certificate.

## Which edition has what?

Build 7220 also split the product into two editions, Standard and Enterprise. According to the release notes, Standard covers certificate discovery, deployment, renewal and ACME integration. Enterprise adds public and private certificate authority integrations, post-quantum support, SSH key management and secrets management, among other features ([release notes](https://www.manageengine.com/key-manager/release-notes.html)).

So if post-quantum certificates or SSH keys are part of why you are looking, you are looking at Enterprise. We do not quote prices here. Ask us for a quote that fits your list.

## Where does it stop?

A tool does not replace an owner. It sends the alert. Someone still has to act on the ones it cannot fix by itself.

Other limits to know before you buy:

- **Agents run on Windows.** Key Manager Plus can install an agent on target systems to find certificates, and ManageEngine's help page says the agent is "available only for Windows Operating Systems" ([ManageEngine, certificate discovery](https://www.manageengine.com/key-manager/help/cert-discovery.html)). Other systems are found by network scans and integrations.
- **Some devices still need a person.** Older phone systems, appliances and anything that cannot accept an automatic install will still need manual steps. The tool can at least tell you which ones and when.
- **Post-quantum is early.** The feature lets you create post-quantum certificates and requests to test your own systems. We check which algorithms it supports against your systems on a call, instead of promising a list here.
- **It is another system to run.** Someone has to set it up, connect it to your certificate authorities and keep it updated.

## When is a spreadsheet still enough?

If you have a handful of public certificates, all on servers that support ACME, automatic renewal through ACME may be all you need. Add a shared inbox for alerts and a monthly check of the list, and you are covered for now.

A tool starts to earn its place when one or more of these is true:

- you have more certificates than one person can check each month
- you run your own internal certificate authority
- you have SSH keys spread across servers and vendors
- you have devices where renewals are installed by hand
- a buyer or auditor wants proof of what you have and when it renews

If none of those apply, we will say so.

## How can Heart Cadence help?

We start with your list, not the product. On a call we go through where your certificates and keys are, how they renew today and which ones the shorter limits will hit first. If Key Manager Plus fits, we can show it to you and help you set it up. If it does not, we will tell you what we would do instead. See our [cybersecurity services](/services/cybersecurity/), or [book a promotional free call](/book-a-call/).

New to this? Start with [Start with an inventory: the certificates and keys you forgot](/blog/certificate-and-key-inventory/).

This article reflects ManageEngine's pages as published at the date above. Features and editions change with each build.

## Sources

- ManageEngine: [Key Manager Plus, certificate life cycle management](https://www.manageengine.com/key-manager/)
- ManageEngine: [Key Manager Plus features](https://www.manageengine.com/key-manager/features.html)
- ManageEngine: [Key Manager Plus release notes](https://www.manageengine.com/key-manager/release-notes.html), builds 7040 (June 2025) and 7220 (October 2026)
- ManageEngine: [Discovering certificates in Key Manager Plus](https://www.manageengine.com/key-manager/help/cert-discovery.html)
- DigiCert: [TLS certificate lifetimes will officially reduce to 47 days](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days), May 16, 2025
