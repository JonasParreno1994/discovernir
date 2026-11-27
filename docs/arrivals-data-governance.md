# Phase 4: arrival data and governance

Implemented on 23 November 2026 for Laravel 13, Inertia 3, React and PostgreSQL. Phase 5 and later work is outside this change.

## Dictionary and agreement

The five version-1 definitions below are application reporting contracts, not evidence of agency endorsement. Pilot offices must agree on definitions, residence/origin classifications, methods and coverage before supplying official data. No agency records, arrival counts or personal visitor identifiers are seeded.

| Code and observation unit | What the count means                                                                                 | Reporting entities          | Addition                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------- |
| unique_visitors           | Distinct people across the entire entity, origin and reporting period, with documented deduplication | LGU, attraction, enterprise | Never across periods/entities without deduplication |
| visits                    | Visit events; repeat visits count again                                                              | LGU, attraction             | Compatible event series only                        |
| accommodation_checkins    | Person check-in events; repeat check-ins count again; not rooms, bookings or nights                  | LGU, enterprise             | Compatible event series only                        |
| overnight_guests          | Distinct people with at least one overnight stay during the entire period; not guest-nights          | LGU, enterprise             | Never across periods/entities                       |
| tickets                   | Admission ticket units issued under the documented ticketing policy, excluding voids                 | LGU, attraction, enterprise | Compatible event series only                        |

Reporting unit (LGU-wide, attraction or enterprise) is separate from observation unit. Check-ins, overnight guests, visits and tickets cannot establish unique tourists. Origins all/domestic/international are separate series; all-origin counts must not overlap their subtotals.

Definitions have immutable version references. The idempotent MetricDefinitionSeeder inserts absent code/version pairs and preserves existing definitions. There is no web edit route for definitions or sources. A reviewed definition change requires a new code/version through a deployment; changing an existing referenced definition is prohibited operationally.

## Provenance and periods

Register a source first: agency/establishment, type, document/register reference, collection/extraction date, declared authority, counting methodology, coverage/sampling frame, and deduplication method. Distinct-person metrics require deduplication documentation. Register replacement evidence as a new source; never alter an old source to rewrite history.

Use Philippine local calendar dates (Asia/Manila), inclusive start/end, for the reporting period. Daily means one complete calendar day, monthly the complete calendar month, annual the complete calendar year. Observation and report end dates must precede today so an ongoing period cannot be presented as complete. Collection dates may be today and must cover the period end. Counts are integers from 0 to 1,000,000,000,000. Zero is observed evidence; absence is unknown.

Methodology must explain population eligibility, origin classification, collection time zone, exclusions, repeat-event treatment, aggregation of establishment returns, and any estimation. Coverage must identify the reporting frame and omissions. A source's official_document value is a claim requiring document review, not automatic approval.

## Permissions and operation

Select an eligible active organization in Your organizations.

- LGU admin/staff: register own sources, record/import own observations. Staff submit their own drafts; LGU admins can submit office drafts.
- Enterprise owner/staff: record/import only their own approved enterprise listing. They cannot create LGU-wide official counts.
- LGU admin: review submitted observations within the same LGU, including enterprise submissions. Neither creator nor submitter may review their observation.
- LGU reports contain office records and approved observations for the same LGU. Enterprise reports contain only the enterprise's own records. Other enterprises' drafts remain private.
- Regional/provincial analysts: approved LGU-wide aggregate views only under unexpired explicit LGU-office grants.
- Regional/provincial administrators: independent review of submitted observations and approved LGU-wide reports within the explicitly assigned government scope. Provincial scope excludes independent cities for review; an independent city may grant report access without review rights. Government roles cannot enter/correct/void LGU observations or manage their grants/imports. See [Government review roles](government-roles.md).
- Platform administrator and researcher memberships have no tourism-data bypass or unrestricted extract permission.

An LGU admin grants access in Reporting grants using an explicit written-authority reference, confirmation and expiry within one year. Only verified organizations in the appropriate geographical region/province are selectable. Geography never grants access itself, including for administratively independent cities such as Bacolod. A city may grant a province explicit authority when documented. Revocation, expiry, unavailable offices, changed geography and revoked memberships take effect on subsequent requests.

The grant shares approved LGU-wide reporting summaries and definition/method/coverage metadata. It does not share source document references, observation IDs, draft records, underlying enterprise/attraction series, or editing rights. Research extracts require separate future authorization.

## Review, corrections and reversals

Manual entries start as drafts. Authors and authorized office managers may discard their own drafts. Submit valid entries to an independent LGU admin. Approval requires findings and confirmation of the evidence, metric, coverage, deduplication and quality flags. Rejection preserves the submitted count and evidence. Deleting a reporter account retains the sources, observations and import history while clearing references to the deleted user.

