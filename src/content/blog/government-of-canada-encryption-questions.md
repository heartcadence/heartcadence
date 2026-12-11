---
title: "Selling to the Government of Canada? Expect encryption questions"
description: "Since April 1, 2026, new federal contracts with a digital component carry post-quantum clauses. What the rules say, and what a supplier should have ready."
publishedDate: 2026-12-10
author: Heart Cadence Inc.
tags: [post-quantum, government-contracts, encryption]
draft: false
---
If you sell IT products or services to the federal government, expect buyers to ask about your encryption. Since April 1, 2026, departments must include post-quantum procurement clauses in new contracts that have a digital component. The duty sits with the departments, not with you, and there is no separate vendor deadline in the policy. But the questions land with suppliers, so have your answers ready.

## What does the federal policy actually require?

The rules come from two documents.

The first is a Treasury Board Security Policy Implementation Notice, in effect since October 9, 2025. Section 6.3.1 says that by April 1, 2026, departments and agencies, including Shared Services Canada, will "ensure that all contracts that have a digital component entered into after this date include procurement clauses" for IT systems that support three things ([Treasury Board, Migrating the Government of Canada to Post-Quantum Cryptography](https://www.canada.ca/en/government/system/digital-government/policies-standards/spin/migrating-government-canada-post-quantum-cryptography.html)):

- post-quantum cryptography that follows the Cyber Centre's algorithm guidance (ITSP.40.111)
- cryptographic modules certified by the Cryptographic Module Validation Program (CMVP), the joint Canada and U.S. testing program for encryption components
- cryptographic agility, so the encryption can be changed later by configuration

The second is the Cyber Centre's roadmap for federal systems. It sets three milestones: an initial departmental migration plan by April 2026, high-priority systems moved by the end of 2031, and the remaining systems by the end of 2035 ([Cyber Centre, ITSM.40.001, June 2025](https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001)).

## What do the contract clauses look like?

The Cyber Centre publishes example clauses that departments can adapt ([Cyber Centre, ITSM.00.501, September 2025](https://www.cyber.gc.ca/en/guidance/recommended-contract-clauses-cryptography-itsm00501)). Two of them are the ones to read closely. They say that by the end of 2026, cryptographic modules that handle key establishment (how two systems agree on a secret key) and digital signatures must support post-quantum cryptography in line with the Cyber Centre's guidance.

The page calls these examples, and says the same needs may be met with different contract wording. Read the actual clauses in each solicitation. Do not assume the example text applies.

## Does this create a deadline for my company?

Not directly. The Treasury Board notice puts the obligation on departments and Shared Services Canada. It does not set a date by which vendors must be ready.

In practice, a department that has to show its contracts include these clauses will want suppliers who can answer them. If the example clauses are used, the end of 2026 is a date written into your contract, and it is only weeks away.

## What questions should a supplier be ready to answer?

Expect some version of these:

1. Where does your product or service use encryption? Think data in transit, data at rest, certificates, keys, logins and software updates.
2. Which algorithms do you use today, and in which modules?
3. Are those modules CMVP certified? Have the certificate numbers handy.
4. When will you support the NIST post-quantum standards, ML-KEM and ML-DSA? NIST published them in August 2024 as FIPS 203 and FIPS 204 ([NIST, August 13, 2024](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards)).
5. Can you change algorithms by configuration, or does it take a new release?
6. What do your own suppliers say? If you resell or embed someone else's product, their answers become yours.

You do not need perfect answers to all six today. You do need honest ones, with dates where you have them.

## What can a small vendor do this quarter?

Start with what you can control.

- Write down where you use encryption. One page per product or service is enough to start.
- Ask your own suppliers about their post-quantum plans, in writing, and keep the replies.
- Check your certificates. Public certificate lifetimes are also shrinking, to 100 days in March 2027, so the same list helps twice. See [Certificates are moving to 47 days. What breaks first?](/blog/certificates-moving-to-47-days/)
- Prepare a short statement for bid responses: what you use now, what you are changing, and when.

The Cyber Centre's general guidance for organizations makes the same first point: build a cryptographic inventory before anything else ([Cyber Centre, ITSAP.00.017](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017)).

## How can Heart Cadence help?

Heart Cadence Inc. helps vendors and subcontractors get ready for government work, including the security questions in a bid. We can help you read the clauses in a solicitation, build your encryption inventory and draft your answers. We cannot promise a contract. See [how we support government vendors](/government/), or [book a promotional free call](/book-a-call/) to go through a solicitation with us.

This article reflects what was published at the date above. Read each solicitation for the clauses that apply to it.

## Sources

- Treasury Board of Canada Secretariat: [Migrating the Government of Canada to Post-Quantum Cryptography: Security Policy Implementation Notice](https://www.canada.ca/en/government/system/digital-government/policies-standards/spin/migrating-government-canada-post-quantum-cryptography.html), effective October 9, 2025
- Canadian Centre for Cyber Security: [Roadmap for the migration to post-quantum cryptography for the Government of Canada (ITSM.40.001)](https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001), June 2025
- Canadian Centre for Cyber Security: [Recommended contract clauses for cryptography (ITSM.00.501)](https://www.cyber.gc.ca/en/guidance/recommended-contract-clauses-cryptography-itsm00501), September 2025
- Canadian Centre for Cyber Security: [Preparing your organization for the quantum threat to cryptography (ITSAP.00.017)](https://www.cyber.gc.ca/en/guidance/preparing-your-organization-quantum-threat-cryptography-itsap00017), February 2025
- NIST: [NIST releases first 3 finalized post-quantum encryption standards](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards), August 13, 2024
