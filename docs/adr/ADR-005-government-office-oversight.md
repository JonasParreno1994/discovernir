# ADR-005: Government office onboarding and scoped oversight

Date: 23 November 2026.

Status: Accepted product requirement, confirmed by the owner. Scoped government review/report roles, existing LGU membership administration and public LGU applications with NIR approval are implemented. Provincial activation and LGU enterprise directory authoring remain pending. See [Government review roles](../government-roles.md) and [LGU applications](../lgu-office-applications.md).

## Context

The owner requested NIR Tourism administration, Provincial accounts provisioned by NIR Tourism, and public LGU applications with province/LGU selection and NIR approval. The current application implements technical administration, reporting-only analysts, LGU memberships and separate enterprise accounts.

The owner clarified the desired management permissions: "Review/approve and report; LGUs edit their own records."

## Decision

- NIR Tourism provisions Provincial accounts and approves/rejects LGU applications within authorized NIR scope. Provincial Tourism has an explicitly assigned provincial scope.
- LGU applicants select province and city/municipality from the official registry. The backend validates the relationship. Email verification and NIR office approval are separate requirements; pending applicants have no operational access.
- Approved LGUs maintain their own tourism spots, enterprise directory and arrival submissions/corrections. Preserve existing enterprise ownership and optional enterprise accounts through explicit ownership/delegation rules.
- Provincial and NIR Tourism review/approve/reject submitted records and view authorized reports. They cannot edit or delete LGU source records or overwrite arrival values. Review decisions/reasons are separate audited metadata; requested amendments return to the LGU.
- A contributor/submitter cannot approve the same record through another membership. This decision does not require an additional mandatory sequential provincial/regional approval tier.
- Enforce explicit regional/provincial scope, LGU isolation and Bacolod's distinct authority. Private unsubmitted drafts remain with their owner. Preserve reporting-only analysts, provenance, corrections and compatible-unit aggregation safeguards.
- Preserve the existing administrator's identity and credentials when adding its NIR government assignment. Technical administration does not implicitly grant government review authority.

## Consequences

Specification version 1.1 records the agreed workflow. Items 2 and 3 now implement the scoped role foundation and public application/NIR review flow, including denied cross-region approval and government source edits. Existing offices receive staff requests rather than another automatic administrator claim. Remaining work includes the explicit NIR bootstrap assignment, Provincial activation and LGU enterprise directory authoring. The full public portal/CMS remains separate Phase 5 work.