Approved values remain unchanged. A correction creates a new draft with a replacement link, incremented revision, reason, new value and optional new source. Identity, metric, origin and period remain fixed. The previous approved value remains reportable until independent approval atomically marks it corrected and activates the replacement. Rejection of a correction leaves the previous approved count in place. Only one active correction may reference a predecessor. Use the original approved row to retry a rejected correction.

To change identity, unit or period, an LGU admin withdraws the incorrect record with a reason and an authorized reporter creates the correct observation. Withdrawal retains the original value, source and audit history.

LGU admins can reverse their office's entire committed import with a reason. Every batch observation becomes voided in one transaction. Active/approved corrections block whole-batch reversal, requiring individual reconciliation of the current revision. No records are hard-deleted. A reversed batch cannot be recommitted; register justified new evidence and a new preview when re-reporting.

## CSV wizard and Excel

The template download is an Excel-compatible CSV. Native XLS/XLSX files are intentionally rejected; export as CSV UTF-8 from Excel. No spreadsheet dependency or macro/archive processing was introduced.

Exact column order:

```csv
metric_code,metric_version,reporting_unit,listing_id,visitor_origin,period_start,period_end,grain,value
```

One selected registered source applies to every row. Leave listing_id empty for LGU-wide data. For attraction/enterprise rows use the approved catalog ID, which is checked against the tenant and metric. Do not add names, emails, IDs of visitors, source paths or ownership/status columns. Use actual reviewed records; test fixtures are synthetic.

1. Download the template and fill at most 500 rows / 2 MB.
2. Select the source and upload. The preview writes no observations. Review line-numbered field errors and quality flags.
3. Fix every error in the source CSV and upload a new preview. Duplicate records or overlapping periods from competing sources require correction/withdrawal, not bypassing validation.
4. Commit and submit for review. All rows are revalidated inside a single transaction and enter submitted state. Nothing becomes approved automatically.
5. An independent LGU admin or authorized government reviewer reviews each observation in Arrival review within the assigned scope. Reports use verified current revisions only.

UTF-8 with optional BOM is accepted. Exact headers, row width, encoding, MIME, extension, size, row count, dates, integers, units, entity ownership and source ownership are checked. Formula-like cells and control characters are rejected. Raw uploads are read from the temporary upload and not retained; parsed previews/errors and SHA-256 fingerprints preserve reconciliation evidence without storing executable files.

Repeated identical uploads to the same organization/source reuse the batch. Repeat commits do not add rows. The server validates the stored preview fingerprint and never accepts replacement posted rows or totals. Changed database records between preview and commit cause the entire commit to roll back.

## Quality and reports

Duplicate detection covers the same LGU/entity, metric code across versions, overlapping periods and intersecting origins, even when the source differs. It catches contradictions rather than silently choosing a source. Imports also check conflicts within the file. Advisory transaction locks serialize all writes for an LGU; row locks and version tokens prevent stale reviews and corrections.

Quality flags include zero counts, estimated/unconfirmed source authority, and high outliers (above both 100 and ten times the median of at least three of the last six compatible approved observations). This is a review heuristic, not a statistical finding. Flags do not automatically reject valid evidence.

LGU reports show verification-state counts, flagged approved records, invalid previews requiring reconciliation, missing complete periods, provenance and revision links. Missing-period checks describe observed series within the requested window; they do not prove completeness of never-onboarded entities.

Local series keep metric version, unit, reporting entity, origin, grain and source protocol separate. Protocol hashes normalize whitespace/case in source type, authority, method, coverage and deduplication. Event totals are allowed only within a compatible series with non-overlapping periods. Distinct-person totals are always withheld.

Cross-LGU summaries include only LGU-wide verified records covered by an explicitly assigned government scope or current valid reporting grants. Analysts retain grant-only access. They group exact periods, metric versions, grains, origins and protocols. Only additive event metrics can total across LGUs. Duplicate LGU summaries withhold totals; missing LGUs are never inferred as zero. No global mixed-unit grand total exists.

Date queries are bounded to five years. Results above 2,000 approved observations are explicitly truncated and all totals withheld; narrow the date range. Sources/listing selectors show up to 500 recent/approved options. Observations, sources, batches and grants are paginated; CSV preview pages contain 50 rows.

## Installation and verification

```powershell
composer db:backup
php artisan migrate
php artisan db:seed --class=MetricDefinitionSeeder
php vendor/bin/pest tests/Feature/ArrivalWorkflowTest.php tests/Feature/ArrivalImportsTest.php tests/Feature/ArrivalIsolationTest.php tests/Feature/ArrivalReportsTest.php
composer test
corepack pnpm check
corepack pnpm types:check
corepack pnpm build
```

Tests are guarded to run only against discovernir_test, never the application database. See phase-4-verification.md for actual results. Before a production rollout, agree on definitions and sharing authority with pilot offices, back up the database, and apply the additive migration. Rollback removes only the new Phase 4 tables; export real arrival evidence before any rollback.
