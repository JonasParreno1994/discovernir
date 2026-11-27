# ADR-002: Organization context and membership authorization

Date: 15 November 2026
Status: Implemented for Phases 1 and 2.

The product specification remains authoritative. The user explicitly authorized finishing Phase 1 and proceeding through Phase 2 in the same request. Laravel 13, Inertia 3, PostgreSQL 18, Pest and pnpm remain the accepted baseline.

## Tenant boundary

Use one PostgreSQL schema. Organizations represent platform administration, regional/provincial reporting, LGU offices, enterprises or research groups. Database constraints enforce the geographic assignment allowed for each type. An LGU has one office organization; enterprises can share a geographic LGU without sharing a tenant.

Geography is a registry, not authorization. Bacolod's geographic province and independent HUC authority are separate attributes. Coverage counts include imported geography; participation counts include only verified, active LGU office organizations. Importing a release creates no organizations or memberships.

The session stores an active membership identifier. The request-scoped OrganizationContext resolves that identifier against the authenticated, active account on every authorization check. The membership must be approved, its organization must be verified and active, and its role must match its organization type. Invalid contexts are removed. No membership is automatically selected.

Organization::forContext constrains private profile reads before retrieval. OrganizationPolicy checks ownership and allowed profile writers. Membership policies allow office administrators and enterprise owners to manage only staff in their own active organization. Platform administration is a separate technical gate; it does not grant access to another LGU's private operational profile. Regional/provincial roles receive no inherited operational write rights.

These are application-enforced scopes and policies, not PostgreSQL row-level security. Every future private resource, export, aggregate and queued job must carry and revalidate an explicit authorized organization scope. The existing organization policy is not a blanket policy for future tourism resources.

## Privilege and lifecycle

Roles and statuses use backed enums. Writes use FormRequests and transactional actions. Membership geography and approver metadata come from the server. Organization type and geographic scope are immutable through web updates. Local administrators cannot assign administrative roles, edit another administrator, or modify their own membership.

The trusted nir:bootstrap-admin CLI provisions the first technical organization and administrator without default passwords. Existing-account promotion requires --existing and preserves the password. It explicitly verifies the administrator email; the operator must control that identity. It does not restore a suspended account.

Invitations have seven-day expiry, hashed tokens, email binding, revocation and single-use acceptance. Reissuing replaces the previous token. A verified recipient accepts into a pending membership; an authorized administrator approves access separately. Notification jobs are encrypted and dispatched after commit. No real invitation is sent by seeders or automated tests.

Suspension denies password login, checks all login events (including passkey/two-factor completion), revokes stored sessions and is rechecked on existing sessions. Membership changes revoke the affected user's sessions. Context switches regenerate the session. Platform/LGU administrators and enterprise owners require confirmed TOTP MFA for protected management routes by default. Settings remain reachable to enroll or recover MFA. No MFA secret or recovery code is shared in Inertia props.

Platform privilege changes are serialized with a PostgreSQL transaction advisory lock and reauthorized after locking. An administrator cannot suspend themselves or change their own assignment. Approved platform administrators must have their platform assignment removed by another administrator before self-service account deletion.

## Audit and limits

Organization, membership, invitation, account and authentication changes append audit events. Multi-record application changes include audit insertion in the same transaction. Audit routes are read-only and platform-restricted; credentials, recovery codes and invitation tokens are excluded. Database owners can still modify the database. Restricted database audit privileges, external retention and tamper-evident archival remain production hardening work.

Synthetic fixtures are confined to the isolated test database. No official geography, legitimate government organization, data-sharing authorization, tourism statistic or research result is inferred from these foundations. Reporting shells do not grant data access or contain fabricated reports.
