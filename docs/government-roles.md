# Government review roles

Implemented scope: the regional/provincial permission foundation requested in item 2 of the workflow review. Item 3 subsequently added [public LGU applications with NIR approval](lgu-office-applications.md). NIR-created Provincial account activation and LGU enterprise-directory authoring remain pending.

## Roles and geographic authority

| Role                                      | Office type       | Review authority                                                                                                            | Reports                                                                                                                | LGU membership administration                 |
| ----------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `regional_admin`                          | Region            | Submitted attractions, enterprises and arrivals within the assigned region, including independent cities                    | Approved compatible LGU-wide observations within that scope and current valid reporting grants                         | Verified active LGU offices within the region |
| `provincial_admin`                        | Province          | Submitted attractions, enterprises and arrivals within the assigned province, excluding administratively independent cities | Approved compatible LGU-wide observations within that scope; an independent city can explicitly grant reporting access | None                                          |
| `regional_analyst` / `provincial_analyst` | Region / Province | None                                                                                                                        | Existing current explicit LGU reporting grants only                                                                    | None                                          |
| `platform_admin`                          | Platform          | No implicit operational review access                                                                                       | No implicit operational reporting access                                                                               | Existing platform administration              |

A reporting grant is read-only authority over approved LGU-wide summaries. It never grants catalog moderation, source observation access or independent-city review authority. Provincial administrators cannot review Bacolod solely because its geographic province is Negros Occidental, even when Bacolod grants aggregate reporting access. An authorized regional administrator can review it in the assigned regional scope.

Government reviewers cannot create, edit, submit, delete or withdraw LGU listings, upload/delete their media, enter/correct/void arrival values, manage LGU reporting grants or reverse imports. They record independent review decisions and reasons. LGUs supply amendments and corrections. Authors, contributors and submitters cannot approve their own work through another membership. A regional administrator cannot assign themselves an LGU editing role.

Private unsubmitted drafts and draft corrections remain hidden. Review pages display submitted revisions or existing publications, never a newer private draft. Office availability and active approved memberships are checked on every request; revocation and suspension remove access on the next request.

## Assign an explicit government role

Use the existing technical platform administrator and Organizations interface:

1. Create or select the actually authorized Region or Province organization, linked to its imported geography. Verify/activate the organization.
2. Assign an existing account, or use the existing invitation/approval flow, choosing `regional_admin` or `provincial_admin`. Assigning an analyst role continues to grant reporting-only analyst permissions.
3. The officer signs in, verifies their email and explicitly selects the approved office in Your organizations.
4. Catalog moderation, Arrival review and Authorized arrival aggregates appear for government reviewers. Local data-entry navigation stays with LGU/enterprise memberships.

The provisioning command assigns the NIR Tourism role to the specified platform administrator using the existing credentials. Public registration is for LGU Tourism offices. NIR approval enables LGU sign-in. [LGU office applications](lgu-office-applications.md)

## NIR approval of existing LGU memberships

A `regional_admin` opens **LGU membership approvals**, selects a verified LGU office in its region, and reviews its memberships. It may assign/approve/reject/suspend compatible LGU administrator/staff memberships. Changes are audited and the affected account's existing sessions are revoked. Self-assignment, self-modification, foreign-region offices and privileged role escalation are denied. Provincial administrators and analysts cannot perform these actions.

This directory is for existing office memberships. The separate **LGU office applications** queue now handles public applications and atomic office/membership provisioning. Provincial account creation/activation remains a separate workflow.

## Reporting and migration

Government aggregate views use explicitly assigned government scope plus any current valid reporting grants. Analysts retain grant-only queries. Approved LGU-wide observations are grouped by exact metric/version, period, grain, origin and protocol; incompatible counts and unique visitors are never given a combined regional total. Report responses retain `granted_offices` and add `authorized_offices` to distinguish grants from the complete authorized office set.

The additive migration `2026_11_23_143252_add_government_administrator_roles_to_memberships` expands the PostgreSQL role constraint without changing existing rows. Its rollback refuses while either new role is assigned; explicitly reassign such memberships first. No destructive membership rewrite is performed.

The change includes factory states for region/province organizations and government memberships, plus HTTP, policy, migration and isolation tests in `GovernmentAuthorizationTest.php`. See [the 38-path change manifest](government-role-changes.md) for the scoped source/documentation changes.

## Verification: 23 November 2026

- `composer test`: Pint passed, PHPStan passed with zero errors, and **332 tests passed with 2,297 assertions**, including **40 new government-role cases**. Existing tests and analyst restrictions remain intact.
- `corepack pnpm check`: formatting and frontend lint passed. `corepack pnpm types:check` and the final production build passed. The build emitted its existing plugin-timing advisory; no build errors occurred.
- The final compiled-asset browser run passed **10 checks**, with zero runtime exceptions. It exercised government review navigation, the regional LGU membership directory, actual approval of a pending LGU membership, provincial reporting, hidden LGU-only controls and retained LGU authoring access after approval. The mobile approval directory was inspected at 390 × 844 with no page-wide overflow. Backend denial tests cover unauthorized mutations and scope boundaries.
- Migration down/up and refusal to roll back assigned government roles were tested in the isolated PostgreSQL test database. Browser data was also confined to `discovernir_test`; fixture cleanup confirmed zero remaining test users/organizations, and QA helpers were stopped with ports 8003/9225 released.
- Before local installation, `composer db:backup` created `.local/backups/discover-nir-20261123-144806-879071.dump`; `pg_restore --list` verified its inventory. This check is not a full restore rehearsal.
- The additive role migration is installed in the local `discovernir` database as **batch 5**. Installation verified unchanged application row counts, complete membership assignments and user identity/credential fields. The existing three assignments remain `platform_admin`; nobody was promoted automatically.
- The local application health endpoint at `http://127.0.0.1:8001/up` returned **200** after installation.

Private evidence is retained in `.local/government-role-*.log`, `.local/government-role-installation.json`, `.local/government-browser-results.json` and `.local/government-memberships-mobile.png`. No real government participation or tourism observations were invented. The full application/onboarding workflow described in specification section 3.4 is not claimed complete by this increment.
