# Tourism office hierarchy and registration review

Date: 23 November 2026.

The requested NIR Tourism → Provincial Tourism → LGU Tourism operating model is feasible, but the current application implements only part of it. The earlier specification deliberately separates technical platform administration, regional/provincial analysts and LGU operations. The missing workflow requires changes to authorization and onboarding, not just labels in the sidebar.

This review covers the specification, account registration, organization provisioning, invitations, membership approval, active organization context, catalog ownership/moderation, arrival imports/reports/grants, navigation and the public landing page. It records the original audit findings and implementation sequence. Subsequent implementations of items 2 and 3 are recorded below and in [Government review roles](government-roles.md) and [LGU applications](lgu-office-applications.md).

## Requested workflow

| Office             | Requested responsibilities                                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NIR Tourism        | Primary government administrator; create Provincial Tourism accounts; approve/reject LGU applications; oversee the participating offices, catalogs and reports within NIR. |
| Provincial Tourism | Account provisioned by NIR Tourism; oversee the LGUs and tourism reporting within its assigned province.                                                                   |
| LGU Tourism        | Apply from the landing page; select province and city/municipality; wait for NIR approval; manage its own tourism spots, enterprises and arrival reporting.                |
| Public visitor     | Browse approved tourism spots and enterprise listings without organization access.                                                                                         |

**Owner-confirmed decision, 23 November 2026:** Provincial and NIR Tourism review/approve submissions and view authorized reports; LGUs edit their own tourism spots, enterprise directories and arrival records. Reviewers return requested amendments to the LGU rather than editing its source data. Specification version 1.1 and [ADR-005](adr/ADR-005-government-office-oversight.md) record this decision. The item 2 permission foundation and item 3 LGU applications are implemented. Explicit NIR bootstrap assignment, Provincial activation and LGU enterprise authoring remain pending.

## Findings against the current implementation

### 1. The seeded administrator is a technical administrator, not NIR Tourism operations

The provisioner creates a `platform` organization and a `platform_admin` membership. That role manages geography, organizations, accounts, categories and the platform audit interface. It cannot enter LGU catalog CRUD or arrival operations merely by being an administrator.

Evidence: [administrator provisioner](../app/Actions/ProvisionPlatformAdministrator.php), [organization type/role mapping](../app/Enums/OrganizationType.php), [catalog policy](../app/Policies/CatalogListingPolicy.php), [arrival access service](../app/Services/ArrivalAccess.php).

Impact: changing the administrator's display name to NIR Tourism would not provide the requested regional operational oversight. The current administrator identity should receive an explicitly scoped NIR Tourism workspace through a reviewed, audited provisioning change; do not reset its password or delete existing memberships to achieve that.

### 2. Resolved: scoped government review roles added

The initial audit found only `regional_analyst` and `provincial_analyst`, with explicit-grant aggregate access and no review permissions. The requested item 2 implementation adds separate `regional_admin` and `provincial_admin` roles with scoped catalog/arrival review and approved reporting. Regional administrators can administer existing LGU office memberships within their region; Provincial administrators cannot approve LGU memberships. Existing analysts retain grant-only reporting permissions.

Evidence: [role enum](../app/Enums/MembershipRole.php), [membership policy](../app/Policies/OrganizationMembershipPolicy.php), [catalog policy](../app/Policies/CatalogListingPolicy.php), [arrival access](../app/Services/ArrivalAccess.php), [reporting grants](../app/Services/ArrivalGrants.php).

Resolution: an additive role-constraint migration, compatible organization/factory states, query scopes, policies, membership directory and regression tests implement this permission foundation. No existing account is automatically promoted. Government reviewers cannot edit LGU source content or arrival values. See [Government review roles](government-roles.md) for authority boundaries, assignment instructions and verification. Public LGU applications are implemented in item 3; Provincial account activation remains pending.

### 3. Resolved: landing-page LGU applications and NIR approval

The initial audit found personal registration only. The requested item 3 implementation adds `/register?office=lgu`, official NIR province/LGU selectors, a pending application record, an applicant status/history page and a region-scoped NIR review queue. Personal registration and existing invitations remain available.

Evidence: [registration form](../resources/js/pages/auth/register.tsx), [registration action](../app/Actions/Fortify/CreateNewUser.php), [landing page](../resources/js/pages/welcome.tsx), [web routes](../routes/web.php).

Resolution: email verification never approves the office application. A NIR regional administrator verifies office authority and records a reason before creating/reusing the office and assigning its membership atomically. Existing offices receive staff requests, and suspended offices or existing memberships cannot be restored through a public claim. See [LGU office applications](lgu-office-applications.md) for use, security boundaries and verification. Existing accounts receive no automatic government-role promotion.

