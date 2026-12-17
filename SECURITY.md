# Security Policy

## Supported Versions

Security fixes are applied to the latest version on the `main` branch.

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities.

Report them privately through GitHub's
[private vulnerability reporting](https://github.com/lamiakajal/kova-server/security/advisories/new)
or by email at **lamiakajal@gmail.com**. Include:

- A description of the issue and its potential impact
- Steps to reproduce, or a proof of concept
- Any suggested mitigation

You can expect an acknowledgement within 72 hours and a status update within 7 days.
Confirmed vulnerabilities are fixed as quickly as possible and disclosed once a fix is released.

## Handling Secrets

Never commit credentials, API keys or `.env` files. If a secret is exposed, rotate it
immediately and report it using the process above.
