# Security Policy

## Reporting a vulnerability

Please report security vulnerabilities privately. If GitHub's private vulnerability reporting or security advisories are enabled for this repository, use that channel. Otherwise, contact a project maintainer through a private channel they have provided and ask for a secure reporting route. Do not post vulnerability details in a public issue, discussion, or pull request.

Include, where possible:

- A short description of the affected component and potential impact.
- The affected commit, version, or deployment, if known.
- Safe reproduction steps that use a local build or an environment you are authorized to test.
- Relevant logs or screenshots with credentials, personal information, and unrelated user data removed.

Never include passwords, access tokens, private keys, seed phrases, or other credentials in a report. If a credential may have been exposed, revoke or rotate it and notify the responsible service owner.

## Scope and safe testing

This policy covers code and configuration maintained in this repository, including the web client and `worker/index.js`. Services, APIs, wallets, RPC providers, and hosting platforms operated outside this repository are not in scope; report issues in those services to their respective owners.

Only test systems you own or have explicit permission to assess. Do not access, modify, or retain other users' data; disrupt services; perform denial-of-service testing; or publish proof-of-concept details that could put users at risk. Stop testing and report privately if you encounter data that is not yours.

## Coordination

Please allow maintainers an opportunity to investigate and coordinate a fix before publicly disclosing a vulnerability. This repository does not currently define a bug bounty or a guaranteed response timeline.
