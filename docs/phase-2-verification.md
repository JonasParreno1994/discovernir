# Phase 2 verification: administrative shell and permissions

Date: 15 November 2026.

## Delivered behavior

Preserved Fortify login, password reset, email verification, passkeys, TOTP/recovery codes and profile/security settings. Added active/suspended account status, session revocation, all-login status enforcement, registration/reset throttling and authentication audit events. Platform administrators, LGU administrators and enterprise owners require confirmed MFA for privileged management. Settings remain reachable for enrollment.

Public, platform, LGU, enterprise and reporting shells use server-computed context/permissions. Approved memberships must be explicitly selected; invalid contexts are removed. Platform technical privileges confer no default right to edit another LGU's private profile. Regional/provincial shells contain no fabricated aggregates or inherited LGU write access.

Organization managers can issue, renew and revoke email-bound invitations. Tokens are hashed in the database; notification jobs are encrypted and sent after commit. Acceptance is single-use, expires after seven days and creates a pending membership. Authorized managers separately approve it. Office administrators/enterprise owners can manage staff only, and cannot grant themselves more authority.

Organization, membership, invitation, account, password/profile and authentication changes are audited without credential values. Platform audit history has no mutation routes. Safe error screens cover 401, 403, 404, 410, 419, 429, production 500 and 503; security headers include no-referrer, nosniff and frame denial.

## Automated checks

- composer test passed: 91 tests, 368 assertions, Pint and PHPStan level 7.
- corepack pnpm types:check and corepack pnpm check passed.
- corepack pnpm build passed: 2,356 modules.
- The integrated suite covers all retained account tests; guest/unverified access; MFA setup/denial; suspension and alternate-login bypass; session revocation; invitation role forgery, wrong email, expiration, revocation and replay; pending approval; enterprise/LGU boundaries; audit rollback; default-password-free CLI provisioning; throttling; and safe error rendering.

## Browser and deployment checks

Headless Chrome passed 22 browser checkpoints with zero runtime exceptions against discovernir_test. The exercise covered public entry, real password/TOTP login, explicit switching between platform/LGU/enterprise/provincial memberships, geographic registry, organization/account/audit screens, creation of a pending inactive synthetic office through its React form, own-organization contact updates, member screens, mobile document overflow, and denied platform/cross-organization access. Both the Vite development pages and compiled production assets were exercised. The compiled check used an isolated router without changing public/hot or the existing development server.

The browser exercise exposed a server/browser locale mismatch in audit timestamps. The final implementation serializes audit times consistently and renders an explicit UTC timestamp; the browser rerun passed. Screenshots and the JSON checkpoint report are private ignored artifacts under .local/phase12-*. They show explicitly synthetic geography and organizations, not real coverage or participation.

The dedicated QA browser and temporary PHP servers were stopped. Its generated password/TOTP credential file was removed. The subsequent guarded Pest run rebuilds the isolated test database, clearing the temporary browser accounts. The application database retained zero users, geography entries and organizations, and its .env SHA-256 matches the Phase 0 fingerprint. The existing application health endpoint on port 8001 returned 200. No real email transport, external recipient or production service was used by the exercise.

## Acceptance and remaining limits

- [x] Backend-enforced policies, explicit approved membership switching and negative authorization tests.
- [x] Invitation, approval, account suspension and administrator provisioning flows.
- [x] Default confirmed MFA requirement for privileged management roles, using existing Fortify enrollment/recovery.
- [x] Permission-aware navigation and separate portal shells.
- [x] Sensitive-change audit events and read-only platform audit view.
- [x] Registration/recovery throttling, session/CSRF authentication and safe error pages.
- [x] Administrator/import/tenancy documentation.
- [x] Browser checks with development and compiled assets; mobile screen inspected and no runtime exceptions in the final runs.
- [ ] Official PSGC release import and actual authorized pilot onboarding (external data/authorization dependency).
- [ ] Real SMTP delivery with a configured mail transport and supervised encrypted-notification queue.
- [ ] Docker startup, clean checkout on another runner, full restore drill, production TLS/security/load/retention checks and formal accessibility review.

Docker remains unavailable on this workstation. The local Git repository still has no configured author identity or baseline commit. The backup's readable inventory does not prove full restoration. Native PostgreSQL lacks PostGIS; tourism mapping and operational domain modules belong to later phases. No production deployment, real government organization, tourism statistics, AI execution or validated research result is claimed.

The user authorized Phases 1 and 2. Phase 3 is not started.

The [change inventory](phase-1-2-changes.md) lists 116 implementation paths. New application dependencies were not needed. The product specification was preserved.
