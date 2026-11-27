# ADR-004: versioned arrival evidence and explicit aggregate authority

Date: 23 November 2026. Status: implemented locally for Phase 4.

Discover NIR needs defensible arrivals rather than an interchangeable visitor-count field. Sources, counting methods and reporting entities differ, and LGU geography alone does not grant data-sharing authority.

We keep five versioned metric definitions, immutable provenance sources and append-only observation corrections in PostgreSQL. An observation belongs to a membership-derived organization/LGU and an optional approved catalog entity. Independent LGU review separates reported values from verified values. Corrections atomically replace approved records while retaining the previous count and evidence.

A bounded CSV preview is stored separately from observations. Commit revalidates the stored rows and submits all of them transactionally. SHA-256 batch identity and preview fingerprints provide idempotency. Per-LGU advisory locks plus row locks serialize competing imports/reviews. Overlapping entity/metric/origin periods from different sources block reporting until reconciled.

Reporting keeps metric versions, reporting units, origins, grains and collection protocols separate. Distinct-person counts are non-additive. Additive event totals are restricted to compatible series; cross-LGU groups use exact periods and LGU-wide summaries. Queries never produce a mixed-unit total or infer regional unique tourists. Result truncation suppresses totals.

LGU admins issue expiring, revocable organization-specific grants for approved LGU-wide summaries. Analysts never receive source document references or editing rights. Independent cities have the same explicit-grant requirement. Technical platform administration does not bypass operational policies.

CSV UTF-8 is the supported Excel interchange. XLSX/macros are not parsed. No dependencies, public statistical API, AI pipeline, booking or payment features are introduced. Pilot-office agreement and official datasets remain external inputs, not fabricated seed data.

Consequences: conservative reporting may display separate series where users expected a single number; this protects comparability. Source mistakes require new provenance, identity changes require withdrawal/re-entry, and corrected imports require individual reconciliation. Definition versions must be managed through reviewed deployments. Audit records and source references must be retained under the eventual agency-approved retention policy.