### 4. Provincial office provisioning is only partly supported

The platform administrator can create a province organization, assign an existing registered account to it, or send an invitation. Invitation recipients register/sign in, verify their email and accept, then their membership requires approval. The Accounts screen itself supports status changes, not direct account creation. A regional analyst cannot perform these platform operations.

Evidence: [organization controller](../app/Http/Controllers/Admin/OrganizationController.php), [account controller](../app/Http/Controllers/Admin/AccountController.php), [invitation action](../app/Actions/InvitationAdministration.php), [membership administration](../app/Actions/MembershipAdministration.php).

Impact: build a NIR-authorized Provincial Tourism provisioning flow that selects a province, creates/reuses its office, and provisions the designated officer through a secure account activation/invitation flow. Do not introduce shared default passwords.

### 5. LGUs can manage tourism spots and arrivals, but enterprise editing has different ownership

LGU administrators/staff can create attraction drafts and submit arrival records/imports for their own organization. Independent LGU administrators perform moderation and arrival verification. Published attraction snapshots, source evidence, file checks, geospatial fields and correction history already exist.

Enterprise catalogs, however, are editable only by `enterprise_owner` and `enterprise_staff` in a separate enterprise organization. An LGU administrator can review submitted/published enterprises within its LGU, but cannot currently use its LGU workspace to create/edit enterprise listings. A user can obtain another legitimate membership, but that is not the single LGU office workflow requested here.

Evidence: [catalog policy](../app/Policies/CatalogListingPolicy.php), [catalog writer](../app/Services/CatalogWriter.php), [catalog queries](../app/Services/CatalogQueries.php), [arrival observation policy](../app/Policies/ArrivalObservationPolicy.php).

Impact: allow an LGU to maintain its enterprise directory with explicit organization/LGU ownership or delegation. Preserve any existing enterprise-owned records and optional enterprise accounts; do not merge separate private enterprise tenants or move their records automatically. Continue preventing self-approval.

### 6. The public listing API exists, but the public discovery pages are unfinished

The public API serves approved attractions, enterprises, map results and approved media. The landing page now links to LGU office applications, but there is no finished public province/LGU directory or destination detail UI. Some dashboard copy still describes catalogs and reports as future modules even though Phases 3 and 4 implemented them.

