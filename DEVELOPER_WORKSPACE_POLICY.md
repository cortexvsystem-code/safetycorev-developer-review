# SafetyCoreV — External Developer Workspace Policy

Status: **PREPARATION ONLY — EXTERNAL ACCESS NOT YET AUTHORIZED**

## Scope
External developers may review and implement changes **only in this isolated repository** after source sanitization and explicit owner release approval. The original `cortexvsystem-code/safetycorev-google-foundation-v1-1` repository and production services are out of scope.

## Source provenance
Candidate snapshot: `safetycorev-safe-step06-ux01-correction02-application-master` at `a16d4a2f5f3d50cf059edd0fa3d4348b576338e9`. No original Git history should be imported.

## Before invitation
- Full-tree secret and PII scan, including fixtures, logs, documentation, workflows and historical files.
- Remove real or ambiguous names, email addresses, phone numbers, identifiers and customer/driver data.
- Exclude production credentials, `.env` files, key files, backups, original Git history, and unnecessary proprietary/internal documentation.
- Verify installation, build, tests and simulated workflows against **synthetic data** without live services.
- Owner approves the exact sanitized source snapshot.

## Developer rules
1. Do not access or request access to original repositories, production databases, secrets, or live deployments.
2. Work on feature branches and submit pull requests for owner review. Do not push directly to `main`.
3. Do not merge, deploy, or connect any external services without written authorization.
4. Do not add real personal data or credentials; use synthetic fixtures.
5. Do not redistribute the code or grant additional collaborators access without permission.
6. Deliver change summaries, tests, and deployment instructions with every pull request.

## Limitations
Repository separation does not prevent a collaborator from copying accessible code. Personal-account collaborators may have write permissions, so branch protections or an organization with controlled roles are recommended. This policy document does not itself enforce GitHub permissions.
