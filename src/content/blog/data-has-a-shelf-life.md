---
title: "The data you send today has a shelf life"
description: "Encrypted data can be copied now and read once quantum computers are strong enough. Which data is at risk, the dates that are moving, and where to start."
publishedDate: 2026-12-10
author: Heart Cadence Inc.
tags: [post-quantum, encryption, cyber-security]
draft: false
---
Some of the data your business sends today could be read years from now. Attackers can copy encrypted traffic now and keep it until a large enough quantum computer exists to break the encryption. If that data still needs to be private then, it is already at risk. The first step is to know where you use encryption and how long each kind of data has to stay secret.

## What does "harvest now, decrypt later" mean?

It is the plain version of the threat. The Canadian Centre for Cyber Security puts it this way: "Threat actors can store encrypted information now to decrypt in the future" once a powerful enough quantum computer exists ([Cyber Centre, ITSAP.00.017, February 2025](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017)). The same page says existing quantum computers are not yet strong enough to break today's cryptography.

So the question is not only "when will quantum computers arrive?" It is "how long does my data need to stay private?" A sales quote may be stale after a month. Health records, legal files, contract terms, designs and personal information can need protecting for decades.

## Which data has the longest shelf life?

Look for data that would still hurt you, or your clients, if someone read it years from now:

- personal and health information you hold for clients or staff
- contracts, bids and pricing that stay confidential for years
- designs, source code and other intellectual property
- anything a government buyer asks you to protect for the life of a contract

The Cyber Centre's advice is to "evaluate the sensitivity and lifespan" of your information so you can decide what to move first ([ITSAP.00.017](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017)).

## Why are people talking about this now?

Because the dates keep moving closer, and the replacements are ready.

In August 2024 NIST, the U.S. standards body, published its first three post-quantum standards: FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) ([NIST, August 13, 2024](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards)). These are new ways to encrypt and sign data that are designed to resist attacks from quantum computers.

Since then, large companies have set deadlines for themselves:

- Google set 2029 as its timeline for moving to post-quantum cryptography ([Google, March 25, 2026](https://blog.google/innovation-and-ai/technology/safety-security/cryptography-migration-timeline/)).
- Cloudflare had planned to finish by 2029. On December 3, 2026 it moved that target to the end of 2027 ([Cloudflare, December 3, 2026](https://blog.cloudflare.com/project-quantum-leap/)).

Standards bodies have dates too. NIST's final transition report deprecates RSA and elliptic-curve cryptography after 2030 and disallows them after 2035 ([NIST IR 8547, final, October 2026](https://csrc.nist.gov/pubs/ir/8547/final)). Deprecated means they can still be used after a risk assessment. Disallowed means they cannot be used under NIST standards.

In Canada, the federal roadmap asks departments to move their high-priority systems by the end of 2031 and the rest by the end of 2035 ([Cyber Centre, ITSM.40.001, June 2025](https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001)).

## How close is a quantum computer that can break encryption?

Nobody knows the date, and anyone who gives you one is guessing. What has changed is the estimate of how big that computer needs to be. In May 2025, Craig Gidney of Google estimated that a 2048-bit RSA key could be broken in less than a week by a quantum computer with less than a million noisy qubits. That is about 20 times fewer qubits than his team's 2019 estimate ([Gidney, arXiv, May 21, 2025](https://arxiv.org/abs/2505.15917)). No machine that large exists today. The target got smaller.

## What was the Anthropic result, and does it break post-quantum encryption?

No. On November 30, 2026, Anthropic published research papers on the mathematics of lattices, the problems that ML-KEM and ML-DSA are built on. It is a theoretical result. Anthropic's own notes say the algorithms "are not practical for the parameter sets of ML-KEM and ML-DSA" ([Anthropic, formal-math README](https://github.com/anthropics/formal-math/blob/main/lattices/README.md)).

Two outside reviews agree:

- CIRG, in an assessment published the same day, said the attack "falls far short of compromising the current NIST standards" and still advised continuing the move to post-quantum cryptography ([CIRG, November 30, 2026](https://cirg.org/statements/1/)).
- Cloudflare said it "does not impact the security of deployed cryptosystems" ([Cloudflare, December 1, 2026](https://blog.cloudflare.com/pq-is-still-safe)).

The fair reading: post-quantum encryption is still the right move. The result is a reason to build systems that can change their encryption easily, because the research will keep moving.

## Where should a business start?

Know where you use encryption. That sounds simple and is not. Encryption sits in your website certificates, email, VPN, cloud services, phone systems, backups and the software your vendors ship. The Cyber Centre calls this a cryptographic inventory, and it is the first item on its list of actions ([ITSAP.00.017](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017)).

Three steps for this quarter:

1. List the systems that encrypt or sign data, starting with the ones that touch client data.
2. For each kind of data, write down how long it must stay private.
3. Ask your main vendors when they plan to support the NIST post-quantum standards.

Certificates are the easiest place to begin, because they already have a hard deadline of their own. See [Certificates are moving to 47 days. What breaks first?](/blog/certificates-moving-to-47-days/)

## How can Heart Cadence help?

Heart Cadence Inc. helps businesses build that first inventory and plan the order of work. We are an authorized ManageEngine reseller, so when a tool fits, we can show you one. See our [cybersecurity services](/services/cybersecurity/), or [book a promotional free call](/book-a-call/) to talk through where your data sits.

This article reflects what was published at the date above. Dates in this area move often.

## Sources

- Canadian Centre for Cyber Security: [Preparing your organization for the quantum threat to cryptography (ITSAP.00.017)](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017), February 2025
- Canadian Centre for Cyber Security: [Roadmap for the migration to post-quantum cryptography for the Government of Canada (ITSM.40.001)](https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001), June 2025
- NIST: [NIST releases first 3 finalized post-quantum encryption standards](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards), August 13, 2024
- NIST: [IR 8547, Transition to Post-Quantum Cryptography Standards (final)](https://csrc.nist.gov/pubs/ir/8547/final), October 2026
- Google: [Quantum frontiers may be closer than they appear](https://blog.google/innovation-and-ai/technology/safety-security/cryptography-migration-timeline/), March 25, 2026
- Cloudflare: [Cloudflare will be fully post-quantum in 2027](https://blog.cloudflare.com/project-quantum-leap/), December 3, 2026
- Cloudflare: [Post-quantum cryptography is still safe](https://blog.cloudflare.com/pq-is-still-safe), December 1, 2026
- Craig Gidney: [How to factor 2048 bit RSA integers with less than a million noisy qubits](https://arxiv.org/abs/2505.15917), May 21, 2025
- Anthropic: [formal-math, lattices README](https://github.com/anthropics/formal-math/blob/main/lattices/README.md), November 30, 2026
- CIRG: [Initial assessment of Anthropic's findings on lattice cryptography](https://cirg.org/statements/1/), November 30, 2026