Evidence: [public API routes](../routes/api.php), [landing page](../resources/js/pages/welcome.tsx), [dashboard](../resources/js/pages/dashboard.tsx). The public discovery interface is explicitly scheduled for Phase 5 in [the specification](Discover-NIR-System-Specification.md#phase-5--public-regional-discovery-portal).

Impact: retain the approved-data API and build the public pages when that scope is implemented. The three-office onboarding correction can be handled separately from the full Phase 5 portal/CMS.

### 7. The original written specification required clarification

At the start of this review, version 1.0 sections 3.1–3.3 described authorized regional/provincial reporting, a separate technical super-admin, LGU-owned records, and no unrestricted cross-LGU editing. They did not define public province/LGU office applications approved by NIR Tourism. The `docs` and `RIp` copies were identical. Version 1.1 now records the confirmed workflow and onboarding/oversight requirements; the copies are kept synchronized.

Evidence: [current role matrix](Discover-NIR-System-Specification.md#32-role-matrix-initial-minimum), [administrator manual](administrator-manual.md#geography-and-onboarding).

Documentation resolution: the specification version, account lifecycle, role matrix and ownership rules now record the chosen workflow. ADR-005 records the decision, and the administrator manual identifies it as pending implementation. Existing policies and the onboarding gaps above still need implementation.

## Observed local database state

Read-only queries against the local `discovernir` database returned:

| Registry/setup                   | Observed state                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| Geographic registry              | 1 region, 3 provinces, 63 LGUs, 1,353 barangays, 1 import record                       |
| Organizations                    | 1 verified active platform organization; 1 verified active LGU organization            |
| Approved memberships             | 3 `platform_admin` memberships; no regional, provincial, LGU or enterprise memberships |
| Requested administrator identity | Has `platform_admin` only                                                              |
| Catalog listings                 | 0                                                                                      |
| Arrival observations             | 0                                                                                      |

Importing all geographic records did not create 63 participating office accounts. The existing LGU organization has no tourism-role membership to operate it. Geographic coverage and actual office participation must remain distinct.

## Confirmed target permission matrix

This is the owner-confirmed target, not implemented access. Provincial and NIR Tourism cannot edit LGU source records.

| Action                                 | NIR Tourism                                | Provincial Tourism                                | LGU Tourism                                                             |
| -------------------------------------- | ------------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------------------- |
| Provision Provincial Tourism           | Within NIR                                 | No                                                | No                                                                      |
| Approve/reject LGU applications        | Within NIR                                 | No, per requested workflow                        | No                                                                      |
| Select province/LGU during application | Assigned by provisioning                   | Province assigned by NIR                          | Choose from official registry; pending until approved                   |
| Maintain tourism spots                 | Review/approve; no source editing          | Review/approve; no source editing                 | Own LGU                                                                 |
| Maintain enterprise directory          | Review/approve; no source editing          | Review/approve; no source editing                 | Own LGU, with explicit ownership/delegation                             |
| Submit/correct LGU arrival records     | No                                         | No                                                | Own LGU and compatible reporting entities                               |
| Review tourism/arrival submissions     | Authorized NIR scope; independent reviewer | Authorized provincial scope; independent reviewer | Existing own-LGU independent review, unless approval routing is changed |
| View consolidated reports              | Authorized NIR coverage                    | Authorized assigned province                      | Own LGU                                                                 |
| Access unrelated LGU private records   | Only through explicit regional authority   | No                                                | No                                                                      |

Provincial oversight must not be inferred solely from a geographic parent. In particular, Bacolod retains independent HUC authority as required by the current specification. Keep its geographic association for directory/filtering, and model any provincial reporting/management access as an explicit assignment. NIR review remains within the authorized region.

The reporting safeguards from Phase 4 still apply at every level: compatible metric definitions, periods, origins, reporting units, versions and collection protocols stay separate. Do not sum distinct visitors across LGUs or combine visits, check-ins and tickets into a visitor total. Approved figures change through audited corrections, not overwriting historical values.

## Implementation sequence

1. **Documentation completed:** record the confirmed editing/review model in specification version 1.1 and ADR-005. Define reviewer eligibility and routing during implementation; the owner's decision does not require an additional mandatory sequential approval tier.
2. Add scoped NIR/Provincial Tourism administrator capabilities, preserve reporting-only analysts, update database role constraints and define the primary government workspaces. Provision the existing administrator's NIR assignment without changing credentials.
3. Add the landing-page LGU application, dependent province/LGU selectors, email verification and pending status. Validate the selected LGU's province on the server. Never trust client-supplied approval flags, organization IDs or privileged roles. Handle duplicate office claims and additional staff requests through review rather than creating duplicate LGU offices.
4. Add the NIR application queue with approve/reject reasons, atomic office/membership provisioning, audit records and effective session changes. An application must grant no operational access while pending, rejected or suspended.
5. Add NIR Provincial Tourism provisioning and activation. Restrict each provincial account to its assigned province and explicitly authorized independent-city relationships.
6. Adapt enterprise directory management to the LGU workflow while preserving existing enterprise ownership. Extend catalog/arrival queries and reviewer policies to the chosen hierarchy, with independent approval and historical corrections preserved.
7. Provide role-specific dashboards/navigation and regional/provincial reports. Reuse existing dictionary/import/quality services and approved catalog API. The full public discovery portal remains the separate Phase 5 scope unless explicitly included.
8. Test NIR provisioning, public registration, mismatched province/LGU rejection, duplicate office claims, pending access denial, approval/rejection/suspension, province-to-province isolation, LGU-to-LGU isolation, Bacolod scope, enterprise delegation, independent reviews, corrections and compatible aggregation. Exercise the whole registration-to-publication workflow in a browser.

## Verification for this review

Read-only application-state queries, route inspection and source/document review are complete. The following checks passed during this review:

- `composer test`: Pint passed; PHPStan passed with zero errors; all **292 Pest tests passed with 1,702 assertions**. Tests ran against the guarded isolated PostgreSQL test database.
- `corepack pnpm check`: all **130 files** formatted correctly; no lint errors or warnings in **100 files**. The first run identified a formatting issue in the newly created geography dataset README; that documentation-only issue was fixed before the successful run.
- `corepack pnpm types:check`: TypeScript passed.
- HTTP checks at `http://127.0.0.1:8001`: `/up`, `/`, `/register`, and `/api/public/attractions` all returned **200**. The attraction endpoint returned JSON. These were HTTP checks, not a new browser usability test.

The test suite verifies the existing implementation, including isolation and grant restrictions. It does not establish that the confirmed NIR/Provincial/LGU workflow exists. No role, account, catalog or arrival implementation was modified. This review added this report and corrected Markdown formatting in `database/data/geography/README.md`. The owner's subsequent clarification updated the specification, ADR and manual at the requirements level only; documentation formatting was checked separately. Raw implementation-check logs are retained privately under `.local/role-workflow-*-checks.log`.
